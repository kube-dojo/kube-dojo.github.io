# Pods source preparation (#2278)

## Baseline and scope

The audience has completed kubectl Basics and can identify the cluster selected by a context. The lesson teaches Pod placement and replacement, what containers share, manifest design, resource and probe decisions, and diagnosis from Events and container state. Practice stays on a disposable single-node kind cluster. The production decisions use worked examples. They need no multi-node topology, shared cluster, production registry or persistence installation.

The 697-line baseline page at main `b74ef295f9cb45c12cd3a834fe0b8d6fa84a4b8a` has SHA-256 `815c51cb09f4c1f78d5b243b158b22c2312b7331d4a0beb2b714f1c21ae71030`. The branch checkpoint `3b186dfe4e9b6c90711ed3fc759e51d363ab5338` adds the diagnostic lab inventory with identical lesson bytes. The repair author is GPT-6.2 Sol (OpenAI, Codex). [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing repair diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline read-only as task `turn-kd-33-kb13-ed1`, nonce `730793bfa698486d9c79977ab5ba4c9a`. It returned `NEEDS_CHANGES` on 2026-12-07 at 09:41:32 UTC. D1–D8 were 3, 2, 2, 3, 2, 2, 3, 3 (20/40). L1–L5 were 2, 2, 2, 2, 2 (10/25). The archive retains the verbatim reply with sealed SHA-256 `8a3f7f63232db87df4cf742d0c66b07206f45df4bec6c37d7db3c7f0bafc91f0`.

The hosted baseline run failed at block 3, statement 1, page line 470 with `Setup incomplete; stop`. Setup had printed a failure after the missing context check and returned a successful shell status. The lab inventoried 11 blocks, with five required and six skipped for YAML creation, the second terminal and the interactive container shell. It reached six of 13 required statements, including the failed statement. The baseline proof SHA-256 was `0b885505af50c6618e657e4cbebcf6c069b39e9dae85c765a9e43fe555e0fe51`. [Hosted baseline lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47791157693/job/146533438708)

## Findings and cuts

| Baseline finding | Disposition and learning outcome |
| --- | --- |
| F1. Nginx called itself from its own shell. | The writer's one-shot BusyBox client calls the nginx sibling on loopback. Both requests verify the marker written through the shared volume. Remove the TTY and package installation. LO2 still assesses shared networking and storage. |
| F2. Context and files depended on setup outside the exercise. | Create a digest-pinned kind cluster and private kubeconfig, then run all statements in the same shell. The same daemon, node and namespace evidence protects cleanup. Replace the two-terminal forward with a loopback-only forward whose cleanup signals its own process. |
| F3. The placeholder production manifest could not support its claims. | Retire the PCI-DSS, PriorityClass, Prometheus and Vault examples and their unsupported image, command and probe assumptions. Add a minimal manifest, then a field map tied to the runnable web/logger manifest. Practice labels, annotations, readiness, service accounts, volume permissions and the writer's non-root security context. Preserve LO4 and the probe, isolation and placement decisions. |
| F4. Prediction reveals came before response instructions. Four transfer cases duplicated other tasks. | Use the prediction questions before their closed feedback. Remove the two trailing disclaimers and four duplicate cards, including the inconsistent readiness/restart case. Assess storage lifetime after replacement in a distinct transfer case and use the quiz for controller, probe and OOM decisions. |
| F5. Version and image drift. | Align with Module 1.2's 1.37 pin and the digest from the kind release. Use pinned nginx and BusyBox and one dated setup snapshot. Teach native sidecar syntax and startup order where it affects design. Retire the unsupported Kubernetes introduction, pause trivia and release-era statements. The sandbox and restart concepts stay in the model. |
| F6. QoS and requests were overgeneralized. | Explain per-container classification and request defaulting, then show the actual memory fixture's QoS. Separate a cgroup memory kill from node-pressure eviction. Keep CFS quota behavior, schedule fit, and the difference between hard rules and preferences. |
| F7. Repetition and missing diagnostic mechanics. | Remove PLEG, IPAM, veth and plugin-specific routing internals, the duplicate decision essay and the generalized troubleshooting claims. Keep the Pod sandbox and Events relationship. Show an illustrative last-state and previous-log diagnosis, explain the probes and phase limits, and add native sidecar and debug API mechanics. The ephemeral-container portion of LO2 is now a debugging choice. The native sidecar and regular init decisions stay in the teaching and quiz. |
| F8. Hints disclosed the answer and practice covered a narrow case. | Separate the concept hints, executable solutions and recovery feedback. Inspect readiness before and after the writer creates the page. Compare the retained memory termination and QoS with an independent failing worker's previous output. The quiz distinguishes pull, configuration and crash failures and covers QoS and CPU throttle. |

The optional prerequisite, phase, probe, browser scope and source-link nits are covered by the same repairs. The raw `<code>` inside quiz summaries follows the page's rendering convention. Both sibling routes resolve. The 65–90 minute estimate allocates 30–40 minutes for theory and quiz and 35–50 minutes for local setup, observation and cleanup. The accepted hub still shows 80–110 minutes for Module 1.3.

## Omission census

The author read all 704 lines of the final page, including inline text, frontmatter, tables, quiz summaries and source links. The census binds 401 lines to claim IDs. The other 303 are whitespace, markup, headings or disclosure labels without separate assertions. The line-level census has zero uncovered statements. Its TSV has SHA-256 `086638a849e1f862b2106063fff64b8a8b34f4afbf2ed079a72431e23e9e1b96` and is in the handoff archive.

| Page material | Census coverage |
| --- | --- |
| Frontmatter, badge, prerequisites, timing and outcomes, lines 1–28 | KB13-001 through KB13-009 cover the title and route, scenario, duration, prerequisites and each stated outcome. |
| Scenario, sandbox and lifecycle, lines 29–95 | KB13-010 through KB13-026 cover placement and replacement, sharing, both diagrams and readiness decisions. |
| Manifests, requests, limits and placement, lines 96–162 | KB13-027 through KB13-048 cover the minimal example, field map, defaults, QoS and placement constraints. |
| Patterns, storage, security and diagnosis, lines 163–249 | KB13-049 through KB13-076 cover the pattern examples, native sidecar fragment, command semantics, excerpts and decision tables. |
| Quiz, lines 250–314 | KB13-077 through KB13-096 cover the ten question-and-answer pairs. The stems supply the scenario assumptions and the answers carry the factual premises of any advice. |
| Lab setup, tasks and cleanup, lines 315–671 | KB13-097 through KB13-149 cover setup, inputs, code, hints, expected observations and the cleanup boundary. |
| Transfer and success criteria, lines 672–692 | KB13-150 through KB13-154 cover the new Pod's storage, recorded state and practice checks. |
| References and next module, lines 693–704 | KB13-155 through KB13-162 cover every source link and the Deployments route and scope. |

## Version and evidence choices

Use the Kubernetes 1.37 and kind v0.33.0 pins shared by Modules 1.1 and 1.2. The current `kubernetes.io` site serves the 1.37 documentation. The versioned 1.37 subdomain did not present a matching TLS certificate. The references use the current 1.37 documentation plus the pinned 1.37 upstream API types and source for version-sensitive details. The lab pins the kind node and application images. The hosted scenario keeps its own 25-minute estimate and four-step command practice. The local lab adds shared-volume, loopback and memory-limit diagnosis.

The seed uses one link waiver for the existing hosted scenario button. Its destination is outside the capture allowlist. The pinned project scenario definition and committed URL convention substantiate the route and metadata. The route returned HTTP 200. This is a route check. The runtime proof is for the local exercise.

The final page SHA-256 is `f5bd1cf3c43074474cd4e6f6b54507e2dafcb46e541895447205704bc06fd0c0`. The bound proof SHA-256 is `1471b2fd5997c0df7e23f14a4a13d97faecefcf3a3840ac9087370ce0812407a`. It inventories eight required blocks and 26 statements. The PR records the exact-head editorial, guidance record, lab run and merge review. The preparation uses upstream documents and Git evidence as candidates. A later source round can consume eligible main-branch lab observations.
