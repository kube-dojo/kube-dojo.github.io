# Cloud Native 101 Module 1.2 source round

The builder refused a source acceptance receipt with `material_omissions`. The verifier judged all 99 seeded claims. The set contains 64 supported, 35 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 1 material omission. [Combined verdicts](2026-12-06-cloud-native-101-module-1.2-round1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4270 merged at `8357000f585f723f01adde07bcce12a1d926182a`. The lesson has blob `aa491b3e16b9967f353e5612cf9872aa1fc3871c` and SHA-256 `188161998c754fa71c2e637dc939b84bc297ef5d631431a6abbaffed1a82ae30`, unchanged since that merge. [Repair PR #4270](https://github.com/kube-dojo/kube-dojo.github.io/pull/4270) · [Repair record](2026-12-06-cloud-native-101-module-1.2-source-repair.md) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.2-docker-fundamentals.md)
- The seed has SHA-256 `faa878c0eca6d5c58e511de9daf0f157fb425b3584f8bbf16ee1f8ba9ad58b2c` and no parent. PR #4284 refreshed its Module 1.1 candidate objects. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.2-docker-fundamentals.json) · [Seed refresh PR #4284](https://github.com/kube-dojo/kube-dojo.github.io/pull/4284)
- Main's builder rebuilt the packet byte for byte as the refresh's packet, SHA-256 `78fef61194ed6772a001617ac6aa397d9dbc3152467c9e0dadd94be6b003de47`. It holds 99 claims and 68 sources. Batch 1 checked the whole page for omissions. All 63 raw external snapshots re-derived from the retained captures, including the redactions on three snapshots.
- The final independent editorial review approved the same page bytes with nits at 34/40 for the lesson and 21/25 for the lab. Its reply SHA-256 is `3551800848c1691ec7fca7db40fb3757be61811cd87af7301e084ab6ebd692e3`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4270)
- The hosted Linux Docker exercise passed all 13 blocks and 62 of 62 statements on the same page SHA-256. The proof SHA-256 is `281db86b39f94942bd2ce0da66ad21a3ac5d6634d9b933efcc4a4bb1dc1e9af1`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47647111733/job/146076079571)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47690702288)
- [Deployed smoke](2026-12-06-cloud-native-101-module-1.2-round1-source-deployed-smoke.json)

## Independent source verification

All nine batches used attested Gemini 4 Neon High through AGY, read-only, at packet commit `54524fbcd9f303bb613cbe84c613d5265aecd714`. The verifier family is independent of the page author. Up to two batches ran at a time. This is the page's first source round, so there are no carried judgments and no verdict flips. The 35 negatives fall into seven classes, named in each heading below. The two largest are seed gaps, not prose errors: ten claims about expected or observed lab output cite only the lab-proof specification, and eight claims about `docker inspect` fields, its alias or exited containers lack a retained reference page.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | AGY | `6c25887fe1e04bb996700bdc59a2ae34` | 7 | 5 | 0 | 0 | 1 |
| 2 | AGY | `00036f5d1886441e8189c673fe5ea575` | 11 | 1 | 0 | 0 | 0 |
| 3 | AGY | `4d9bff5e16824e8393c9149a85c64454` | 10 | 2 | 0 | 0 | 0 |
| 4 | AGY | `cafb54a3f38949ed8c4b17bd8fc2fd60` | 7 | 5 | 0 | 0 | 0 |
| 5 | AGY | `da1948a53393485ea530562374bff7fd` | 8 | 4 | 0 | 0 | 0 |
| 6 | AGY | `e4b7fcecda904654817817a9a71a4fcb` | 6 | 6 | 0 | 0 | 0 |
| 7 | AGY | `457cfce178004c1ba04448399ad65dee` | 6 | 6 | 0 | 0 | 0 |
| 8 | AGY | `efea476222a24c1cb51e7ea0ed6f4480` | 6 | 6 | 0 | 0 | 0 |
| 9 | AGY | `32cc3ae354c84cb5b6a4f0e9eb847093` | 3 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `7f743b08f582f30874c57916742850a5a0065dada8c808a85ab477e67bd234e3`.

## Findings for repair

### CN12-001 · Page metadata cited only to the page or index

Lesson lines 2–6. Verdict `UNSUPPORTED`.

> Sole candidate is the lesson page itself (same digest as page_digest). Self-citation cannot verify revision_pending: false, sidebar.order: 3, slug routing, or title; no config, schema, or sibling source is retained.

### CN12-002 · Page metadata cited only to the page or index

Lesson line 8. Verdict `UNSUPPORTED`.

> Sole candidate is the lesson page itself (same digest as page_digest). Self-citation is circular; no complexity rubric, taxonomy, or independent curriculum source is retained for [MEDIUM].

