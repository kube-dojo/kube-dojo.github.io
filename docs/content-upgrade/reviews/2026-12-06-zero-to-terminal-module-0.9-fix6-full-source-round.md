# Software and Packages full source round after repair

The source receipt builder refused Z9FULL with `material_omissions`. Neon judged all 192 seeded claims and returned 183 supported, 9 unsupported, and 0 contradicted judgments. Batch 1 also reported 6 material omissions. The lesson remains pending source acceptance. [Repair #4303](https://github.com/kube-dojo/kube-dojo.github.io/pull/4303)

## Evidence bound to the round

| Field | Value |
| --- | --- |
| Lesson | `src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md` |
| Lesson Git blob | `b2d68a1f998a6113db76ac73d43b34ddb5b4ba37` |
| Lesson digest | `sha256:2f4422ddf8a77010f8dc3476ed24f58d822e21f92d44753ffc874ed48b8edaa1` |
| Fresh seed digest | `sha256:c4c0be2a886782a968cb4da593d0062930f8abd2575aebcef54d3629c4395efc` |
| Rebuilt packet digest | `sha256:6a4e1f1f4ccdcfc4bd27183a95b4556a4de9dc4da940d43c4b6182da32064413` |
| Complete verdict set | [2026-12-06-zero-to-terminal-module-0.9-fix6-full-source-verdicts.json](2026-12-06-zero-to-terminal-module-0.9-fix6-full-source-verdicts.json), SHA-256 `88c5f8c89428efbe827bd4e5d9c3f727d7646f0ed669a7fc2509ea8fa8f3356a` |
| Source census | 192 claims across 16 batches, 73 sources, and 64 retained external captures that replayed against the packet. |
| Verifier identity | `gemini-4-neon-high` on AGY (`google`), attested in all 16 dispatcher replies. |
| Scope | Section 2 full round. No parent seed or prior verdict set. The earlier Z9 flips remain recorded in their original round. |
| Packet pin | `8cbd6ead110bbbf576ec45c827cfee23783a4521` |

The first four batches used up to two concurrent calls. Subsequent batches ran one at a time after the first admission deferral. C-9869x forced admission applied to batch 8.

`build_source_receipt receipt` returned `material_omissions` and left the receipt path absent. The packet preflight verified every external snapshot, including the redaction replay. The lesson verifier passed the command-output arithmetic check and reported its baseline `structure_order_correct` flag.

## Findings by class

| Class | Meaning | Claims or omissions |
| --- | --- | --- |
| Metadata | The candidates do not independently establish a declared page attribute, planning estimate, or revision state to the verifier’s standard. | `S09-001`, `S09-126`, `S09-127`, `S09-134`, `S09-003` |
| Scope | The evidence addresses a narrower tool, platform, version, or situation than the wording covers. | `S09-039`, `S09-090` |
| Command evidence | The candidate does not document the named command, its output, or its behavior in the stated situation. | `S09-048` |
| Inference or advice | The candidates establish background facts but leave the lesson’s inference or recommendation unstated. | `S09-144` |
| Lesson or exercise description | The verifier flagged a statement about what the lesson or exercise contains or asks the learner to do. | `O01`, `O02`, `O05` |
| Exercise conditions or result | The verifier flagged a statement about an exercise environment, completion condition, or result. | `O03`, `O04` |
| Command behavior omission | The verifier flagged a claim about a command or option outside the seeded claim set. | `O06` |

## Negative judgments

### S09-001

Lesson lines 2–2. Verdict `UNSUPPORTED`. Class Metadata.

> Only candidate is the page itself; quoting line 2 is circular, and no other passage in the page text or external curriculum index in candidate_source_refs independently establishes the exact module title "Module 0.9: Software and Packages".

### S09-126

Lesson lines 3–3. Verdict `UNSUPPORTED`. Class Metadata.

> Only candidate is the page itself; the slug appears only on line 3 (circular), and no sibling module or routing catalog is listed in candidate_source_refs to verify `prerequisites/zero-to-terminal/module-0.9-software-and-packages`.

### S09-127

Lesson lines 6–6. Verdict `UNSUPPORTED`. Class Metadata.

> `src/content.config.ts` only defines `revision_pending` as an optional boolean schema field managed by `scripts/quality/queue.py`; it provides no queue or merge state proving Module 0.9 is not pending revision (`false`). Citing line 6 of the page itself is circular.

### S09-134

Lesson lines 14–14. Verdict `UNSUPPORTED`. Class Metadata.

> Only candidate is the page itself; quoting line 14 is circular, and no non-circular passage in the page or external complexity rubric in candidate_source_refs establishes the `[MEDIUM]` rating or "Long-form foundational read for absolute beginners".

### S09-003

Lesson lines 16–16. Verdict `UNSUPPORTED`. Class Metadata.

> Only candidate is the page itself; quoting line 16 is circular, and no non-circular passage in the page or timing methodology in candidate_source_refs supports the 80–100 minute completion estimate (line 10 gives only a 20 min lab duration).

### S09-039

Lesson lines 133–133. Verdict `UNSUPPORTED`. Class Scope.

> Although dpkg-query(1), apt(8), and apt-cache(8) together show that Debian's dpkg/APT tools keep a queryable database and cache for installed packages, installed versions, available source versions, and dependencies, the claim makes an unqualified plural generalization about 'Package managers' immediately after a cross-platform table and paragraph covering apt, dnf, brew, pacman, and winget. None of this claim's candidate sources provide evidence for Homebrew, dnf, pacman, winget, or package managers generally.

### S09-048

Lesson lines 176–176. Verdict `UNSUPPORTED`. Class Command evidence.

> deb-control(5) supports the first sentence about a Debian package's Depends and Recommends fields, and apt-get(8) states that `apt-get install` retrieves and installs all packages required by the specified packages. However, the second sentence specifically refers to the `apt` command (followed immediately by `sudo apt install some-program`), and neither candidate in this claim's candidate_source_refs (deb-control(5) and apt-get(8)) establishes that `apt` shares `apt-get`'s install dependency-installation behavior (`apt(8)` is not among this claim's candidate sources).

