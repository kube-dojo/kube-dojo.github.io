# Zero to Terminal 0.11 source repair (#2278)

## Baseline

The English page at main `cd61097da23bb1ae0c3a6a62c5e65e2d8517773c` has blob `2ed4cb103c6744c180108fec5e59000353b24b93` and SHA-256 `a29369f5a269246dc00e3a39fb357a7e0328e93ebef43301dd998c19bb795af9`. The November whole-page reviews provide diagnostic leads. This repair prepares the page for a fresh source round under the standing [#2278 single-page repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

The scratch-HOME `lab_proof.py inventory` on the baseline found two exercise blocks. Block 1 at line 484 supplies sample HTML. Block 2 at line 520 renames the VM's index file for the break exercise and needs an authorized disposable VM. The local Docker sequence sits outside the exercise section and the default inventory does not include it. The repair preserves the local deploy, observation, break, repair and cleanup sequence and gives the harness the commands needed to prove it.

## Editorial diagnosis

The baseline call was `NEEDS_CHANGES` at `e2790eb0f130d29cbd6b76cde2f9b6198d6cffe1`, with the page byte-identical to main. Claude Opus 5.5 ran at high effort on native Claude Code, Anthropic family. The reply returned at 18:49:31 UTC on 2026-12-05. Its SHA-256 is `d39a460c5be1a9c135cc0787293a6f3594efcc915ed9abaf699f13f2eac4427b`. The evidence archive retains the verbatim reply and dispatch record. Scores were D1–D8 `4, 3, 4, 4, 3, 3, 3, 4` (28/40) and L1–L5 `4, 3, 4, 3, 3` (17/25). The reviewer verified the baseline revision against the local tracking ref. Live fetch and the prior November delta commit were unavailable in that sandbox.

| Finding | Disposition and learning outcome |
| --- | --- |
| M1. Illustrative installation commands conflicted with the local-runtime prerequisite. | Removed the package, daemon, privilege and alternate-runtime commands. The local path assumes prepared Docker and links to the official installation guide. The web deployment exercise retains the same entry point for prepared runtimes. |
| M2. Preflight lacked expected observations. | The exercise tells the learner where to find the context endpoint and Server version and shows an example of a local Docker socket. |
| M3. The image and container were unexplained and a lost shell left no recovery evidence. | Define the image and the container. `docker create` emits the ID before start. Record the checked context and creation ID for recovery and cleanup. |
| M4. The listener and process outcome outpaced the commands taught. | Use `docker top` and `docker port` for the local process and mapping. The VM task reads `systemctl status` and `ss` before comparing local and external HTTP. Quiz 3 asks whether a firewall rule alone can repair a loopback listener. |
| M5. Predictions and break tasks lacked expected observations. | Compare HTTP status with a connection failure. The local break stops the listener and checks for connection refusal. The VM break requests a separate file by its exact URL, so the default directory index no longer masks the change. |
| M6. Repeated hedges, repeated scenarios and a duplicate page template. | One symptom table covers the common failures. A single customizable HTML example serves both paths. The capstone retains the request handoffs, the remote comparison and owned-resource cleanup. |
| M7. The skills table promised Git work absent from the lab. | Remove the table. The capstone outcomes require deployment, request tracing, diagnosis and an environment decision. Git remains in its own module. |
| M8. No extension, tiered hints or transfer reflection. | Add three progressively specific hints for the local recovery, an optional second file without a port change and a final reflection on a different service. |

The final cleanup follows testing and repair on each route. Option B starts with a VM prepared by the learner or instructor. The dated snapshot links equivalent provider tasks side by side. Learners without a VM can carry out the local exercise and compare the two cloud requests on paper. The cloud lesson still teaches SSH, package installation, listener and rules checks, testing both sides, repair and billing inventory. Choosing provider image defaults, free tiers and VM sizes falls outside this exercise.

The standalone web history, repeated patterns, route diagram and historical sources were removed. The request table and the next-module links preserve the mechanism and navigation. The optional baseline nits about mixed link forms, the Linux label, the MDN query string, the revealed path answer and jargon in the hook are resolved by the corresponding removals and edits.

## Baseline lab block decisions

The baseline default-section inventory is supplemented by scratch-HOME inventories of both route sections. “Replace” below means the final inventory proves the same learner operation with the revised block.

| Baseline section and first line | Decision and expected observation |
| --- | --- |
| A 104, 113 | Drop illustrative install and privilege changes. Use prepared Docker and check its version and endpoint. |
| A 122 | Replace with context, Host endpoint and Server version checks. |
| A 133 | Replace with a digest-bound create and a separate start. Capture the ID, published port and nginx process. |
| A 145, 153 | URL and sample mapping are reference text. The new port check prints the mapping and the HTTP test compares the body. |
| A 162, 173 | Replace the fixed workspace and interactive editor with a new temporary directory and a customizable short HTML here-document. |
| A 213 | Replace the copy against the captured ID and verify bytes at the configured path. |
| A 221 | Replace teardown with an explicit stop and removal after restoring and checking the page. |
| B 239, 248, 255 | Live only. Record verified SSH login, installed nginx, service state and the port 80 listener. |
| B 270, 278, 284 | The URL and HTML are examples. The edit is live only. Record the local and external status and matching distinctive text. |
| B 334 | Live only. End SSH and verify the lab VM teardown and resource inventory with its owner. |
| Exercise 484, 520 | The HTML is example content. The live rename now moves a specifically requested file and repairs it in the same session. Record the missing-path status followed by restored content. |

## Repaired bindings

The first final editorial call at `99b00bf21cf8f680aac2cc3452cef3436f7f0279` confirmed the disposition of all eight baseline findings. Claude Opus 5.5 (Anthropic, native Claude Code) returned `NEEDS_CHANGES`, 34/40 for the module and 20/25 for the lab. Its reply SHA-256 is `7b21c52d64309fb0bbbc53caad84e635338af6abdf2690e0d02c471aa0ebc3d9`. New finding N1 identified a mismatch between the restore hint and the actual hosted output: a connection reset followed by `200` and a successful comparison. The repaired hint branches on the final status and the response bytes. The recording instruction asks learners to keep both the transient diagnostic and the final output. No exercise command or outcome changed. The verbatim reply and optional nits are in the archive. [Observed restart output in run 47558610575](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47558610575/job/145794461105)

The first hosted run passed setup, the initial byte comparison and the deliberate stop. The first request after a successful restart returned curl exit 56, `Recv failure: Connection reset by peer`, before a status could be read. The original retries covered connection refusal and missed this startup error. The bounded GET retries now also cover a reset. A loopback-only curl probe reproduced exit 56 with the previous flags and returned HTTP 200 with matching body bytes after one retry with the repaired flags. The GitHub-hosted Docker run is the execution gate. [Run 47557134160](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47557134160/job/145789837683)

The page's Git blob is `cc28a1f48513ed136e92461fad820f3a4f9adf44` and its SHA-256 is `9248b30874fff9d0d42b09298bd8007e38d3a0cc89ac58046af4fbb8cb794501`. The lab proof SHA-256 is `1025dd88cd2f9b22b255c11ed7953423d6b2cb0f730c2651e7e3506d5f58a7f3`. The proof binds 9 local blocks with 20 statements. The checks inspect the Docker endpoint and version, require a cold image cache and free host port, confirm creation and the mapping, compare the copied and served file, observe connection refusal while stopped, recheck HTTP and file bytes after restart, then verify removal and retained local files. The 6 cloud blocks require an authorized disposable VM. Their skip reasons give the observations to record on that route.

Hosted run `47557989899` passed all 20 statements in the 9 required local blocks and skipped the 6 cloud blocks on the page before the feedback correction. The runner reported a missing pinned image before Docker pulled it. The PR lab check reruns the same commands against the new page binding. The proof list also includes the 0.8 and 0.9 labs whose bound proofs passed on main. The 0.10 proof was still in its open PR when the list was updated. [0.11 PR checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4230/checks), [0.8 and 0.9 main run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47556959966/job/145789328191), [0.10 PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4227)

The canonical seed SHA-256 is `2cdff1fc4a037bc4d6fb1298b71dd45d7ca8a74b324ce562ec2858ad217ec733`. Main's `build_source_receipt seed` and `packet` exited 0 with 110 claims and 50 source snapshots (43 external and 7 Git). The scratch packet SHA-256 is `0683e6f19136c75656a1c42a202157724c6cbc60f8eb93202ce07e23f6ffc040`. It plans 10 batches, with 12 claims in each of the first nine and 2 in the last. The round runner owns the independent source judgments.

### Candidate literals

| Literal | Checked occurrences | Stating candidate |
| --- | ---: | --- |
| `--context` | 12 | Docker CLI reference |
| `--version` | 1 | Docker version reference |
| `--max-time` | 7 | curl command-line manual |
| `--noproxy` | 7 | curl command-line manual |
| `--retry` | 2 | curl command-line manual |
| `--retry-all-errors` | 2 | curl command-line manual |

### Candidate links

| Page lines | Links | Captured or committed candidates |
| --- | ---: | --- |
| 12 | 2 | Zero to Terminal 0.1 and 0.10 Git objects. The track index supports the sequence. |
| 69 | 2 | EC2 getting started and stop/start cost documentation. |
| 70 | 2 | Compute Engine create and delete documentation. |
| 123 | 1 | Docker Engine installation guide. |
| 289–294 | 6 | RFC 9110, nginx beginner guide, Docker port publishing, official image overview, OpenSSH and curl manuals. |
| 298 | 3 | Cloud Native 101, Kubernetes Basics and Linux entry-link Git objects. The track index supports the route. |

There are zero literal gaps, zero link gaps and zero waivers. The archive has the per-claim literal and link tables, the exact proposal quotes, source excerpts and snapshot bindings.

### Omission census

The final page was read line by line, including prose in tables, quiz summaries, feedback, and both routes. The census marks the exact claim substrings and retains the remaining text. Zero uncovered material statements remain in this author census. An independent census is due in batch 1.

| Remaining text | Disposition |
| --- | --- |
| Frontmatter delimiters, section and row labels, Markdown and disclosure punctuation | Structural markup. The frontmatter values themselves are direct Git observations in S11-001. |
| Outcomes, hypothetical setup, predictions, quiz premises and the transfer prompt | Learner tasks or stated scenario conditions. Claims cover the behaviors that explain their feedback. The quiz's fresh curl result is part of the premise. |
| Choosing or preparing an environment, confirming ownership, recording observations and rechecking before changing state | Instructions. The ledger covers the endpoint, listener, access, installation, and teardown behavior behind those instructions. |
| Port, path, status and process diagnostic suggestions | Advice based on the stated request handoffs and command behavior. Claims include the symptom comparisons and separate default roots. |
| File customization, restoration, optional second-file challenge and success criteria | Lab tasks. Claims cover shell, copy, request, comparison and configuration semantics. The proof checks the known local example. |
