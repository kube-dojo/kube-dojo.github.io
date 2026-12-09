# Modern DevOps 1.2 GitOps source fix round 4

The source receipt builder refused with `claim_verdict`. `claim MD12-C046 is not SUPPORTED (UNSUPPORTED)`.

Of 124 claims, 119 were supported, 5 unsupported, 0 contradicted and 0 unreadable. Of 63 guidance premises, 61 were supported, 2 unsupported, 0 contradicted and 0 unreadable. The census recorded 0 material omissions. The builder found zero verdict flips. [Combined verdicts](2026-12-09-modern-devops-module-1.2-fix-round-4-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4601](https://github.com/kube-dojo/kube-dojo.github.io/pull/4601) at `fad76954eae6d3dac18828cd23015e660df519cd`. GPT-6.2 Sol (OpenAI, Codex) authored it. Lesson blob `3191179d8fdf4892f7901f1f324a4b63e101cc31` and page digest `sha256:d214b63aabfd77b324e17b4f2130d815e4dd6f090344c1705c8215a62587169b` bind the lesson. The canonical seed digest is `sha256:424dc5808d2443925d80b8b91950507354299e4ae30e6ec4c02f66914d7e36a1` and the full source packet digest is `sha256:b3f84967f109b59e62c8bfd53eaa69e050dc0b754f397f222b96c8e5c76d5b36`.

The parent seed digest is `sha256:6ae789d409279d7290d4abf9256860e10a212fdef18514f69834cc4cc167182f` and the prior verdicts digest is `sha256:f1046e51887e3f4c222da442091f6323bb93e5c694559c56e71ae31a805a23bb`. Main's builder carried 45 judgments and reopened 79. Batch 1 checked lines 347–486 for material omissions. All 7 source batches share unpublished pin `53376a80b0efcbb69e2702fcf751fed57a968736`.

## Editorial, lab and deployment

Gemini 4 Neon High (Google, native AGY) scored the lesson 35/40 and the lab 22/25. All dimensions met their floors, and the reviewer approved all 18 guidance claims. [Editorial record](2026-12-09-modern-devops-module-1.2-fix-4-editorial.md) · [Guidance editorial](2026-12-09-modern-devops-module-1.2-fix-4-guidance-editorial.json)

The main-push kind job tested `fad76954eae6d3dac18828cd23015e660df519cd`. Artifact `16279416671` has ZIP SHA-256 `9919d662bf6396e763644ffacb2b86dd8a3dcdb84e693583300c13f2c6c4c448`. It binds the page and proof SHA-256 `5f0b3ad89a8e6b5e2b87359d576198d7b6cf6ebed8e290d6d2a68d2b4127af2e` to 6 passed blocks, 56 exercise statement records and 22 verification records. The four waits and the UID, desired-count and live-image comparisons passed. [Run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48288785062/job/148250430008)

The deployed lesson returned HTTP 200 for Pages head `fad76954eae6d3dac18828cd23015e660df519cd`. All 5 HTML checks passed. HTML SHA-256 `5bb9a03260dac920aea1081056353d7d5e8817fe13722703f6d21e3e57cdb111`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48288785070) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-fix-round-4-deployed-smoke.json)

## Validated source batches

Claude Opus 5.5 (Anthropic, native Claude Code) supplied every source batch in read-only mode at high effort. The validator checked the exact task, nonce and pin, model attestation, sealed reply digest, coverage, candidate membership and each quote within an unredacted source line.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-40-md12fix4-b01a` | `28c683b039224f69b00a2e2207cf01bf` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-40-md12fix4-b02a` | `0af95ae5d322482aa4fa33bcc888bab5` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-40-md12fix4-b03a` | `3480db89a08f45b1b597e947f7a1658a` | 8 | 4 | 0 | 0 |
| 4 | `turn-kd-40-md12fix4-b04a` | `289ccdba7f724dd6a3f8653ba44a3e5f` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-40-md12fix4-b05a` | `0050a6d88b974a108fc68873a14db56d` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-40-md12fix4-b06a` | `acfe96f58cc4410bb29c362f731d2ba1` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-40-md12fix4-b07a` | `ef75c501a71f4a9a962792205ecfc54d` | 7 | 0 | 0 | 0 |

### Rejected attempts

Every batch reply passed first-attempt validation.
- The launcher refused `b07a-launch-1` before a verifier task started with `MODEL_HEADROOM_USAGE_UNKNOWN`. A successful launch still needed a sealed verifier reply.

## Finding classes

