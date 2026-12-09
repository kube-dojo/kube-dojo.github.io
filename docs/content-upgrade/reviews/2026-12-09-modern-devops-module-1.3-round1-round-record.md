# Modern DevOps 1.3 CI/CD Pipelines source verification round 1

The source receipt refused with `claim_verdict`. The first refusal was `MD13-C025`, which the verifier judged `UNSUPPORTED`. Of 291 claims, 237 were supported, 54 were unsupported, and 0 were contradicted. Of 26 guidance premises, 24 were supported, 2 were unsupported, and 0 were contradicted. The verifier reported 0 material omissions. [Combined verdicts](2026-12-09-modern-devops-module-1.3-round1-source-verdicts.json)

## Frozen inputs

[PR #4566](https://github.com/kube-dojo/kube-dojo.github.io/pull/4566) prepared the 616-line lesson and canonical seed at `3f4d775791aa7fc8dcecfe1601b238158a279bd8`. Grok 4.7 (xAI) authored both. The lesson has Git blob `008acbc328668fbe16dbe70875dbd9a460e5e8fc` and SHA-256 `5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7`. The seed has SHA-256 `19fa943710358169b01cda3d28fe1e64df606417c6d6f9117af538e205feff40` and binds 27 sources. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json)

Main's packet builder at `3f4d775791aa7fc8dcecfe1601b238158a279bd8` reproduced SHA-256 `da95b5dfc9a3d3f27c554b0839955b98b03dc9b8b4a14ae3b0e307918e3165e9` byte for byte from the verified preparation archive (SHA-256 `9919ace4d91d17eb34b8b16c15ed85b5a6bb7f0a3771c252691c829112135bcd`). The runner replayed all 21 retained raw upstream captures with their original metadata. The 25 reduced packets matched the archived plan and covered all 291 claims, with the whole-page census in batch 1. All source batches ran on unpublished pin `e0e5aaaef0a246fa170f4aa8f4fb866e16e3cba2`. The module verifier's command-output arithmetic gate passed. [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High editorial 6 approved these exact page bytes with 35/40 for the lesson, 22/25 for the lab, and six of six guidance claims. [Editorial decision](2026-12-09-modern-devops-module-1.3-editorial-6.md)

## Hosted lab and deployed smoke

The original main-push kind run [`48247633151`](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48247633151) was cancelled. The next eligible main-push run `48249422278` tested the same page and proof bytes at `85388c75dbd65ea4f39cd8d8c4026a95c4304b2b`. Its successful kind job `148117540236` finished 30 of 30 exercise statements. Its summary and sealed artifact `16259103191` bind the lesson SHA-256 above and proof SHA-256 `d33d7bf119512b99cb9cecc7ccb8fd586df0f5f8c5b040f3e08f6fc27e44e5a7`. The seed has zero `lab_run` candidates. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48249422278/job/148117540236)

The active Pages deployment at `3f4d775791aa7fc8dcecfe1601b238158a279bd8` served the frozen page with HTTP 200 at `2026-12-09T07:08:06.197567+00:00` and passed all 5 HTML checks. The HTML SHA-256 is `e66cff0cfdf47d1d38fe22fe6822f489c0152974bc9217daf6a29c84a9c23bc7`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48247633137) · [Deployed smoke](2026-12-09-modern-devops-module-1.3-round1-deployed-smoke.json)

## Validated batches

