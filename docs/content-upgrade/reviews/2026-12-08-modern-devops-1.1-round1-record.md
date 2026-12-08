# Modern DevOps 1.1 source verification round 1

The source receipt refused with `claim_verdict` at `claim MD11-C002 is not SUPPORTED (UNSUPPORTED)`. Of 131 claims, 114 were supported, 17 unsupported and 0 contradicted. The whole-page census reported 0 omissions. Of 87 judged advice premises, 84 were supported, 3 unsupported and 0 contradicted. [Combined verdicts](2026-12-08-modern-devops-1.1-round1-source-verdicts.json)

## Frozen inputs

The preparation landed in [PR #4536](https://github.com/kube-dojo/kube-dojo.github.io/pull/4536) at `6dec2205f4d7fd36dd270c8766c2e9c8166094d6`. The English lesson has Git blob `0e536ff74ca2affc0ae317af21144f17aa995be2` and SHA-256 `3c729d5429ea612544fe1a3f5c10363ce3d17487a387c2fe14301995f657d45b`. GPT-6.2 Sol (OpenAI) prepared the lesson and its seed.

The canonical seed SHA-256 is `c3b66d34dc227972a093a30f821c4908f168072bc09d35329fc34f785a8b19d8`. It declares 131 claims, including 24 advice claims with 56 declared premises, and 79 sources (72 upstream captures and 7 Git objects). [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.1-infrastructure-as-code.json)

The packet builder on main reproduced the archived packet byte for byte with SHA-256 `096457936b7f9db665db6610b52b915aa2f35c4bd5490c4526295a095fb54d55`. The 168-entry preparation manifest passed. The 11 reduced packets share unpublished Git pin `cfdef4622bed9b55183d61f5dd1fbdba7f31cf72`. Each holds at most 12 claims. Batch 1 checked the whole page using its 12 assigned claims and 119 additional census rows.

## Independent editorial and lab evidence

Gemini 4 Neon High (Google, native AGY) approved the frozen page at 35/40 for the lesson, 21/25 for the lab and 24/24 advice claims. The guidance editorial record has SHA-256 `4ae71774338588ce232d44f6113ccc1e32137046c4a85802e60b2e6605444ad8` and binds page SHA-256 `3c729d5429ea612544fe1a3f5c10363ce3d17487a387c2fe14301995f657d45b`.

The main-push lab job concluded `success` at `6dec2205f4d7fd36dd270c8766c2e9c8166094d6`. The job summary names page SHA-256 `3c729d5429ea612544fe1a3f5c10363ce3d17487a387c2fe14301995f657d45b` and proof SHA-256 `dcb808201e64f3ec13f28e1ea11d88e1a2df785525e813845a3e27db473e645e` and shows 5 of 5 blocks and 32 of 32 statements passed. The sealed artifact index names the same digests. The seed contains no `lab_run` candidates. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48175806912/job/147865384401)

## Validated batches

