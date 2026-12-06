# Docker Fundamentals repair and source preparation (#2278)

## Provenance

The page on main `4355366fd57a7eff733a330588275bce4a2fe6a5` has blob `2d0584d14aa120fd3c3b2b6c8ac1bbd97794f458`, SHA-256 `57596450c0544cd69d64600ff292e63b93c9ec51617ae6fde929b05fd818d78c`, and 977 lines. The original learner prose came from the OpenAI family. Codex, model GPT-6.2 Sol (OpenAI), authored this repair. The [standing #2278 single-page repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627) covers the lesson, seed, lab proof, proof-list entry, and this record.

The baseline editorial call pinned `228d2978c885608c6b5cf5cf77b437f6755aebab`, whose tree equals that main revision. Claude Opus 5.5 ran at high effort on native Claude Code, Anthropic family. It returned `NEEDS_CHANGES` on 2026-12-06 at 11:11:38 UTC. D1–D8 were `4, 4, 4, 4, 4, 3, 4, 4` (31/40). L1–L5 were `4, 3, 4, 3, 3` (17/25). The driver recovered the sealed reply after the detached launcher lost the parent task identity. The evidence archive retains the verbatim reply, SHA-256 `f2e015fb129e77df92b0def33f7b1689698890fa946206179a3e32cb10f771ae`.

The November whole-page reviews provide diagnostic leads. The repair preserves the lesson's reading estimate and the installation anchor used by First Cluster. Source judgments and live deployment evidence belong to the subsequent source round and adoption.

## Editorial dispositions

| Baseline finding | Change and teaching effect |
| --- | --- |
| M1. Duplicated and misplaced cards | The lab uses in-body predictions and an optional transfer exercise. The live checks, debugging hints and quiz retain the port, runtime user and image choice decisions. |
| M2. Compose-to-Kubernetes outcome under-taught | The comparison maps image, environment and service ports to the corresponding Kubernetes configuration. Quiz 6 asks the learner to map a new pair of port numbers. |
| M3. The database checked its own DNS name | A second Compose container requests the greeting from `web:8000`. The host request and the service-name request have distinct expected outputs. |
| M4. The advanced exercise observed root but gave little practice with image quality or integration | The learner runs the image as UID 10001, changes app code, observes the helper copy step's cache hit, then uses the original image with two Compose services. Three hints lead from process evidence to an environment fix. A final reflection applies the diagnostic approach to a batch job. |
| M5. Repeated examples and summaries increased the reading load | One used Dockerfile and a short instruction table replace parallel Python builds. The cache experiment and image mistakes table replace repeated summaries. Module 1.1 owns registry background. A single port prediction replaces the repeated mismatch scenarios. |
| M6. Ownership prose repeated and shell guards were unexplained | The local practice environment, recorded IDs, generated volume name and short explanation of `${variable:?message}` establish the cleanup boundaries. |
| M7. Compose lacked a clear project directory and removed volumes twice | Compose uses an explicit file and project in the fresh workspace, reuses the built image and takes down the owned project once. The volume practice removes its own volume after verification. |
| M8. Several prompts disclosed their answers immediately | The cache ordering and published-port questions precede descriptive closed reveals. The lab asks for observations before showing worked commands. |

The repair cuts privileged installation commands, vendor and version trivia, unsourced pull-size figures, and the Kubernetes command preview. Official installation links cover environment setup. The dated snapshot retains the Engine minimum and pinned base used by the lab. Container isolation stays in Module 1.1. The Docker and Compose comparison prepares learners for the next Kubernetes module.

The Flask, nginx, PostgreSQL and interactive package installation variants become one greeting app that starts in a known failure state when its setting is absent. Learners still build, publish a port, change a setting, debug, mount storage across replacement and inspect a running process. The helper-copy experiment retains the cache principle without installing packages. The non-root exercise retains the process-user check. Only the local, supervised lab path is required.

The prior port-conflict recovery is replaced by a prepared unused loopback port and capture of the new container ID before start. The earlier volume name reuse issue is removed by Docker generating the volume name. The old database password, tag currency, and post-removal cleanup questions no longer apply to the greeting app. The separate image tags and volume have explicit teardown. There are no hosted playground links.

The second editorial call ran on `6b204b41f8c7718b512e39758ac75885d64cc4bd` and independently verified the hosted exercise. Claude Opus 5.5 (Anthropic, native Claude Code) returned `NEEDS_CHANGES` on 2026-12-06 at 11:55:06 UTC. D1–D8 were eight scores of 4 (32/40), and L1–L5 were `4, 5, 4, 4, 4` (21/25). The archive retains the sealed reply, SHA-256 `0653291eea7edf1d5be47e4a6f5564c8a78649da47e5afc237f99f139ca37e75`.

| Second-call finding | Change |
| --- | --- |
| R1. The question supplied the choice of a cluster orchestrator | The decision table names recovery across a pool of machines. Quiz 6 now asks learners to select a tool from that requirement and justify the image and port settings. |
| R2. Two reveal titles disclosed the answers | "Compare your diagnosis" and "Walk through the rebuild" leave the decisions to the learner. |
| N1–N4 and N9. Repeated predictions and unclear feedback | Level 1 asks about the process user. Quiz 1 changes the dependency file, and Quiz 5 asks for evidence before switching bases. The volume explanation names why the explicit mount survives removal and where it appears. |
| N5–N8. Optional setup and command explanations | The failure diagnosis names which observation comes from each command, and the request explanation names the container port. The remaining suggestions concern command-option detail, a tag-conflict diagnostic, estimated study time, and the app bind address. |

The quiz and feedback changes leave the hosted commands unchanged. The proof and seed are rebound to the new page. The final-byte editorial verdict and hosted result are recorded on the PR.

## Lab diagnosis and proof

The baseline scratch-HOME inventory found six blocks under Hands-On Exercise. Every block has a decision.

| Baseline block | Disposition |
| --- | --- |
| 1, line 767 | Replace the grouped nginx directory and build commands with a fresh workspace, a checked image tag, a build and separate start and HTTP checks. |
| 2, line 800 | Replace the PostgreSQL timing and initialization dependency with the app's deterministic missing-setting exit. Wait for the process, check status and logs, then prove the running replacement's process, copied file and setting. |
| 3, line 831 | Replace the advisory volume name filter with an engine-generated name and prove the replacement actually reads the marker. |
| 4, line 843 | Remove only the recorded exercise volume after the replacement exits. The proof checks that the volume is gone. |
| 5, line 866 | Replace interactive shells and package installation with noninteractive `exec`, an actual cache observation and a two-service request. |
| 6, line 897 | Teardown follows each phase. Record container and project cleanup and check that both exercise image tags are gone. |

The baseline Compose example outside the lab required an interactive log follow and never checked app-to-database traffic. It moves into the lab as a finite client request.

In the first hosted run, the HTTP request reached the port before the app was ready and curl reported a connection reset. The proof stopped before cleanup, which left port 8080 occupied for the following proof. The revised lab uses port 18082 and bounded retries that include connection resets. The proof checks the new port's availability and still requires the expected response.

The final page has blob `aa491b3e16b9967f353e5612cf9872aa1fc3871c`, SHA-256 `188161998c754fa71c2e637dc939b84bc297ef5d631431a6abbaffed1a82ae30`, and 466 lines. `lab_proof.py check` bound all 13 required blocks and 62 statements to proof SHA-256 `281db86b39f94942bd2ce0da66ad21a3ac5d6634d9b933efcc4a4bb1dc1e9af1`. The proof checks that the pinned base is absent before the hosted pull, the local endpoint is available, and the Compose project has no prior containers or network. It verifies the greeting, non-root UID, cache step, expected app exit, retained marker and cleanup. The PR carries the hosted run IDs and results.

## Source packet

Main's unmodified builder exited 0 for `seed` and `packet`. The canonical seed SHA-256 is `339acd32e1c252b7d4cb5d81a6af1869c779567612dca346549bf399838251fe`. The scratch packet SHA-256 is `b9b683726f600423f55c119421cd11c594d6caf34472c796ff0798b0db97b7f8`. There are 99 author claims and 68 snapshots, including 63 upstream captures and five Git objects. The fresh source round has nine planned batches, eight of 12 claims and one of three.

### Candidate literals

| Literals | Occurrences in claim spans | Candidate references |
| --- | ---: | --- |
| `--context` | 13 | Docker CLI reference |
| `--quiet` | 3 | Docker image list and Compose config references |
| `--chmod` | 3 | Dockerfile reference |
| `--name` | 1 | Docker create and run references |
| `--noproxy`, `--max-time`, `--retry`, `--retry-all-errors` | 3 each | curl command-line manual |
| `--progress` | 1 | Docker build reference |
| `--rm` | 4 | Docker run and Compose run references |
| `--format` | 3 | Docker inspect reference |
| `--mount` | 1 | Docker run and volume references |

### Candidate links

| Page lines | Links | Captures |
| --- | ---: | --- |
| 30 | 2 | Docker Engine installation and Docker Desktop documentation |
| 37 | 1 | Docker Hub's Python image tag metadata |
| 456–462 | 8 | Docker run, Dockerfile, cache, ports, volumes, Compose networking, and Kubernetes Deployment and Service documentation |
| 466 | 1 | Git object for Cloud Native 101 Module 1.3 |

The packet has zero literal gaps, zero link gaps and zero waivers. The evidence archive includes the per-claim tables, exact proposals and raw captures.

### Omission census

The author census marks each exact claim substring and accounts for every remaining nonblank span outside code fences. The remaining spans are 78 markup, heading, disclosure or table-label spans, 12 outcome or instruction spans, and 11 scenario, prediction or reflection spans. There are zero uncovered material statements. The separate source round starts with its own whole-page census.

### Local verification

`TestStructuralChecks` passed 8 tests. The lab-proof and source-receipt suites passed 105 tests total. The site health checker found zero errors and four existing warnings outside this page. The static module verifier's structural gates passed. Its optional live reachability check returned eight `fetch_failed` results because the project environment lacks `requests`. Each of those links returned HTTP 200 in the source-receipt capture path. CI provides the rendered page and hosted Docker execution gates.
