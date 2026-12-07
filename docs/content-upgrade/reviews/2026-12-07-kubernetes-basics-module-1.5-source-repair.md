# Kubernetes Basics 1.5 Services source preparation (#2278)

## Baseline and scope

The 684-line English lesson on main at `32c78600891f4e9f1f23f6d44cce83c65fbde26f` had SHA-256 `0244e61f725f3254dcee58a1dfd782b1282ad6420209254ab582898c5b9f7aa5`. Checkpoint `00cd99377ab179bf623f4303f67fcb2fabd8ae2f` added only the lab inventory. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson is assigned the title “Module 1.5: Services - Stable Networking” and route `prerequisites/kubernetes-basics/module-1.5-services`, with sidebar order 6 and `revision_pending: false`. Learners have completed Module 1.4 and can read Pod template labels and rollouts. The `[MEDIUM]` marker reflects practical Service design and layered diagnosis. The 70–100 minute planning estimate allows 25–35 minutes for reading and quiz, and 45–65 minutes for preparing the local tools, running the exercise and recording the checks. The accepted hub still gives 80–110 minutes. The prerequisites lead owns reconciliation.

The four outcomes cover a stable client address, exposure type selection, selector and port configuration, and diagnosis across labels, endpoint membership, DNS and the listener. Practice uses Bash, kind, kubectl and a local Docker Engine with registry access. The named-port fixture maps TCP Service port 8080 to port 80 on nginx Pods. The checkout trace illustrates a Service at `10.96.40.10` on port 80 and a Pod at `10.244.0.12` on port 8080. The next lesson moves to workload configuration. Detailed proxy rule debugging and higher-level routing are beyond this exercise.

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` in read-only task `turn-kd-33-kb15-ed1`, nonce `b65f25596fa14c73b4f94cc7c75df646`, at 12:50:57 UTC on 2026-12-07. D1–D8 were 4, 3, 3, 4, 3, 3, 3, 3 (26/40). L1–L5 were 2, 3, 2, 2, 2 (11/25). The sealed verbatim dispatch result has SHA-256 `03cd18d5121153a816d6e2f9f820cd18d0b48084557c8141813f1b0a81a8e54c`. The handoff export redacts local paths.

The hosted baseline completed six of 21 statements across eight required blocks. Setup printed a failure at line 516 but returned zero. Block 2, statement 1, line 526, then exited 1 with `Setup incomplete; stop`. The baseline proof SHA-256 was `47038d476f7d8c0f65c76b13ffce7d33410f8250e979cf661bbc3fbf57b9ae08`. [Hosted baseline job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47822730610/job/146641108461)

## Findings and cuts

| Finding and baseline members | Disposition and learning outcome |
| --- | --- |
| ED-01. Four interactive `run test` commands at 294, 298, 558 and 559 reused the same Pod and one fixed namespace. | One named BusyBox client performs DNS and HTTP checks in the exercise namespace. Remove the pre-lab mutation path and use `exec` against the same ready client. The diagnosis outcome gains a DNS, HTTP and recovery comparison without a deletion race. |
| ED-02. Legacy endpoint reads at 131, 335, 368, 468, 492, 544, 550, 589, 596, 633 and 663. | Keep one worked legacy Endpoints interpretation for the original diagnosis outcome. Use EndpointSlices and read readiness, address and port in theory and practice. Bound waits and prove the three-address, zero-address and restored-address states. |
| ED-03. Setup and cleanup relied on an external context and `readonly` variables at 501–520 and 605–622. Unpinned workload and probe images appeared at 95, 289, 294, 298, 526, 558 and 559. | Use the same private kind pattern as Deployments. Check Docker context, daemon and node identity, pin images and use one kubeconfig. Record enough state for same-shell cleanup and fresh setup. This preserves the local implementation and diagnosis path. |
| ED-04. Earlier minor at 22, 501, 550 and 670. | Follow the 1.37 exam pin for the practice environment. Put the tool and image versions in one dated setup snapshot and check the client and server at runtime. The live documentation serves 1.37. The versioned hostname failed certificate verification. Use live docs plus the exercise's pinned upstream code and API tag. |
| ED-05. Proxy-mode list at 80, packet-hop diagram at 236–256, ambiguous label mutation at 144 and readiness at 523. | Teach Service versus endpoint forwarding and name iptables and nftables as examples. Remove the false hop diagram and keep the allocation comparison, including the direct-to-Pod option. Distinguish the fixed Deployment selector from extra template labels. Configure an HTTP readiness probe. The design, comparison and implementation outcomes retain the mechanisms. |
| ED-06. Six in-body prompts at 69–78, 131–140, 225–234, 303, 339–348 and 430, and four unheaded cards at 624–658. | Retain three distinct predictions with their questions before closed answers. Retire repeated cards A, B and D, retaining their reasoning in the scale-out prompt, Quiz and Task 5. Retain the distinct pending-address case and add a two-revision port diagnosis. Put both cases under Transfer before the success criteria. The cuts remove repeated assessments without reducing any outcome. |
| ED-07. Task 1–5 alignment and output at 495–604 and 660–666. | Give learners goals, hints and expandable solutions. Task 2 uses a declarative named-port Service, Task 4 compares a NodePort preview, and Task 5 demonstrates working DNS with failed HTTP, then recovery. All four outcomes have a practical or transfer check. |
| ED-08. Repetition and missing worked examples at 84–88, 144–148, 258–266, 307–311, 366–378 and 391–430. | Condense the checkout narrative, remove the hotel and cashier analogies, the stale-rules anecdote and repeated default-exposure summaries. Fold decision and pattern material into the exposure table and diagnosis. Show the named port and matching Service, plus a four-step trace with illustrative output. Drop historical trivia and preserve the distinction between legacy Endpoints and EndpointSlices. Keep cost, access and listener decisions in the comparison and quiz. |
| ED-09. Early helper reference, unscoped mutation and unused links at 22, 94–127, 286–300, 677 and 680. | Put setup details in the lab. Keep the teaching snippets read-only or descriptive. The optional browser scenario and the local exercise have distinct instructions. Remove the source-IP and internal-traffic-policy links from the lesson's reading list. The four outcomes remain. |

The protocol table names TCP, UDP and SCTP. The local BusyBox client uses `wget` throughout. The original timing estimate is now explicitly a planning estimate. These choices address the four baseline nits, with the hub time difference recorded above.

## Scenario metadata and observed output

The page declares the optional browser scenario ID `prereq-k8s-1.5-services`, the 25-minute duration, the beginner label and the Kubernetes environment. The pinned scenario definition lists ClusterIP exposure, an in-cluster request and live NodePort creation. The route returned HTTP 200. It has one link waiver because its domain is outside the capture allowlist. The local proof covers the separate kind exercise.

The first hosted repair reached 33 of 42 statements. In Task 5 at line 477, the EndpointSlice controller represented a slice without backends as `endpoints: null`. The JSONPath filter rejected that value with `<nil> is not array or slice and cannot be filtered`. The Go template now ranges over the endpoints and emits no addresses for an empty slice. The proof's two readiness comparisons also tolerate empty slices in the list. A focused template check covered null, missing, empty and mixed endpoint lists. [First repaired hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47825144609/job/146649392866)

Gemini 4 Neon High approved the preceding page with nits on head `02dd8ce5618472e07f02844978df30abacde4178`, with 35/40 for the lesson, 22/25 for the lab and 14/14 advice entries approved. The sealed reply SHA-256 is `d05b5ad693a6866a08e2d18896d1a539d15aa6b542897fc8dd8afb52bd17b5c3`. The final editorial call and hosted run bind the corrected page.

The final page SHA-256 is `50c436ab3fb1cd95bcf48d25deed25869b50bb067f17d8f4f6394c8f67f642f5`. The proof SHA-256 is `d0b6dd14ac33ad351f9abca1b752604aec7ade989eb8551769211d9618f06462`. It inventories eight required blocks and 42 statements. The PR supplies the hosted job with the matching digests. The claims use upstream definitions, pinned implementations for CLI fields and Git evidence for lesson choices. The source verifier can cite an eligible main-branch lab observation after merge.

## Omission census

The author read every line, including frontmatter, table rows, disclosure labels, quiz answers, code and references. The 587-line census binds 300 lines to claims. The other 287 are headings, markup, blank lines, learner instructions or stipulated scenarios. There are zero uncovered statements in the author census. Its SHA-256 is `47d78b9cb6e6f2ce571735232c363529b03a0ca196124e2b4a1cddcf278fc70a`.

| Page material | Census coverage |
| --- | --- |
| Metadata, planning estimate, prerequisites and scope | KB15-001 through KB15-007 |
| Client design, Service creation and exposure choices | KB15-008 through KB15-025 |
| DNS, endpoint membership, trace and failure diagnosis | KB15-026 through KB15-037 |
| Quiz and browser scenario boundary | KB15-038 through KB15-045 |
| Pinned setup, manifest, client, selector repair and cleanup | KB15-046 through KB15-091 |
| Transfer feedback and success criteria | KB15-092 through KB15-094 |
| Sources and next route | KB15-095 through KB15-104 |