### CN12-003 · Page metadata cited only to the page or index

Lesson line 10. Verdict `UNSUPPORTED`.

> index.md lists 90–120 min for Module 1.2 but explicitly states its table values come from the module headers rather than independent verification, and it omits the qualifier (long-form read + hands-on exercise).

### CN12-005 · Stated fact without a retained upstream source

Lesson line 14. Verdict `UNSUPPORTED`.

> Docker Engine Install and Docker Desktop snapshots do not document Bash, curl, local Docker Engine permissions, or the Compose plugin. The lab proof JSON is an unexecuted test specification, not upstream spec or observed output, and omits curl, Linux containers, and engine permissions.

### CN12-008 · Stated fact without a retained upstream source

Lesson line 37. Verdict `UNSUPPORTED`.

> The Docker Hub tag API snapshot verifies tag 3.12.16-slim is an OCI image index with digest sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016 (matching the exercise), and docker image pull docs verify digest pinning. However, no retained upstream image spec or observed execution output verifies that the image supplies the Python interpreter; Hub API JSON holds only manifest metadata, and the lab proof JSON is an unexecuted expected-output spec.

### CN12-016 · Lesson guidance or qualifier not stated by its sources

Lesson line 52. Verdict `UNSUPPORTED`.

> Dockerfile reference confirms EXPOSE documents intended ports without publishing them, but neither retained candidate supports the qualifier that publishing is required when the host needs access; port-publishing explicitly states all ports of containers on bridge networks are already accessible from the Docker host and -p makes ports available outside the host or to other bridge networks.

### CN12-026 · Lesson guidance or qualifier not stated by its sources

Lesson line 84. Verdict `UNSUPPORTED`.

> Unsupported by the retained candidate sources. path_resolution(7) explains Linux owner/group/other permission checks and that root bypasses permission restrictions, access(2) documents permission-check syscalls, and the Dockerfile reference documents USER and COPY --chown/--chmod syntax, but none of the three candidates states that giving an app a root user to fix a directory error is a mistake or prescribes fixing directory ownership and permissions for the app's user instead.

### CN12-033 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 107. Verdict `UNSUPPORTED`.

> Unsupported by its sole retained candidate snapshot (docker container inspect). That page only states "Display detailed information on one or more containers" and lists -f/--format for JSON or Go templates; it does not list docker inspect as an alias, does not specify that state and configuration are reported, and does not advise inspecting only the field you need.

### CN12-037 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 112. Verdict `UNSUPPORTED`.

> container/ls confirms exited containers appear in `docker ps -a`, and container/exec confirms `docker exec` requires a running container. However, neither container/inspect (which only states 'Display detailed information on one or more containers') nor container/logs ('Fetch the logs of a container') states that inspecting or reading logs works on an exited container, nor does container/inspect document container state.

### CN12-039 · Stated fact without a retained upstream source

Lesson line 118. Verdict `UNSUPPORTED`.

> Retained CLI and Compose docs support single-container CLI interaction, declaring service images, commands, and networks in Compose YAML, and service-name discovery on the default Compose network. However, none of the five candidate snapshots states that from inside a client container `localhost` points back to the client itself.

### CN12-040 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 122. Verdict `UNSUPPORTED`.

> The sole candidate snapshot (docker container inspect) only states 'Display detailed information on one or more containers' plus --format and --size options; it does not state that inspecting reports a container's state or startup settings.

### CN12-047 · Stated fact without a retained upstream source

Lesson line 144. Verdict `UNSUPPORTED`.

> Storage drivers and volumes snapshots confirm deleting a container removes its writable layer and a volume persists data beyond removal, but neither snapshot states that the same container keeps its writable layer across stop and restart.

### CN12-048 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 151. Verdict `UNSUPPORTED`.

> In Quiz Q3 context the container has exited. While container/exec confirms `docker exec` requires a running container, neither container/logs nor container/inspect states that it works on an exited container, and container/inspect only states 'Display detailed information on one or more containers' without documenting the `docker inspect` alias or that it reports recorded state or configuration.

### CN12-049 · Lesson guidance or qualifier not stated by its sources

Lesson line 158. Verdict `UNSUPPORTED`.

> path_resolution(7) explains non-root permission checks vs root bypass and access(2) notes a writable directory implies files can be created, but neither man page supports adjusting directory access so the app keeps running under the assigned non-root user.

### CN12-050 · Lesson guidance or qualifier not stated by its sources

Lesson line 165. Verdict `UNSUPPORTED`.

> Docker best practices advises a minimal base matching requirements and CI testing, and docker image ls documents cumulative SIZE, but neither source states this workflow (building both candidates with the same app, testing dependencies in the target environment, comparing passing sizes, and keeping the compatible base if the smaller fails).