All accepted replies used attested Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort. The runner checked task, nonce, pin, reply digest, packet binding, coverage, and candidate URIs, digests and literal single-line quotes on claim and premise citations, including citations on negative judgments. At most two source batches ran at once.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-md13r1-b01a` | `e7f3e67595dc45229b8a87aefd02bce5` | 184.6 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-39-md13r1-b02a` | `0c5df761e7dd414188117c0f4ef4cd96` | 170.5 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-39-md13r1-b03b` | `d6cc6a040aec41e18ade41fe06c22a9f` | 156.6 | 7 | 5 | 0 | 0 |
| 4 | `turn-kd-39-md13r1-b04b` | `5095aa7285314c64838d4cf2483d11d6` | 145.6 | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-39-md13r1-b05a` | `f96a7660f7cd42b28c75e57d09dd9336` | 132.7 | 11 | 1 | 0 | 0 |
| 6 | `turn-kd-39-md13r1-b06a` | `95678a20fd494574a404e23c628d250c` | 153.9 | 9 | 3 | 0 | 0 |
| 7 | `turn-kd-39-md13r1-b07a` | `ed6b4f4db253495f8d8507431fbd62b6` | 192.7 | 10 | 2 | 0 | 0 |
| 8 | `turn-kd-39-md13r1-b08a` | `ad7dea0696e84340b1b78e1bc1f28cdc` | 149.3 | 8 | 4 | 0 | 0 |
| 9 | `turn-kd-39-md13r1-b09b` | `bd647509c88b4cbc88ce36266274a1f6` | 188.5 | 9 | 3 | 0 | 0 |
| 10 | `turn-kd-39-md13r1-b10a` | `bfcea3d36ae74413891c6543758a8e27` | 162.1 | 11 | 1 | 0 | 0 |
| 11 | `turn-kd-39-md13r1-b11a` | `b9e552004048404693b1a2eed6214097` | 152.5 | 9 | 3 | 0 | 0 |
| 12 | `turn-kd-39-md13r1-b12a` | `562bb704db58482594d5175ceef5e77c` | 127.0 | 9 | 3 | 0 | 0 |
| 13 | `turn-kd-39-md13r1-b13a` | `21ff7676d3fc4248901c692f82718e10` | 137.6 | 9 | 3 | 0 | 0 |
| 14 | `turn-kd-39-md13r1-b14a` | `76e7245394b4417b8d12f45fd12f9ab0` | 172.6 | 7 | 5 | 0 | 0 |
| 15 | `turn-kd-39-md13r1-b15a` | `400a638f7b874ec09b8b39b5304097f1` | 103.6 | 10 | 2 | 0 | 0 |
| 16 | `turn-kd-39-md13r1-b16a` | `96aace869b29499e8b6adf33dba7b180` | 186.3 | 6 | 6 | 0 | 0 |
| 17 | `turn-kd-39-md13r1-b17a` | `6a5443fe1985489fb1f0ab6256fefa2f` | 119.5 | 10 | 2 | 0 | 0 |
| 18 | `turn-kd-39-md13r1-b18a` | `6d35ad8a32994f729bb629699d8c80a3` | 153.8 | 9 | 3 | 0 | 0 |
| 19 | `turn-kd-39-md13r1-b19a` | `46b802979c79462e98d8755547a53e35` | 100.8 | 12 | 0 | 0 | 0 |
| 20 | `turn-kd-39-md13r1-b20a` | `bef12039cc0749a6aa86558988f1a782` | 108.6 | 10 | 2 | 0 | 0 |
| 21 | `turn-kd-39-md13r1-b21a` | `e5be924dc7e44b94a46521c1453345e8` | 112.2 | 10 | 2 | 0 | 0 |
| 22 | `turn-kd-39-md13r1-b22a` | `d2286cbb65934270b8327324a2543c10` | 128.7 | 11 | 1 | 0 | 0 |
| 23 | `turn-kd-39-md13r1-b23a` | `3699abc98767471988ceb491bee9d34e` | 122.0 | 10 | 2 | 0 | 0 |
| 24 | `turn-kd-39-md13r1-b24a` | `dd9746a0cc324832b374038a015ec38a` | 66.2 | 12 | 0 | 0 | 0 |
| 25 | `turn-kd-39-md13r1-b25a` | `9412cbdb124c41c3adf4fd2f5b58eb0c` | 44.6 | 3 | 0 | 0 | 0 |

### Rejected attempts