### S09-144

Lesson lines 385–385. Verdict `UNSUPPORTED`. Class Inference or advice.

> Excluding the circular git-object snapshot of the page itself, none of the external candidates establishes either that Homebrew is macOS's 'OS package manager' or the prescriptive rule to install with an OS package manager whenever APT (on Ubuntu/Debian) or Homebrew (on macOS) offers the tool. Homebrew's Manpage.md instead describes Homebrew as 'The Package Manager for Everywhere' to install UNIX tools 'Apple didn't include with macOS' (a third-party package manager installed separately per Installation.md), while apt(8) and Wikipedia only describe APT and its front ends on Debian and Debian-based distributions.

### S09-090

Lesson lines 400–400. Verdict `UNSUPPORTED`. Class Scope.

> The Kubernetes snapshots support the second clause (install-kubectl-linux states kubectl must be within one minor version of the cluster, e.g., v1.37 with v1.36-v1.38 control planes) and list Linux install methods for kubectl (with links to macOS/Windows). However, the general first clause ('The vendor documents its supported install methods and versions' for fast-moving vendor CLIs) is not established by Kubernetes-only docs, and these snapshots do not enumerate supported kubectl release versions beyond example v1.37 commands and the +/-1 minor cluster skew rule.

## Verifier-reported omissions

### O01

Class Lesson or exercise description.

> L37-L37: "You will see how source code becomes a program, why packages exist, what `sudo` changes, how dependencies are resolved, and how to install, update, remove, search, and inspect small tools."

### O02

Class Lesson or exercise description.

> L458-L458: "Tasks 1 to 3 show every command. In Tasks 4 and 5 you choose the commands yourself, with hints if you need them, and Task 6 asks you to diagnose transcripts without a recipe."

### O03

Class Exercise conditions or result.

> L460-L460: "If you are using a temporary lab environment, the package lists and installed package counts can differ from your personal computer."

### O04

Class Exercise conditions or result.

> L480-L480: "The successful result is not a particular package count. The important sign is that the command completes without authentication, network, or repository errors;"

### O05

Class Lesson or exercise description.

> L566-L566: "A teammate asks three questions about your machine. Choose a command for each before you open the hints; every one appeared earlier in this module."

### O06

Class Command behavior omission.

> L574-L574: "The package manager answers the first two: one command lists installed packages and another searches the catalog by keyword. A pipe into `head` limits how much you see. The program itself answers the third through a version option."

## Editorial, lab, and deployment evidence

The editorial call linked to #4303 binds the same lesson bytes and records 34/40 for the lesson and 21/25 for practice. Its sealed result digest is `705476397122d6b88ea2643b1b9e0567f5dcfa3676bdd6067de3c8c6083b77d0`. [Repair and editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4303)

The hosted **Lab proofs on kind** check passed on the repair head. The run recorded the same lesson SHA-256 and proof SHA-256 `01eac714a67b7ef22aad6bb1e7342bbe33dd72a0213d3887190f5d8771eb20c7`. [Hosted lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47713593190/job/146284687225)

The deployed repaired lesson returned HTTP 200. All 6 exact HTML checks passed, including wording introduced in #4303. [Smoke record](2026-12-06-zero-to-terminal-module-0.9-fix6-full-source-deployed-smoke.json). [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47714708583)

A separate repair under #2278 owns the negative judgments and reported omissions. The source-acceptance decision remains pending.