### CN12-054 · Lesson guidance or qualifier not stated by its sources

Lesson line 194. Verdict `UNSUPPORTED`.

> No candidate source for CN12-054 states the general rule that Unix socket addresses start with unix:// (contexts/ shows only one default example; cli/docker/ is absent). Nor does any upstream source or observed output support asking the lab owner when port 18082 or project dojo-cn12 is in use or keeping credentials out; the lab proof JSON is only a proof spec.

### CN12-057 · Lab output cited only to the lab-proof specification

Lesson lines 219–220. Verdict `UNSUPPORTED`.

> The sole candidate source (scripts/labs/proofs/cn101-1.2-docker-fundamentals.json) is a lab proof spec of expected outputs and verify commands, not an upstream Python spec or observed output, and does not contain or verify render() or str.encode().

### CN12-062 · Lesson guidance or qualifier not stated by its sources

Lesson line 260. Verdict `UNSUPPORTED`.

> container/create supports creating a named container before starting and printing its ID to STDOUT, and container/ls supports ID filtering. However, no retained source documents duplicate-name conflict behavior when a name is already in use, and POSIX V3_chap02.html does not specify the printf utility (mentioning it only in unrelated examples) or shell-exit variable loss; the git-object is a proof spec, not observed or upstream evidence.

### CN12-064 · Lab output cited only to the lab-proof specification

Lesson line 273. Verdict `UNSUPPORTED`.

> Asserts specific runtime outputs (127.0.0.1:18082, 'Hello, Docker!', 'python app.py', UID 10001). The git-object is a kubedojo-lab-proof/1 expected-output spec, not observed execution output. Among upstream specs, container/exec does not state exec defaults to Dockerfile USER when -u is omitted, container/top omits output format, and no candidate proves app.py listens on 8000 or returns 'Hello, Docker!'.

### CN12-066 · Lesson guidance or qualifier not stated by its sources

Lesson line 284. Verdict `UNSUPPORTED`.

> build/cache/optimize supports reusing unchanged earlier COPY layers, but no retained upstream source (image/ls, build/cache/optimize, dockerfile) documents building under a second tag or states that doing so preserves the original tagged image; image/ls only lists images by REPOSITORY[:TAG], and the git-object is a proof spec, not upstream or observed evidence.

### CN12-068 · Shell utilities outside the retained POSIX shell chapter

Lesson lines 292–300. Verdict `UNSUPPORTED`.

> Docker CLI commands, sed substitution, and POSIX redirection/expansions are backed by retained upstream specs, but no retained upstream source documents grep -F (fixed-string search run inside the container), test -z (empty-string guard), mv, or cat; POSIX V3_chap02.html covers shell syntax rather than those utilities, and the git-object is only a proof spec.

### CN12-069 · Lab output cited only to the lab-proof specification

Lesson line 303. Verdict `UNSUPPORTED`.