- `turn-kd-39-md13r1-b03a` (`df00959e666745bda9a5f63d789471b8`) returned `invalid_claim_evidence`. Additional citations named sources outside the claim-specific candidates for `MD13-C025`, `MD13-C028`, `MD13-C032`, `MD13-C035`.
- `turn-kd-39-md13r1-b04a` (`c99218b2cc3749ba89bb74ba7a2d3765`) returned `invalid_claim_evidence`. Additional citations named sources outside the claim-specific candidates for `MD13-C037`.
- `turn-kd-39-md13r1-b09a` (`c8b7838c3ec94a03808c14e99813ae6f`) returned `provider_exit`. The dispatcher returned `MODEL_HEADROOM_USAGE_UNKNOWN: claude-opus-5-5 has no fresh plan usage reading` before a source reply.

### Launch deferrals

A release canary held new launches on two attempts to admit `b09b`. No verifier started on either request. `b09b` launched after the hold expired.
A reserved `awk` variable in the load preflight falsely deferred four checks before batch 20. The runner corrected the variable and exercised the boundary below 16, at 16, and above 16 before resuming.

### Blind adjudication

Four provisional judgments changed on the batch 3 rerun. The earlier reply failed citation validation. Each blind packet contained one claim, its candidates and the full lesson context. The accepted Claude batches remain the inputs to `merge-batches` for this first-round packet.

| Claim | Rejected reply | Validated rerun | Blind decision | Task | Nonce |
| --- | --- | --- | --- | --- | --- |
| `MD13-C025` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-md13r1-adj-c025` | `961703b2ff3340289fef5c25620121c4` |
| `MD13-C028` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-md13r1-adj-c028` | `5e1bb073e35d47fba45ca716f34559c8` |
| `MD13-C032` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-md13r1-adj-c032` | `579cb2558e824304aba4074afe55bd82` |
| `MD13-C035` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-md13r1-adj-c035` | `ca34358ec1904995b04f1a7296f0b968` |

Gemini 4 Neon High's rationale for `MD13-C025` follows verbatim.

> Factual diagram line with no lesson-advice label. In context (lines 45-47, 52), it depicts a byte-identity/checksum step after a tested artifact that refuses changed bytes. Neither candidate establishes this: CNCF Continuous Integration says CI ends with a tested artifact for a CD system and turns commits into concrete failures or viable release candidates; CNCF Continuous Delivery describes automated deployment, pre-deployment testing, and rollback. Neither mentions naming bytes, checksums, digests, or refusing changed bytes.

Gemini 4 Neon High's rationale for `MD13-C028` follows verbatim.

> Factual claim (no advice label at line 52). The CNCF glossary establishes that CI ends with a tested artifact ready to be consumed by a CD system. However, neither candidate establishes that a checksum gate then sits between CI and CD to refuse changed bytes, or that CD consumes an artifact after passing such a gate. sha256sum(1) only documents printing and checking SHA256 checksums for files, not a CI/CD checksum gate or refusal mechanism.

Gemini 4 Neon High's rationale for `MD13-C032` follows verbatim.

> Line 65 has no advice label, so this is a factual claim. The CNCF continuous integration glossary supports only the first sentence, stating the CI process ends with a tested artifact ready to be consumed by a CD system. Neither captured CNCF glossary entry mentions rebuilt files, reusing an artifact's name, or deciding which identity a later environment can check. Because the candidate sources do not establish the second sentence, the claim is unsupported.

Gemini 4 Neon High's rationale for `MD13-C035` follows verbatim.

