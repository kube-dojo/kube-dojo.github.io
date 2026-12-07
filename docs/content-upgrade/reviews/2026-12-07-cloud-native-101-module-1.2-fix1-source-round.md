# Docker Fundamentals source verification fix round 1

The source receipt builder refused acceptance with `claim_verdict`. Eight Gemini 4 Neon High batches through AGY judged all 94 claims. They found 90 supported, four unsupported, zero contradicted and zero unreadable claims. Batch 1 checked the whole page and reported zero omissions. The fix round carries zero prior judgments and has zero verdict flips.

## Bound evidence

- [Repair #4323](https://github.com/kube-dojo/kube-dojo.github.io/pull/4323) merged at `4f6dff47b4324abe7c83f71d7f8ba227e96c7709`. The English lesson blob is `775abc008801c9e6281c4acb2d5d0fc0396731a6` and its SHA-256 is `3642eb6a156a58184c1e18423c0a3344fd9dc05c2cc474a22cba7266e959aac0`.
- The [canonical seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.2-docker-fundamentals.json) has SHA-256 `aa0f2827b45d4304d38955167d88449f0f6c376b35dde25d1ca628569ff67d5f`. The [prior verdict set](2026-12-06-cloud-native-101-module-1.2-round1-source-verdicts.json) has SHA-256 `7f743b08f582f30874c57916742850a5a0065dada8c808a85ab477e67bd234e3`. The transition to `author-guidance-v1` reopened all 94 claims and the inventory retired five claims.
- Main's builder reproduced packet SHA-256 `00a524ddb7b06ac6e5110867996bd8721e2fb30db6c9e5dd6be6aec0bb365a83` from the merged inputs. The local pin `3549bdfa3f648c054f112529d43778874cd81eae` bound every batch. Each sealed reply passed the model, pin, digest and literal-quote checks. All 88 retained web captures replayed against the packet, including three re-derived redactions. The [combined verdicts](2026-12-07-cloud-native-101-module-1.2-fix1-source-verdicts.json) have SHA-256 `eb46be1fa014f4bd94b1dd76a60dea1fcc6b7eff98c3d9c100bf750a158d97cb`.
- The [repair's independent editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4323) scored the exact lesson 34/40 and the lab 21/25. The archived guidance editorial record approves eight advice claims at the same digest and has SHA-256 `70da960cae1f4e4f17b902613b84a8f9e6ef9b8b81245454f1cd3d76375a59f5`. The receipt invocation supplied that record. CN12-049 still has an unsupported factual premise.
- The [hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47744426037/job/146382857086) passed 13 blocks and 62 statements at repair head `7ba9aa8ce66d331f12385b83831b075cd255c396`. The [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47746243156) deployed the repair merge. The [live smoke](2026-12-07-cloud-native-101-module-1.2-fix1-source-deployed-smoke.json) returned HTTP 200 and matched all five strings. Its SHA-256 is `05dc373bc965383cb9809cf22c511ae73fedbb3101f0b04f7c1773f2758ce741`.

## Negative verdicts

| Class | Meaning | Claims |
| --- | --- | --- |
| Unlabelled lesson advice | The retained candidates describe the tools or options but do not support the stated recommendation. The page has no advice label on that passage. | CN12-024, CN12-037, CN12-039 |
| Container loopback | The retained candidates do not directly establish how the exercise's client container resolves and reaches its own `localhost`. | CN12-039 |
| Directory permissions | The labelled advice depends on a file-creation permission rule that the retained manual pages do not establish. | CN12-049/P2 |

### CN12-024, line 82

> Line 82 appears in the Common Mistakes table without an advice label, so it must be verified as a factual claim rather than author_guidance. While build/concepts/context/ establishes using .dockerignore to exclude unwanted files from the build context and reference/dockerfile/ documents COPY syntax for individual files or directories, neither candidate source establishes the material normative claim that copying the whole project when the image needs one file is a mistake or recommends copying that file by name instead (cache-optimization and best-practices docs are not among this claim's candidate sources).

### CN12-037, line 112

> The opening sentence ("Read state and logs before changing the container.") is an unlabelled operational recommendation (line 112 carries no advice label, so author_guidance does not apply), and none of the seven supplied candidate sources establishes that troubleshooting sequence. The remaining factual statements—that exited containers appear in docker ps -a, can be inspected and have their logs read (with a readable logging driver), and that docker exec requires a running container—are supported by the CLI docs, daemon/inspect.go, and docker_cli_logs_test.go, but the unsupported unlabelled prescription blocks support for the whole claim.

### CN12-039, line 118

> Two material parts are not established by the supplied candidates: (1) "Use the Docker CLI when you're investigating one container." is unlabelled tool-selection advice (line 118 has no advice label) not stated in the candidates, which describe docker run and note that docker compose is also invoked via the Docker CLI for multi-container debugging; and (2) "From inside the client container, `localhost` points back to the client itself." is not explicitly stated—the engine/network doc notes separately that --dns=127.0.0.1 refers to the container's own loopback address and that /etc/hosts defines localhost, without stating what localhost resolves to or that it points back to the client container. The Compose YAML and default-network service-name lookup parts are supported.

### CN12-049, line 158

> Line 158 labels this answer '**Lesson advice.**'. P1 and implied premise I1 are supported by path_resolution(7), but P2 is UNSUPPORTED: path_resolution(7) defers file-creation rules to syscall man pages (e.g. open(2), uncaptured), and access(2) NOTES only says a writable directory 'probably means that files can be created in the directory'.

#### CN12-049/P2

> Neither captured snapshot establishes that file creation requires directory write permission: path_resolution(7) defers creation rules to specific syscall pages (open(2)), and access(2) NOTES only tentatively notes a writable directory 'probably means that files can be created in the directory'.
