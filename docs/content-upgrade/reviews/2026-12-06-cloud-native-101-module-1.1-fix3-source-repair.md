# Cloud Native 101 Module 1.1 second fix-round repair (#2278)

## Baseline and finding

Main `7c3d7302030eb6633eb7fa97b401c45b4b6f37e3` holds the page frozen by the first fix round: blob `6eae5bfe193203af8df78a1a78573675e1db97e6`, SHA-256 `90f97ebc94f6d4aa17cd9d137dafa6b4287f0f3de487c41ec4603c55bc94b2de`, seed SHA-256 `41b9934c4ca5aaf9c72d1f0f0d3e5e1697a72157c62910059d8233f8c9d3f3e8`. That round left one negative. [Fix-round record](2026-12-06-cloud-native-101-module-1.1-fix2-source-round.md) · [Standing #2278 repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

CN11-040, lines 236–242, `UNSUPPORTED`. The verifier's rationale ends: "the step tells the learner to rely on the printed confirmation. That requires `docker container exec` to return the in-container command's exit status to the host shell. No retained exec page or Docker CLI page says so; neither mentions exit status or exit codes."

## Class census and repair

K1 is host-shell logic that depends on `docker container exec` or `run` returning the inner command's exit status. A whole-page search for `&&`, `||`, `if`, command substitution, `exec` and `run` found these lines.

| Line | Text | Disposition |
| --- | --- | --- |
| 242 | host `&&` after `container exec … test ! -e …` | Member. The AND list now runs inside the replacement: `sh -c 'test ! -e /lesson-note.txt && printf "%s\n" "Note is absent from the replacement."'`. |
| 236 | prose that tells the reader to rely on the confirmation | Member through 242. Adds "and the shell there prints the confirmation only after that success". |
| 180, 199, 239 | `$(docker context show)`, `$(… container create …)` | Not members. They capture standard output, and no host operator tests their status. |
| 209, 225, 226 | `container exec` running `ps`, `sh -c 'printf … > …'` and `cat` | Not members. The reader reads their output. No host operator follows. |
| 250 | "If the note check reports an error" | Not a member. It covers a Docker error, not the inner status. |

The confirmation now depends only on POSIX `test` and AND-list rules that the retained `test` and Shell Command Language captures already state. The `sh -c` and `printf "%s\n"` form is the same one line 225 uses (CN11-038, supported in both earlier rounds). CN11-040 also cites the BusyBox manual that CN11-038 cites for that shell. Capturing the Docker CLI source to show exit-status propagation was rejected. The claim would then depend on two Go files: `exec` returns a status error and the CLI entry point maps it to the process exit code. That is a longer verifier chain than rules the round already supported.

The lesson changes on lines 236 and 242 only. It keeps 315 lines, blob `d9df52c4f016a266f86e9a64ef1cfab7d978f3f6` and SHA-256 `2a8e43dfc8e684ba1cba3482923473ccb0c59715787d46312b8b6cdb982dd07a`. A local POSIX `sh` check printed the confirmation and exited 0 when the path was absent. When the path was present, it printed nothing and exited 1.

## Author change and routing ruling

Claude Opus 5.5 (Anthropic, native Claude Code) wrote this repair, not the page's original author family. Commit `e2632341c593db27c3107241e5c39761f7662758` carries the lesson change and its `X-Agent: claude/turn-kd-30-cn11fix3` trailer, and the seed's author `evidence_ref` points to this section. Every earlier verifier of this page was also Claude Opus 5.5. The stream driver `turn-kd-30` ruled on 2026-12-06 at 17:27 UTC:

- The seed names the repair author truthfully as `claude-opus-5-5`, Anthropic.
- All 53 claims reopen: 44 as `prior_not_independent` because an Opus verifier judged them, and 9 as `source_changed`.
- The next 1.1 source round re-verifies all 53 claims on `gemini-4-neon-high`. No judgment carries, so no cross-family flip can arise.
- Editorial runs on `gemini-4-neon-high`. The resolver selects the review of record with the Anthropic author model. Grok and Neon are excluded from that seat.

## Seed, packet and batch plan

Main's `build_source_receipt seed` ran with parent `41b9934c…` and the retained captures. It exited 0 with 53 claims and 37 sources (34 HTTPS, 3 Git). The new seed SHA-256 is `c10e3b34ed8982d06e9e28984bdbb9bff1bb00e4db36f1093bcebb1dcb743ab5`. CN11-040 has the new wording plus the BusyBox candidate. The internal candidates now bind the current page, the lab proof and the Module 1.2 objects. The parent seed bound earlier objects for all three.

`packet` used the parent seed and the committed fix-round verdicts (SHA-256 `08eb6e2e73b959317ef1050b6fe023d1da0d013d50b8b974a03b631d60d2a64d`). It exited 0 with zero literal gaps and zero link gaps. The packet SHA-256 is `2811e661d068eb160bfb5587274c8589fd6e490f74b584eb5be4e2c940ab2542`. The omission census has scope `changed` and covers lines 220–253.

| Reason | Count | Claims |
| --- | ---: | --- |
| `source_changed` | 9 | CN11-001 (the page itself), CN11-034, 036, 038, 039, 042, 043 (lab proof object), CN11-040 (wording and BusyBox candidate), CN11-051 (Module 1.2 object) |
| `prior_not_independent` | 44 | every other claim |
| carried | 0 | — |

The builder plans 5 batches of 12, 12, 12, 12 and 5 claims.

## Lab proof

`lab_proof.py` (scratch HOME) inventoried 9 blocks and 22 statements. Only block 7's digest changed. The proof now binds the new page SHA-256 and block 7 digest `4e94bc28bf35d5d477730a5ca76de19b5d4eeec03d9da0fd2d3a5688ee733a37`. Block 7 still expects the confirmation line. `check` exits 0. The PR's hosted lab run is the execution evidence for the changed command.

## Module 1.2 sibling binding

CN12-004, CN12-010 and CN12-052 cite Module 1.1 as a Git candidate. Their Module 1.1 candidate now points to blob `d9df52c4…`, and the shared source entry takes the new digest. The diff changes six lines. Main's seed builder, run on the unchanged 1.2 page and the retained 1.2 captures, produced identical claims and sources with two exceptions: the reviewed page commit `b935f72a…` and CN12-099's Module 1.3 object `4c7168d4…`. This refresh keeps both. The new 1.2 seed SHA-256 is `faa878c0eca6d5c58e511de9daf0f157fb425b3584f8bbf16ee1f8ba9ad58b2c`. Its scratch packet exited 0 with 99 claims, zero gaps and no parent: SHA-256 `78fef61194ed6772a001617ac6aa397d9dbc3152467c9e0dadd94be6b003de47`.

| Claim | Final 1.1 text |
| --- | --- |
| CN12-004 | Line 3, `title: "Module 1.1: What Are Containers?"` |
| CN12-010 | Line 30, "An **image** is a read-only package with a filesystem and settings for starting a program." Lines 99 and 101, "Images, Registries, and Tags" and "A **registry** stores images and serves them to clients. A **repository** is a named collection of images within a registry. A **tag** is a label within a repository." |
| CN12-052 | Lines 229 and 256, "Stop the first container and remove it by its recorded ID" and "stop and remove the replacement by its recorded ID." |