> The sole candidate source, sha256sum(1), only states that it computes FIPS-180-2 SHA256 checksums and in default mode prints checksum, space, input-mode character, and filename. It does not establish that modifying an input line changes the checksum, that equal checksums mean the stored bytes, that this matches a registry identity check, that unequal checksums block a copy forward, or that the exercise repeats those steps on artifact.txt (an internal claim without a page candidate).

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Checksum identity and gate scope | The cited CI/CD or checksum reference covers a narrower fact than the claim about a rebuilt file, digest equality, or the lesson's refusal gate. | `MD13-C025`, `MD13-C028`, `MD13-C032`, `MD13-C035`, `MD13-C092`, `MD13-C140`, `MD13-C153`, `MD13-C156`, `MD13-C160`, `MD13-C177`, `MD13-C234` | Split the digest or command semantics from the worked example. Cite the applicable digest reference and put the example's check on its exact inputs and comparison. |
| CI/CD stopping points and acceptance practices | The glossary distinguishes automatic deployment but does not establish a specific approval, rollback, or manual-copy scenario as phrased. | `MD13-C031`, `MD13-C078` | Make automation explicit when naming continuous deployment. Present approval and rollback placement as choices in the worked scenario or add an authoritative deployment reference. |
| Scanning, signing, and digest duties | Product references establish capabilities, and Cosign signatures can bind a digest. The claims infer a broader negative about what a scanner or signer can establish. | `MD13-C041`, `MD13-C066`, `MD13-C260`, `MD13-G003`, `MD13-G003.P4` | Limit the comparison to this exercise's local SHA-256 comparison, Trivy findings, and what Cosign verifies about signed content. |
| Underbound comparisons and transitions | A heading, question, or transition combines several product or pipeline facts, while its claim candidates cover only part of the comparison. | `MD13-C051`, `MD13-C067`, `MD13-C104` | Split the actual factual assertions and bind each product or concept to its pinned candidate. Leave purely structural labels out of the material claim inventory. |
| OpenGitOps pull criteria | Principle 3 specifies agents pulling desired state. The candidates do not make a cluster API call or the agent's location sufficient to classify a workflow. | `MD13-C087`, `MD13-C096`, `MD13-G006`, `MD13-G006.I1` | State who reads the source of truth in each example and distinguish that action from applying the resulting declaration to the cluster. |
| Canary Deployment scope | The Deployment reference documents one Deployment per version serving a subset of users or servers, while the claim adds an assertion about traffic percentages. | `MD13-C086` | Keep the documented subset example. Give traffic weighting its own routing reference if it remains in the lesson. |
| Portability and shell options | The listed candidates document GNU behavior or Bash environment behavior without establishing all option and portability claims in the same sentence. | `MD13-C091`, `MD13-C111` | Narrow portability to the named GNU userland and bind each command option to its own manual. Keep the same-shell requirement as a separate exercise instruction. |
| Exercise state and observed output | The candidates document commands without identifying the setup files, current pointer, exact output, or resulting state of this lesson's particular exercise. | `MD13-C101`, `MD13-C120`, `MD13-C123`, `MD13-C134`, `MD13-C135`, `MD13-C137`, `MD13-C152`, `MD13-C158`, `MD13-C174`, `MD13-C176`, `MD13-C178`, `MD13-C180`, `MD13-C182`, `MD13-C197`, `MD13-C200`, `MD13-C231`, `MD13-C263` | Separate instructions and predicted state from observations. Bind executed stdout and state claims to the matching statements from an eligible main-push lab artifact. |
| Exercise diagnosis and recovery | A proposed diagnosis or recovery assigns a single cause or omits prerequisite state that the exercise establishes elsewhere. | `MD13-C122`, `MD13-C179` | Name the checks that distinguish a missing variable, invalid directory, changed checksum, or changed store file. Identify the setup and earlier task to rerun for each case. |
| Missing shell and coreutils candidates | The clause depends on a command or shell construct whose documentation is absent from that claim's candidate set. | `MD13-C142`, `MD13-C146`, `MD13-C165`, `MD13-C187`, `MD13-C202`, `MD13-C208` | Bind the exact pinned command option or shell reference. Split multi-command assertions if each part needs different evidence. |
| Exercise cleanup boundary | The command manuals establish directory creation and removal, while the claim also asserts the shell branch or that cleanup is safe for paths outside the expected tree. | `MD13-C237`, `MD13-C239` | State the literal path checks and their scope. Bind the branch to Bash semantics and verify the intended cleanup and refusal paths on disposable lab inputs. |
| Transfer scenario visibility | The image digest and the local exercise file have different scope. The candidates do not establish another environment's directory access. | `MD13-C254` | State explicitly that the transfer scenario has no shared workspace, or drop the assertion about the other environment's access. |

