# Zero to Terminal 0.11 source repair (#2278)

## Baseline

The English page at main `cd61097da23bb1ae0c3a6a62c5e65e2d8517773c` has blob `2ed4cb103c6744c180108fec5e59000353b24b93` and SHA-256 `a29369f5a269246dc00e3a39fb357a7e0328e93ebef43301dd998c19bb795af9`. The November whole-page reviews provide diagnostic leads. This repair prepares the page for a fresh source round under the standing [#2278 single-page repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

The scratch-HOME `lab_proof.py inventory` on the baseline found two exercise blocks. Block 1 at line 484 supplies sample HTML. Block 2 at line 520 renames the VM's index file for the break exercise and needs an authorized disposable VM. The local Docker sequence sits outside the exercise section and the default inventory does not include it. The repair preserves the local deploy, observation, break, repair and cleanup sequence and gives the harness the commands needed to prove it.

## Editorial diagnosis

The baseline call was `NEEDS_CHANGES` at `e2790eb0f130d29cbd6b76cde2f9b6198d6cffe1`, with the page byte-identical to main. Claude Opus 5.5 ran at high effort on native Claude Code, account a, Anthropic family. The task was `turn-kd-28-ztt11fix-ed1`, run nonce `ce362a97243d4171b209e053b120062f`. The reply returned at 18:49:31 UTC on 2026-12-05. Its SHA-256 is `d39a460c5be1a9c135cc0787293a6f3594efcc915ed9abaf699f13f2eac4427b`. The evidence archive retains the verbatim reply and dispatch record. Scores were D1–D8 `4, 3, 4, 4, 3, 3, 3, 4` (28/40) and L1–L5 `4, 3, 4, 3, 3` (17/25). The reviewer verified the baseline revision against the local tracking ref. Live fetch and the prior November delta commit were unavailable in that sandbox.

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

The prior review's teardown concern is covered by the final cleanup at the end of each exercised route. The VM provisioning concern is handled by explicitly requiring a prepared VM. The dated snapshot links equivalent provider tasks side by side and the page offers a written comparison if a VM is unavailable. The cloud lesson still teaches SSH, package installation, listener and rules checks, testing both sides, repair and billing inventory. The page no longer asks beginners to interpret provider image defaults, free tiers or VM sizing before deploying a first server.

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