| Finding class | Whole-page and seed census | Disposition |
| --- | --- | --- |
| A. Live reads after apply, scale or revert | C016 (79), C048 (349–359), C049/C050 (365–396), C051/C052/C053 (404–437), C054/C055/C056 (443–483), C063/C064/C065 (489–522), C059 (602–606), and transfer C058/G018 (592, 596) | C016 and C051 describe drift and preview. C048 and C054 ask for predictions or distinguish the status and desired fields. C049 and C050 wait for readiness during initial apply. C052 and C053 retain the live-spec and UID tests and wait after returning the desired count to 2. C055 and C056 wait for 1 after the downscale and 2 after restoring the file, and describe UID equality as the exercise's comparison. C063–C065 cover the unapplied stretch: the live-image tests are separate from the file edit, preview and revert. C059 states exercise success criteria. C058 and G018 ask for hypothetical transfer readings. The hosted proof checks the bounded exercise outcomes, including the immediate spec/image reads and UID comparisons. |
| B. Inline output syntax and option delimiters | Inline `-o jsonpath=` occurs at 389, 391, 422, 429, 432–433, 472, 478–479, 516 and 519. Standalone `--` occurs at 315, 328, 385, 461–462, 507–508, 541, 557, 566, 571, 576, 579 and 581–582. The separate JSONPath wait form occurs at 392, 434, 473 and 480. | Each inline output claim gets the pinned JSONPath document and `kubectl get`. The waits get `kubectl wait` and the Deployment field definitions. The `cd` and `git add` calls bind their Bash and Git references. The `grep`, `mv`, `rm` and `rmdir` calls bind the command reference and the delimiter rule from the GNU Grep or Coreutils manual. |
| C. Multi-command factual claims | C047 setup, C049 Task 1 solution, C052 Task 2 solution, C055 Task 3 solution, C057 cleanup and C064 stretch. Other external spans were checked, including the Git revert discussion C027 and reference list C060. | Split the six blocks by operation and candidate family. In C055 the edit/commit, diff, two apply/rollout pairs, desired-count and UID checks, two waits, and revert/file check each receive scoped candidates. C027 already binds the Git revert manual to its variants. C060 lists references. |

### MD12-C046, UNSUPPORTED

Lesson lines 264–276. Class C. Setup guidance combines claims about Git's repository-free environment listing and the Docker inspect result. Its candidates leave both premises open.

> The advice's Docker and Bash premises hold, but two setup premises are unresolved: --local-env-vars is not documented as usable outside a repository (I1), and no candidate shows docker inspect {{.Id}} yields the container ID (I7).

### MD12-C046.I1, UNSUPPORTED

Class C. Git invocation outside a repository and the line-per-name output contract.

> Most rev-parse options need a repository unless otherwise specified; --local-env-vars has no exemption, and setup runs it from an arbitrary directory.

### MD12-C046.I7, UNSUPPORTED

Class C. Docker inspection data and the mapping from the JSON Id field to the format expression.

> The docker inspect page never shows a container Id field; no candidate establishes what {{.Id}} yields.

### MD12-C047, UNSUPPORTED

Lesson lines 283–290. Class C. Docker context inspection and interpretation of the unix:// endpoint require distinct evidence.

> Bash unalias/unset -f, ${DOCKER_HOST+x}, the == pattern test and the Endpoints.docker.Host template are documented. The message equates a unix://* host with a local Unix-socket context, but none of this claim's candidates says unix:// is a Unix socket; the example shows npipe.

### MD12-C047-02, UNSUPPORTED

Lesson lines 292–295. Class C. Kubectl flag references describe context selection. The generated kind context name also needs evidence from kind.

> kubectl get documents --kubeconfig, --context and -n; Bash documents [[ -n ]], -s and command. Neither candidate establishes that kind names the context kind-<cluster>, so the hard-coded --context value is unsupported here.

### MD12-C047-04, UNSUPPORTED

Lesson lines 301–309. Class C. Shell syntax and configuration variables have support. The Git invocation and its output before repository setup need separate evidence.

> Setup runs git rev-parse --local-env-vars before any repository exists. The page says most options need a repository unless otherwise specified and gives --local-env-vars no exemption or line-per-name format. The Bash and GIT_CONFIG_* parts are documented.

### MD12-C047-11, UNSUPPORTED

Lesson lines 335–337. Class C. The Docker Id field, ID format and kind Docker provider's node name need separate evidence.

> The candidates support docker inspect --type and --format, the Id JSON field and kubectl create namespace. None establishes that a container Id is 64 lowercase hex, a guard this setup requires, or that kind names the node container <cluster>-control-plane.

## Receipt disposition

The raw-source replay verified 67 retained upstream captures and re-derived 2 redacted source records.

The builder refused before issuing a receipt. The direct ledger check and its in-memory control require a receipt and were skipped. The Prerequisites lead owns the remaining source evidence.

Repair review also recorded a nonblocking reference-list omission (F1). The inline `kubectl wait` reference appears in the lesson body and is absent from its Sources list. The Prerequisites lead owns that editorial follow-up.