## Verifier findings

Each rationale below is the verifier’s text, copied verbatim.

### MD13-C025, UNSUPPORTED

Checksum identity and gate scope. Page line 47.

> Diagram branch says changed bytes are refused after naming them. The CNCF CI page ends CI at a tested artifact; neither glossary candidate mentions checksums, naming bytes, or refusing changed bytes.

### MD13-C028, UNSUPPORTED

Checksum identity and gate scope. Page line 52.

> CI ending at a tested artifact consumed by CD is supported. The man page documents checking checksums but does not state that changed bytes alter the SHA-256 sum or that a gate refuses them, so the middle sentence is not established.

### MD13-C031, UNSUPPORTED

CI/CD stopping points and acceptance practices. Page line 59.

> CI end point and CD's automatic deployment are supported. But a hand copy to an unspecified server can itself be a direct deploy to production; the sources distinguish continuous deployment by automation, which the second clause omits, so that clause is unestablished.

### MD13-C032, UNSUPPORTED

Checksum identity and gate scope. Page line 65.

> First sentence matches the CI page. Neither CNCF glossary candidate says a rebuilt file can reuse an artifact's name or discusses artifact identity checks in later environments.

### MD13-C035, UNSUPPORTED

Checksum identity and gate scope. Page line 75.

> Man page supports the output line format (checksum, space, mode character, name). It does not state that a changed input changes the checksum or that equal checksums prove identical bytes; the gate behavior is lesson design, not established.

### MD13-C041, UNSUPPORTED

Scanning, signing, and digest duties. Page line 87.

> Trivy is a scanner and Cosign signs, so the questions differ. No candidate establishes that neither tool answers whether these are the stored bytes; Cosign advises signing by digest, tying signatures to specific bytes. The snapshot-placement sentence matches the durable-vendor rule, but the negative premise is unestablished.

### MD13-C051, UNSUPPORTED

Underbound comparisons and transitions. Page line 105.

> A structural table header. Its only candidate, the Cosign README, supports the 'signature' label for Cosign but says nothing about the 'check' (Trivy scanning) half, so the header's characterization is not established by this claim's candidates.

### MD13-C066, UNSUPPORTED

Scanning, signing, and digest duties. Page line 132.

> The digest, Trivy scanner/target and Cosign signing/verification/registry-storage clauses are supported. No candidate states that a scan does not sign or that a signature does not answer the digest check; Cosign says signed payloads include the image digest, so that separation needs explicit support.

### MD13-G003, UNSUPPORTED

Scanning, signing, and digest duties. Page line 134.

> The page labels this as lesson advice. P1-P3 are supported, but the implied premise that scanning and signing leave the digest check as a separate job is not established and blocks acceptance.

### MD13-G003.P4, UNSUPPORTED

Scanning, signing, and digest duties. Page line 134.

> Implied premise. Trivy and Cosign READMEs do not state this; Cosign says its signatures protect the digests of objects, which the advice does not reconcile.

### MD13-C067, UNSUPPORTED

Underbound comparisons and transitions. Page line 138.

> Deployment strategy governs Pod replacement and GitOps agents pull desired state, but neither candidate says a pipeline produces an artifact or frames Pod replacement as a decision separate from the pipeline.

### MD13-G006, UNSUPPORTED

OpenGitOps pull criteria. Page line 163.

> P1, P2 and I2 are supported, but the categorical premise I1 that an external job calling the cluster API is not principle 3 is not established by the captured principle text.

### MD13-G006.I1, UNSUPPORTED

OpenGitOps pull criteria. Page line 163.

> Principle 3 states only that agents pull declarations from the source. It does not define push, agent location, or exclude an external job that fetches declarations and calls the API.

### MD13-C078, UNSUPPORTED

CI/CD stopping points and acceptance practices. Page line 167.

> CI ending at a tested artifact, CI as prerequisite, delivery to acceptance and deployment to production are supported. The glossary's rollback is generic; nothing says the acceptance stop is a place to roll back before production or that tests may be the accepted production gate.

