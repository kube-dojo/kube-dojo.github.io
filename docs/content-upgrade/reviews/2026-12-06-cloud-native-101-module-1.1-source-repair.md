# Cloud Native 101 Module 1.1 source repair (#2278)

## Baseline and scope

Main `c0d953983740324036cff1f46dcf875df866ca49` supplied the 630-line page, blob `bf42244a541813858ca33640349266864761f5f9` and SHA-256 `42e92c80bf8d0ab1b04662ccc201420054525a848ec95ab2ddb4268a2f215ca7`. The pre-commit main probe at `4355366fd57a7eff733a330588275bce4a2fe6a5` returned the same page blob. The November record supplies diagnostic leads. This repair prepares the English page for a first fresh source round. [Standing #2278 repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The audience is new to containers. The executable route uses a prepared disposable Linux machine, Bash and an assigned Docker context. The lesson keeps the five outcomes: investigate drift, choose a package by the workload’s kernel requirement, diagnose isolation and resource symptoms, evaluate image references, and plan storage for replacement.

## Baseline editorial call

`kd30-cn11-editorial-base` (`7d81d8dfbb2e43c28ddcdadc989f7082`) ran on the baseline tree pinned at `0deead6f5ccddfadf916bbd5cefc91d800fffc97`. Claude Opus 5.5 ran read-only at high effort in native Claude Code on account a, Anthropic family and independent of the OpenAI author. The reviewer checked the baseline digest, read the full lesson and both rubrics, and checked overlap with neighboring lessons. It returned `NEEDS_CHANGES` at 11:03:05 UTC on 2026-12-06. Scores were D1–D8 `4, 4, 4, 4, 4, 3, 3, 4` (30/40) and L1–L5 `3, 3, 3, 3, 4` (16/25). The archive retains the verbatim reply with SHA-256 `9f2df87aaecc61dc9064ee4ffab574c4257936d278d0ae166d90e3fc0c695326` and the dispatch provenance.

| Finding | Disposition and learning effect |
| --- | --- |
| ED-01, ED-17. Repeated decision guides, mismatched Patterns heading and advice aimed at a teacher. | Keep one kernel-requirement comparison and a Windows-kernel quiz. Remove repeated selection guides, specialized host integrations, generalized security/density advice and teacher-directed phrasing. Specific security, cost and host-integration decisions are outside the five outcomes. |
| ED-02, ED-03. Repeated analogies and an unconditional portability claim. | Remove shipping history, duplicated text blocks and the image analogies. The image definition, compatible kernel and CPU requirement, and writable-layer diagram retain the useful distinctions. |
| ED-04, ED-05. Repeated tag and replacement advice and a reboot example with the wrong trigger. | Retire the reboot story and repeated rows. The rollback question specifies a fresh pull and the lab observes explicit removal and replacement. |
| ED-06, ED-11. Repeated cards and visible answers. | Remove all four cards. Their distinct mechanisms remain in the environment example, namespace lesson, persistence task and two Docker process views. Body feedback is hidden behind descriptive summaries. The VM quiz transfers the kernel decision to Windows. |
| ED-07, ED-09. Undefined user-space jargon and missing configuration practice. | Teach the kernel, image filesystem, program and library directly. Show how a container can use settings supplied at creation and ask the learner to diagnose a wrong database address. |
| ED-08. Little reference practice and no digest syntax in the teaching. | Parse a registry, repository and tag, compare two tags before revealing the answer, show digest syntax in the explanation, and pull a full pinned reference in the exercise. |
| ED-10, ED-16. Untaught Kubernetes scheduling vocabulary, registry survey, repeated Dockerfile guidance and implied user namespace defaults. | Teach the process, network and mount namespaces and CPU and memory cgroup behavior. Keep the OCI roles and storage-layer mechanism. Remove Kubernetes scheduling, user-namespace defaults, tool rosters, the gcr.io migration and Dockerfile build-order detail. The next module still covers Docker builds. |
| ED-12, ED-13, ED-14. Lab gives away results, scans the current shell’s host processes, and leaves cleanup implicit. | Ask for predictions before the process and note checks. Read the PID from the engine’s Linux side and from inside the container. Explain the context, prove both removals by ID, and stop for the supervisor if a step fails or ownership evidence is lost. Give the learner a cleanup prediction and a storage-design transfer with three hints. |
| ED-15, ED-18. Unpinned images and transition-only wording. | Pin the single exercise image to its captured digest in one dated block. Remove the second pull example and transition-only sentences. Keep the next-module navigation. |

Baseline optional nits N1–N9 are removed or covered by these edits. One supervised Linux route replaces the Desktop and remote process-search paths. The container/VM contrast remains taught independently of the exercise. The estimate changes from 80–110 to 35–50 minutes with practice. The page has a shorter reading assignment, one Docker environment and nine bounded command blocks. The Cloud Native 101 hub row 1.1 Time and the aggregate sentence (hub claims CN014 and CN026) remain out of sync. The stream driver, `turn-kd-30`, owns the hub update and source round after the module repairs land.

## Pre-review editorial call

`kd30-cn11-editorial-final` (`fe0069780d454b909148a0ed61114045`) returned `NEEDS_CHANGES` at `4e69a2912093a5809c2fa313fb61769cd08b95e2`. Claude Opus 5.5 ran read-only at high effort in native Claude Code on account a, Anthropic family. It confirmed the disposition of all 18 baseline findings and scored the module `5, 4, 4, 4, 4, 4, 4, 4` (33/40) and the lab `4, 4, 4, 4, 5` (21/25). Its verbatim reply SHA-256 is `59e6b64e50774459160b9a592eb2df686942e2335e4a2c896424a147e839dadf`.

| Finding | Disposition |
| --- | --- |
| CN11-FR-01. The page uses port publishing without an explanation. | The namespace section now explains that Docker forwards a published host port to the port inside the container. |
| CN11-FR-02. Two prompts give the diagnosis away. | The port prompt presents the symptom and a teammate’s hypothesis. Quiz 3 gives the workload symptoms and both limits, then asks what to check first. |

The six optional nits remain in the archived reply. These fixes preserve all exercise commands and rebind the proof and claim ledger to the changed page.

## Baseline lab decisions

The baseline `lab_proof.py inventory` found nine exercise blocks. It used a scratch HOME and executed none of the commands. The separate `docker pull nginx` demonstration on baseline line 255 was outside the exercise and is removed. Other removed text and diagram fences were illustrative.

| Block and baseline line | Decision and expected observation in the repair |
| --- | --- |
| 1, 460 | Replace the fixed name and unpinned `run` with an explicit context check, cold digest pull, then create and start. Observe the Server section and a container ID. |
| 2, 467 | Replace the name/ID listing mismatch with verification of the created container’s running state and requested image. |
| 3, 479 | Keep in-container `ps`, scoped to the ID. Expect the `sleep` process at PID 1. |
| 4, 491 | Replace host-wide `ps` and grep with Docker top. Expect a different PID for the same process, corroborated by the engine’s container inspection. |
| 5, 503 | Replace the misleading secret filename with a disposable lesson note. |
| 6, 509 | Read the note and expect the exact text `lab note` before removing the container. |
| 7, 515 | Stop and remove the first ID, then create and start a new container from the same image. Expect a different ID. |
| 8, 523 | Replace the deliberately failing `cat` with a successful absence check in the running replacement. The confirmation prints only when that check succeeds. |
| 9, 535 | Stop and remove the replacement. Filter the list of all containers by both recorded IDs and expect neither ID. |

## Page and proof bindings

The repaired page has 315 lines, blob `bd098168b51178467476e407ccf6c569334d4c27` and SHA-256 `c242852d3a7ab2eec2fa27ba085021568cb9e9680f428fd3578e737635ea6aa4`. The proof SHA-256 is `6a884bcf44acadc541b904c3b97d399f1a652d5efdaba3434a808b8b39afa25a`. The static binding check passes for 9 required blocks, 22 statements and no skipped blocks. The proof checks that the image reference starts absent on the hosted engine, then confirms the pulled digest, both PIDs, image and container identities, note contents and absence, and both removals. The paper storage plan has no command block. The hosted execution and final editorial records belong in the PR discussion.

The first hosted attempt completed 10 of 22 statements. The learner commands showed PID 1 inside the container and a different PID in the engine view for the same sleep process. Block 4’s final verification lost the engine PID because the harness starts a separate subshell for each verification. The corrected verification reads, checks and matches that PID inside one subshell. A Bash check against the observed process row reproduced the failed split and passed the combined assertion. The exercise commands stayed the same.

## Candidate source coverage

Main’s `build_source_receipt seed` and `packet` exited 0 with 53 claims and 36 snapshots (33 HTTPS and 3 Git). The seed SHA-256 is `43741c9a3d34272b2a39bc9e28488eba9fe02ab8fdcbf49c5900b5e419053097`. The scratch packet SHA-256 is `fc048b61dc8f1c33bfbd856542535008d293db53cc9dddd8439101969df64655`. The builder re-derived each external snapshot's seed text from its retained raw capture. The five planned batches contain 12, 12, 12, 12 and 5 claims. The round runner owns the independent source judgments.

| Literal | Claims checked | Stating candidate |
| --- | ---: | --- |
| `--context` | 9 | Docker CLI reference |
| `--filter` | 1 | Docker container list reference |

| Claims | Links | Captured or committed candidates |
| --- | ---: | --- |
| CN11-034 | 1 | Docker Hub Alpine 3.23 tag record |
| CN11-045–CN11-050 | 11 | Docker learning, CLI, pull and storage pages, three Linux man pages, Linux kernel cgroup documentation and two exact raw OCI specifications |
| CN11-051 | 1 | Module 1.2 Git object, including its published route |

The builder found zero literal gaps, zero link gaps and zero waivers. The per-claim census and captures stay with the scratch packet in the handoff archive.

## Omission census

The character census marks exact claim quotes across all 315 lines, including table cells, section labels, quiz questions and feedback, predictions, and the exercise. The author read the remaining text and found zero uncovered material statements. The independent census is due in batch 1.

| Remaining text | Disposition |
| --- | --- |
| Markup, section and row labels, and disclosure summaries | Structural or navigational. The frontmatter and link claims bind to the relevant Git objects or captures. |
| Outcome bullets, hypothetical setups, quiz premises, predictions and the paper transfer prompt | Proposed learner tasks or given conditions. Each reveal’s technical explanation is in the claim ledger. |
| Instructions to compare current settings, retain IDs, record output or ask a supervisor to recover | Learner actions. The ledger covers the command and storage behavior those instructions use. |
| Diagram and shell fences | The diagram assertion has its own layer claim. The lab claims bind all 9 command blocks and the proof covers all 22 statements. |
