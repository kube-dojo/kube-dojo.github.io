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

Read each line of the final page. Bind material descriptions, examples, literals and links to the claim IDs in the source proposal. Record headings, disclosure markers, comments and prompts that carry no assertion. Record every other line without a supporting claim and either seed or retire the statement. The detailed table starts with these review groups.

| Page material | Census coverage |
| --- | --- |
| Frontmatter, hosted badge, prerequisites and timing | Include the title, slug, order, hosted scenario identity, browser estimate and lab scope. |
| Outcomes, introductory scenario, sandbox and lifecycle | Include learning-outcome mapping, namespace sharing, restart and replacement behavior, phase, conditions and probes. |
| Manifest, resource and placement decisions | Include examples, API fields, prerequisites, default behavior, scheduler constraints, resource limits and QoS qualifications. |
| Container patterns, security, storage and diagnosis | Include mechanism claims, distinct decision premises and each diagnostics table row. |
| Quiz and transfer | Read each summary, scenario assumption and answer. Cover every factual basis for each recommended action. |
| Lab setup, tasks and cleanup | Cover every code block and its teaching, hints, expected observations and ownership checks. |
| Source list and next module | Match every link to a capture or committed target and check the advertised scope. |

## Version and evidence choices

Use the Kubernetes 1.37 and kind v0.33.0 pins shared by Modules 1.1 and 1.2. The current `kubernetes.io` site serves the 1.37 documentation. The versioned 1.37 subdomain did not present a matching TLS certificate. The references use the current 1.37 documentation plus the pinned 1.37 upstream API types and source for version-sensitive details. The lab pins the kind node and application images. The hosted scenario keeps its own 25-minute estimate and four-step command practice. The local lab adds shared-volume, loopback and memory-limit diagnosis.