### MD13-C086, UNSUPPORTED

Canary Deployment scope. Page line 181.

> The doc supports one Deployment per release for a subset of users or servers. It says nothing about traffic percentages, so the candidate does not establish that the split is 'not a traffic percentage'.

### MD13-C087, UNSUPPORTED

OpenGitOps pull criteria. Page line 182.

> Principle 3 and the strategy definition support the first two sentences. The captured principle text does not address outside API calls or push versus pull, so no captured source supports 'an outside API call is not the pull'.

### MD13-C091, UNSUPPORTED

Portability and shell options. Page line 189.

> The man page supports text mode as the default and no difference between binary and text mode on GNU. It does not say the flag can change the checksum on a non-GNU userland. It also cannot show what flags the exercise passes.

### MD13-C092, UNSUPPORTED

Checksum identity and gate scope. Page line 193.

> The man page supports that sha256sum computes checksums of the named FILE. It does not say that changing a line gives a different checksum. No candidate covers the lesson gate refusing the changed file.

### MD13-C096, UNSUPPORTED

OpenGitOps pull criteria. Page line 201.

> Principle 3's wording and the strategy definition are supported, but neither candidate says that an outside job calling the cluster API does not pull; such a job may itself fetch from the source. That classification needs evidence not listed here.

### MD13-C101, UNSUPPORTED

Exercise state and observed output. Page line 217.

> Trivy, Cosign and sha256sum clauses are supported, but "the gate does not copy it" depends on this lesson's gate. The only internal candidate is the Module 1.1 file, which contains no such gate, so the whole claim is not established.

### MD13-C104, UNSUPPORTED

Underbound comparisons and transitions. Page line 229.

> The GitHub docs support the first shape only. The GitLab CI, Tekton, Argo Workflows and Jenkins descriptions the question presupposes have no candidate source, and this snapshot mentions none of them.

### MD13-C111, UNSUPPORTED

Portability and shell options. Page line 255.

> bash(1) supports that only exported variables pass to other processes, so unexported LAB_DIR and digest are not carried to a new shell. It does not establish that the lab's options are GNU long options; that needs the coreutils pages, not candidates.

### MD13-C120, UNSUPPORTED

Exercise state and observed output. Page line 267.

> bash(1) confirms false returns non-zero, but neither candidate describes this lesson's hint structure or what its Task 3/4 blocks print, skip, or restore; no candidate shows the shell stays open after those blocks.

### MD13-C122, UNSUPPORTED

Exercise diagnosis and recovery. Page line 273.

> mktemp(1) implies diagnostics on directory-creation failure, but no candidate supports the remedy. Rerunning setup does not set digest (page Task 1 assigns it), and no block enables bash -u to report unset variables.

### MD13-C123, UNSUPPORTED

Exercise state and observed output. Page line 275.

> mktemp and mkdir establish creating a new /tmp directory and subdirectories, but neither establishes the artifact.txt line or the lab state that nothing is promoted yet.

### MD13-C134, UNSUPPORTED

Exercise state and observed output. Page line 304.

> mktemp documents printing the created name and mkdir creating directories, but the cited candidates do not cover the bash printf that prints the path, that later blocks use it, or that promoted is empty. No observed run is present.

### MD13-C135, UNSUPPORTED

Exercise state and observed output. Page line 308.

> sha256sum documents printing a checksum, supporting 'record the checksum', but not storing the file in a directory named by it (mkdir/cp) or the lesson state that no promotion pointer exists; those need page or other unlisted evidence.

### MD13-C137, UNSUPPORTED

Exercise state and observed output. Page line 312.

> This is lesson state after setup. The sha256sum and mkdir pages say nothing about artifact.txt still holding the original line or store lacking a checksum subdirectory; mkdir only documents creating named directories.

### MD13-C140, UNSUPPORTED

Checksum identity and gate scope. Page line 319.