> build/cache/optimize supports reusing an unchanged earlier COPY layer, but no retained upstream source documents the literal 'CACHED' token in plain BuildKit logs (seen only in the proof spec's awk check), proves observed file-check output prints the edited line, or states that editing locally and rebuilding under a second tag leaves the original image intact; the git-object is a proof spec, not observed output.

### CN12-072 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 328. Verdict `UNSUPPORTED`.

> container/inspect documents -f/--format Go templates and container/create and container/run document -e for environment variables, but no retained candidate documents the .State.Status template field (container/inspect lists no .State fields and container/run only shows .State.StartedAt), nor does container/inspect list docker inspect as an alias.

### CN12-073 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson lines 336–340. Verdict `UNSUPPORTED`.

> While retained Docker CLI docs verify --context, create, start, wait, logs, and container inspect --format, no retained upstream snapshot documents the .State.Status container JSON field (or top-level docker inspect --format). docker/container/inspect only refers out to an uncaptured formatting page, and git-object://809d7ff858a14b60c44c42b14a1a422693bcdd6f is a lab proof spec rather than an upstream specification or observed log.

### CN12-074 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson line 343. Verdict `UNSUPPORTED`.

> Python sys.rst (sys.exit raising SystemExit with a string prints to stderr and exits 1), docker wait, docker logs, and docker run -e support the exit code, log message, and env change, but no retained upstream snapshot documents that docker inspect --format '{{.State.Status}}' outputs the state string 'exited'. The git-object:// file is a proof script's expected output specification, not an upstream spec or observed execution output.

### CN12-075 · Docker inspect fields, alias or exited-container access not in retained sources

Lesson lines 346–355. Verdict `UNSUPPORTED`.

> Retained docs verify docker --context, rm, create (-p, -e), start, top, exec, curl flags, and POSIX ${...?...} / $(...), but no retained upstream snapshot documents the .Config.Env container inspect field or Go template {{range ...}}{{println .}}{{end}} syntax (container/inspect only links to an uncaptured formatting page), nor is grep documented in the retained candidates. The git-object:// snapshot is a lab proof spec, not an upstream spec.

### CN12-076 · Lab output cited only to the lab-proof specification

Lesson line 358. Verdict `UNSUPPORTED`.

> No retained upstream snapshot for this claim documents .Config.Env outputting KEY=VALUE lines (or grep filtering it to only DOJO_GREETING), HTTP server/curl output 'Hello again!', or Compose port 18082 conflict behavior (compose-file/services defers ports to an uncaptured Workload specification). The git-object:// snapshot only lists proof-script expect_output and preconditions, not observed execution output.

### CN12-082 · Compose file attributes delegated to uncaptured specification pages

Lesson line 398. Verdict `UNSUPPORTED`.

> No retained candidate source for this claim documents that a Compose service's command attribute overrides the image's default command (or the compose.yaml filename). compose-file/services delegates image, command, and environment to an uncaptured Container specification page, while docker compose run only documents CLI command overrides of a service configuration. The git-object:// snapshot is a proof spec, not an upstream spec.

### CN12-083 · Compose file attributes delegated to uncaptured specification pages

Lesson lines 402–424. Verdict `UNSUPPORTED`.

> While compose/how-tos/networking verifies service-name discovery ('web' on container port 8000) and http.client.rst verifies HTTPConnection/request/getresponse/status/read, compose-file/services delegates image, command, environment, and ports to uncaptured Container and Workload specification pages. Neither pull_policy: never, service-level command list syntax, nor Compose ports host-IP binding ("127.0.0.1:18082:8000") is documented in any retained candidate source.

### CN12-085 · Lab output cited only to the lab-proof specification

Lesson line 434. Verdict `UNSUPPORTED`.

> While Compose networking and port-publishing docs support the general distinction between loopback host ports and service-name container ports, no retained source provides observed execution output proving the expected strings 'Host saw: Hello from Compose!' and 'Probe saw: Hello from Compose!'; the git-object candidate is only a kubedojo-lab-proof/1 specification listing expect_output rather than a run receipt. Additionally, none of this claim's candidate sources documents the --context or -f flags for compose down or proves the directory/context teardown requirement.

### CN12-087 · Lab output cited only to the lab-proof specification

Lesson line 447. Verdict `UNSUPPORTED`.

> The sole retained candidate source is scripts/labs/proofs/cn101-1.2-docker-fundamentals.json, a kubedojo-lab-proof/1 proof-script specification defining expect_output and verify checks rather than observed execution output or an upstream specification. It does not prove that the user check returned 10001 or that the greeting.py copy step stayed cached after an app edit, nor does it verify build-context behavior.

### CN12-088 · Lab output cited only to the lab-proof specification

Lesson line 448. Verdict `UNSUPPORTED`.

> The sole retained candidate source is a kubedojo-lab-proof/1 proof-script specification listing expect_output strings (Hello, Docker!, Hello again!, Hello from Compose!) rather than observed execution output or an upstream specification, so it does not prove that the same image returned different greetings when the startup setting changed.

### CN12-089 · Lab output cited only to the lab-proof specification

Lesson line 450. Verdict `UNSUPPORTED`.

> The sole retained candidate source is a kubedojo-lab-proof/1 proof-script specification declaring an expected 'retained' output and a volume-inspect command rather than observed execution output or an upstream Docker volumes specification, so it does not prove that the volume marker survived removal of the first container.

### CN12-090 · Lab output cited only to the lab-proof specification

Lesson line 451. Verdict `UNSUPPORTED`.

> The sole retained candidate source is a kubedojo-lab-proof/1 proof-script specification listing expected Compose outputs rather than observed execution output, and no upstream Compose networking or port-publishing specification is retained for this claim to support the two-address behavior.

### CN12-091 · Lab output cited only to the lab-proof specification

Lesson line 452. Verdict `UNSUPPORTED`.

> The sole retained candidate source is a kubedojo-lab-proof/1 proof-script specification listing verify commands for container, volume, Compose project, and image removal rather than observed execution output or upstream CLI specifications, so it does not prove that the cleanup commands removed those resources.

### Omission 1 · Dated snapshot claim not seeded

> Line 32: "**Setup snapshot, as of 2026-12.**" asserts the currency date for the upstream Docker Engine and Python base image setup table without being covered by CN12-007, CN12-008, or any census claim.

Module 1.2 needs a seed and page repair for all 35 unsupported claims and the dated-snapshot omission before a reduced fix round can give it source acceptance under #2278.