Claude Opus 5.5 (Anthropic) on Claude, at high effort in read-only mode, supplied every accepted batch. The runner verified model attestation, pin, packet binding, assigned coverage, and the URI, digest, literal quote and locator of every citation, including citations on negative judgments.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-md11r1-b01a` | `f5d4eaa1159543adb1e664e7d93daf63` | 9 | 3 | 0 | 0 |
| 2 | `turn-kd-38-md11r1-b02a` | `42d27b414abf475982178f730c351446` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-md11r1-b03a` | `a7b0b73133e0411a9be6817515a22a61` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-md11r1-b04a` | `dbf69df135ef4e48bc40cd670e50ff0d` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-38-md11r1-b05a` | `fe53ed51621f4b3a915480faae1f2ea4` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-md11r1-b06a` | `8f43a205fa234a828ba6f19b40d65bd1` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-38-md11r1-b07a` | `1fb15a1b9c054345858c4901afb44b0f` | 7 | 5 | 0 | 0 |
| 8 | `turn-kd-38-md11r1-b08a` | `5a5b2658b4a2420ebb0e17660fe104da` | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-38-md11r1-b09a` | `94151315bd1b45a8a13a39810308b0f0` | 11 | 1 | 0 | 0 |
| 10 | `turn-kd-38-md11r1-b10a` | `62a047281e314190a4352ea80f5368bc` | 8 | 4 | 0 | 0 |
| 11 | `turn-kd-38-md11r1-b11a` | `e0d29377f48b48b88e23857e275b61d0` | 9 | 2 | 0 | 0 |

The combined verdicts have SHA-256 `c55a10d618eb15ff56e67fb35425eccf0e493cbb9f235899c03eb410108db4e8`.

Every batch passed validation on its first attempt.

The round had no verdict flips.

## Finding classes

| Class | Meaning | Members |
| --- | --- | --- |
| Lesson complexity descriptor | The metadata candidate establishes the canonical complexity marker. The foundational-concept descriptor needs its own support. | `MD11-C002` |
| Deployment revision and repository history | The cited deployment record describes environment, URL and job status and leaves the applied definition unidentified. The advice row also needs the repository history candidate already used in a separate factual row. | `MD11-C009`, `MD11-G001`, `MD11-G001.I1`, `MD11-G001.I2`, `MD11-C020` |
| Rollout completion and workload availability | The captured command reference says rollout status watches completion. Its description leaves the lesson's workload availability claim unsupported. | `MD11-C031` |
| Pinned kubectl release and printed version | The captured changelog contains GitHub navigation and the install example uses v1.37.0. The v1.37.3 pin and the exact printed client-version line need version-specific evidence. | `MD11-C055`, `MD11-C060` |
| Default Docker context selection | The sources document the template field and DOCKER_HOST override. The identity of the context selected by a no-argument inspect call needs evidence. | `MD11-C057` |
| kind-generated names and Docker inspect ID | The selected sources establish command flags and formats for other examples. The kind kubeconfig context name, node container name and exact inspect ID shape need evidence for the lab's own commands. | `MD11-C058`, `MD11-C063`, `MD11-C091` |
| ConfigMap apply preview | The hint combines reading a ConfigMap key with previewing an apply. Its candidates establish the read and leave the preview unsupported. | `MD11-C082` |
| Empty kubectl diff override | The snapshots establish the documented diff exit codes and Bash's command-scoped export. Clearing KUBECTL_EXTERNAL_DIFF relies on a kubectl fallback that needs its own evidence. | `MD11-C087` |
| Setup variables and terminal scope | The Docker captures establish the context checks. The reason for running cleanup in the setup terminal depends on the scope of its shell variables. | `MD11-G023`, `MD11-G023.I1` |
| Temporary directory suffix | The selected mktemp capture describes substitution for X characters. The cleanup guard needs evidence that exactly eight replacements fall in its accepted character set. | `MD11-C090` |
| Observed ConfigMap and cleanup results | Upstream references explain what the commands do. The past-tense ConfigMap values and removal of lab resources and workspace need evidence from the execution that produced them. | `MD11-C097`, `MD11-C098` |

## Verifier findings

The quoted rationales and omissions reproduce the verifier's text verbatim.

### MD11-C002, UNSUPPORTED

Lesson complexity descriptor. Page line 9.

> The record establishes only the canonical [MEDIUM] complexity marker. No C002 candidate characterises the module as a 'foundational concept'; that descriptor lacks support (the hub's 'section's foundation' wording is not a C002 candidate).

### MD11-C009, UNSUPPORTED

Deployment revision and repository history. Page line 27.

> Files, desired/actual state, commit history and live reads are supported (HashiCorp, controller, git log, kubectl get). But the captured GitHub page says a deployment object records environment, URL and job state, not which revision the job tried to apply.

### MD11-G001, UNSUPPORTED

Deployment revision and repository history. Page line 29.

> Correctly labelled advice. P1 and P2 are supported, but the comparison depends on implicit premises I1 (deployment record names a revision) and I2 (repository history) that the G001 candidates do not establish.

### MD11-G001.I1, UNSUPPORTED

Deployment revision and repository history. Page line 29.

> One of the 'three records' compared. G001 has no deployment-record candidate; the GitHub capture (a C009 candidate) shows environment, URL and state fields, not a revision. Gap: no source shows a deployment record names the applied revision.

### MD11-G001.I2, UNSUPPORTED

Deployment revision and repository history. Page line 29.

> No G001 candidate covers repository history. The git log page (a C009 candidate) would show commit logs, but it is not a candidate for this advice row.

### MD11-C020, UNSUPPORTED

Deployment revision and repository history. Page line 61.

> The cited GitHub page says a job creates a deployment object with environment, URL and job status. It does not show the record storing the commit, ref or definition applied, so 'which definition' is not established.

### MD11-C031, UNSUPPORTED

Rollout completion and workload availability. Page line 108.

> The admission policy page supports rejecting an incoming object whose validation fails. The rollout status capture only says it watches the rollout until it is done; no candidate states that this checks whether the workload actually becomes available.

### MD11-C055, UNSUPPORTED

Pinned kubectl release and printed version. Page line 211.

> kind release, node digest, asset checksums and nginx digest are supported, but the kubectl v1.37.3 CHANGELOG capture holds only GitHub navigation; the install page shows only a v1.37.0 example, so v1.37.3 is unestablished.

### MD11-C057, UNSUPPORTED

Default Docker context selection. Page lines 218 to 223.

> DOCKER_HOST override, Go templates and the Endpoints.docker.Host field are documented, but no candidate states which context a no-argument docker context inspect reports, so checking the active endpoint is unestablished.

### MD11-C058, UNSUPPORTED

kind-generated names and Docker inspect ID. Page lines 225 to 228.

> kubectl flags and Bash command/-s semantics are documented, but no candidate bound to this claim shows that kind names the kubeconfig context kind-<cluster>; the kind quick start is absent here.

### MD11-C060, UNSUPPORTED

Pinned kubectl release and printed version. Page lines 235 to 237.

> kind version prints 'kind v0.33.0 <go> <os/arch>' per version.go, but no candidate shows the 'Client Version:' line format and the v1.37.3 changelog capture lacks content.

### MD11-C063, UNSUPPORTED

kind-generated names and Docker inspect ID. Page lines 251 to 256.

> --type and --format are documented, but no bound candidate shows kind naming the node container <cluster>-control-plane, nor an inspect .Id field that is 64 lowercase hex; the 64-hex example is docker run output.

### MD11-C082, UNSUPPORTED

ConfigMap apply preview. Page line 344.

> Candidates support reading the key from ConfigMap data with get and JSONPath, but none of this claim's candidates (config-map-v1, kubectl_get, jsonpath) documents previewing what applying a file would change; kubectl diff or declarative-config evidence is absent from its candidate set.

### MD11-C087, UNSUPPORTED

Empty kubectl diff override. Page lines 362 to 366.

> The capture supports diff exit codes (1 = differences) and bash's function-prefix export, but no candidate states that an empty KUBECTL_EXTERNAL_DIFF falls back to the default diff. The command relies on that behavior to make exit status 1 meaningful.

### MD11-G023, UNSUPPORTED

Setup variables and terminal scope. Page line 377.

> The label is confirmed. P1 and P2 are supported. Implicit premise I1, which explains why cleanup must run in the setup terminal, has no evidence among G023's candidates, so the advice cannot be confirmed.

### MD11-G023.I1, UNSUPPORTED

Setup variables and terminal scope. Page line 377.

> G023's candidates cover only Docker info and contexts. Neither addresses shell variable scope across terminals. The bash manual was captured for other claims but is not bound to G023.

### MD11-C090, UNSUPPORTED

Temporary directory suffix. Page lines 380 to 394.

> The bash manual supports the expansion, regex and cd -P/pwd -P constructs, and tr supports case conversion. However, the mktemp capture never says which characters replace the X's. That leaves the guard's [[:alnum:]]{8} match unsupported, and cleanup depends on it.

### MD11-C091, UNSUPPORTED

kind-generated names and Docker inspect ID. Page lines 395 to 405.

> docker info's ID, kind get clusters, KIND_EXPERIMENTAL_PROVIDER and grep -Fxq are supported. The inspect capture documents --type and templates but never shows a container .Id field. The <cluster>-control-plane name appears only as one default example.

### MD11-C097, UNSUPPORTED

Observed ConfigMap and cleanup results. Page line 445.

> Past-tense observed lab sequence. Docs show apply sets file fields and patch updates fields, and the lesson's own script asserts each read, but no lab_run candidate establishes that the dark, light, dark reads were actually observed.

### MD11-C098, UNSUPPORTED

Observed ConfigMap and cleanup results. Page line 446.

> Observed cleanup outcome. kind and rmdir sources explain what the cleanup commands do, but no lab_run candidate shows the cleanup ran and removed the cluster, objects and workspace.

## Deployed smoke

The active Pages deployment at `6dec2205f4d7fd36dd270c8766c2e9c8166094d6` returned HTTP 200 for the frozen lesson at `2026-12-08T22:35:01.917440+00:00`. All 5 exact HTML checks passed. The smoke record SHA-256 is `0efe17f38f596daade8ae89e69a8091fde32d92fd3a0e52118309d6f554c1259`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48175807103) · [Deployed smoke](2026-12-08-modern-devops-1.1-round1-deployed-smoke.json)

The Prerequisites lead owns the source repair and any later ledger adoption.