> sha256sum(1) shows sha256sum checksums each FILE it reads. The claim that the stored copy still matches also needs cp copying identical bytes and SHA-256 giving different sums for changed input; cp is not a candidate for this claim and the page lacks a determinism/collision statement.

### MD13-C142, UNSUPPORTED

Missing shell and coreutils candidates. Page line 326.

> The man page supports a checksum per FILE read. The second sentence, that the store keeps those bytes for a later copy after the working file changes, depends on cp behaviour; cp is not a candidate for this claim.

### MD13-C146, UNSUPPORTED

Missing shell and coreutils candidates. Page line 341.

> sha256sum(1) supports printing a checksum line for artifact.txt. Writing that line into checksum.txt depends on the shell's > output redirection, and no shell source is a candidate for this claim.

### MD13-C152, UNSUPPORTED

Exercise state and observed output. Page line 351.

> OCI grammar shows an OCI digest is algorithm:encoded, unlike the bare checksum, but no candidate documents cp, so 'the file under store is the original bytes' is unestablished; nothing establishes printed output or that promoted/current is absent.

### MD13-C153, UNSUPPORTED

Checksum identity and gate scope. Page line 355.

> The sha256sum page only describes computing checksums. It says nothing about promotion and never states that changed content yields a different checksum, the premise a gate needs to keep the changed file out.

### MD13-C156, UNSUPPORTED

Checksum identity and gate scope. Page line 362.

> The page supports that sha256sum reads named FILE operands, but nowhere states that changed content produces a different checksum; 'the first field is a different input' also miscasts a checksum as an input.

### MD13-C158, UNSUPPORTED

Exercise state and observed output. Page line 368.

> That Task 1 left the original bytes under store/$digest depends on cp copying the file; the only candidate, sha256sum, documents checksumming, not copying or storage.

### MD13-C160, UNSUPPORTED

Checksum identity and gate scope. Page line 373.

> cp supports that a promotion copies a file, but neither candidate states that a changed file's SHA256 checksum differs from the stored one, so the identity clause is unestablished.

### MD13-C165, UNSUPPORTED

Missing shell and coreutils candidates. Page line 389.

> The sha256sum page supports printing a checksum line for artifact.txt, but saving that line into changed.txt depends on shell > redirection, which the only listed candidate does not document.

### MD13-C174, UNSUPPORTED

Exercise state and observed output. Page line 402.

> Bash documents that the else list runs on non-zero status, but no candidate establishes that the v2 checksum differs from the stored one, nor prior directory state or an observed run printing promotion refused.

### MD13-C176, UNSUPPORTED

Exercise state and observed output. Page line 408.

> The prompt assumes a lab state: the working artifact.txt holds the changed line from Task 2, and copying it fails. The cp page only documents copying. No candidate covers the exercise state or the failure.

### MD13-C177, UNSUPPORTED

Checksum identity and gate scope. Page line 411.

> The label assumes that copying the changed line fails a check. The sha256sum page says it prints or checks checksums, but never says that changed content gives a different checksum. No internal candidate is listed for this label.

### MD13-C178, UNSUPPORTED

Exercise state and observed output. Page line 413.

> The sha256sum page does not say that a changed line gives a different checksum. The only candidate says nothing about the script's success branch or about promoted/current staying unwritten, which is the outcome of a run that was not observed.

### MD13-C179, UNSUPPORTED

Exercise diagnosis and recovery. Page line 417.

> bash documents string equality. That does not show that a mismatch proves the copy did not come from the store. No candidate shows that each content has its own checksum, and other causes, such as a changed digest or store file, are not ruled out.

### MD13-C180, UNSUPPORTED

Exercise state and observed output. Page line 419.

> These are statements about the lab state: what the stored file holds, what the working file holds, and that promoted/current is absent. The sha256sum page only describes the tool and cannot establish the state of a particular run.

### MD13-C182, UNSUPPORTED

Exercise state and observed output. Page line 426.

> Whether digest names the stored bytes depends on the Task 1 script and on the checksum being reproducible. Writing the pointer after the check is a choice in the script's design. The sha256sum page covers neither the lab variables nor the write order.

### MD13-C187, UNSUPPORTED

Missing shell and coreutils candidates. Page line 442.

> The sha256sum page establishes that it prints a checksum line for the file, but the command also relies on `>` shell redirection to write promoted.txt. Bash, the only documentation for redirection, is not a candidate for this claim.

### MD13-C197, UNSUPPORTED

Exercise state and observed output. Page line 456.

> The if/else semantics support that a mismatch skips the success line. The predicted output also depends on cp copying the stored bytes and on earlier lab state matching digest. cp is not a candidate, and the packet has no observation of an actual run.

### MD13-C200, UNSUPPORTED

Exercise state and observed output. Page line 464.

> The only candidate documents checksum computation. It does not establish that Task 3's cp left the original bytes in promoted/artifact.txt or that digest was written to promoted/current, and no observation of a Task 3 run is captured.

### MD13-C202, UNSUPPORTED

Missing shell and coreutils candidates. Page line 469.

> The man page supports that a checksum is a 256-bit digest, not the file bytes, and that checksums can be checked. It says nothing about copying stored bytes back restoring identity; cp is not a candidate for this claim.

### MD13-C208, UNSUPPORTED

Missing shell and coreutils candidates. Page line 486.

> The man page supports sha256sum FILE printing a checksum line, but the command also depends on > redirection into broken.txt; shell redirection is not documented by the only candidate for this claim.

### MD13-C231, UNSUPPORTED

Exercise state and observed output. Page line 513.

> The page claims what an actual run printed and left behind, which needs an observation; the packet has none. The man page shows only that sha256sum computes digests. It does not say that the changed line's checksum differs from the stored digest, which the counterfactual needs.

### MD13-C234, UNSUPPORTED

Checksum identity and gate scope. Page line 522.

> The man page establishes only that sha256sum computes and checks SHA256 digests. It does not state that different bytes give a different checksum, so 'no longer digest' is unestablished (Task 4 itself tests for an unchanged checksum). The store-under-new-checksum gate is lesson policy, not documented tool behavior.

### MD13-C237, UNSUPPORTED

Exercise cleanup boundary. Page line 532.

> Candidates are mktemp and rm only. rm documents recursive removal but nothing about the current directory, and no candidate documents cd changing to / or why standing in the target matters. The /tmp/* branch fact needs page or bash evidence not listed.

### MD13-C239, UNSUPPORTED

Exercise cleanup boundary. Page line 537.

> mktemp supports a temporary directory created u+rwx (private). But 'Any other path is left alone' depends on the case block's branch semantics, and 'safe' is an unlisted judgment; the only candidate, mktemp, covers neither.

### MD13-C254, UNSUPPORTED

Transfer scenario visibility. Page line 570.

> Kubernetes supports the moved-tag versus fixed-digest contrast, and sha256sum computes checksums, but no candidate establishes that a second environment verifying an image digest cannot see this local directory.

### MD13-C260, UNSUPPORTED

Scanning, signing, and digest duties. Page line 585.

> Trivy targets/findings and Cosign signing are documented, but no candidate establishes the lesson's negative reasoning that neither tool proves a stored local checksum; Cosign even notes signed payloads include an image digest, and neither README addresses sha256sum files.

### MD13-C263, UNSUPPORTED

Exercise state and observed output. Page line 588.

> This asserts an observed lab end state. The man pages document sha256sum, cp and rm semantics only; the packet has no hosted observation candidate proving any run left these files, checksum match, promoted/current content or removed workspace.

## Receipt replay and disposition

`merge-batches` wrote combined verdicts with SHA-256 `7cfa05bb006a7f1e17ac42bfd93bcea98be090430528bac8567b23cc3bc64a6d` from the 25 validated attempts.

`receipt` exited 1 with the unchanged builder, the verified attempts and retained original captures. The first refusal was `claim_verdict` with detail `claim MD13-C025 is not SUPPORTED (UNSUPPORTED)`. The Prerequisites lead owns the next repair brief.
