# Docker Fundamentals fix-round preparation

The repair preserves the lab commands, the quiz, and the progression from a Dockerfile to Compose. It addresses the 35 unsupported claims and the dated omission in round one. The independent source verifier makes the next source judgment. [Round-one findings](2026-12-06-cloud-native-101-module-1.2-round1-source-round.md) · [Standing repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Lesson metadata and scope

The lesson's assigned title is “Module 1.2: Docker Fundamentals”. It follows Module 1.1 at sidebar order 3 and uses the canonical route `prerequisites/cloud-native-101/module-1.2-docker-fundamentals`. The English revision is available for study (`revision_pending: false`). The complexity marker is `[MEDIUM]` because the learner moves from building and running one image to diagnosing a failed start, replacing containers, and connecting two local services. The quality rubric specifies the marker convention.

The estimated time is 90–120 minutes for the long-form reading and hands-on exercise. The estimate allows 30–40 minutes for the reading, predictions and quiz and 60–80 minutes for preparing the local engine, running the exercise stages and recording observations. These are planning allowances. The practice path calls for Bash and curl on the learner machine and access to a local Docker Engine for Linux containers, with Buildx and the Docker Compose plugin checked at the start.

## Whole-page census

The census covered the learner text, tables, quiz, fenced examples, success criteria, and every parent seed row. IDs below share the `CN12-` prefix.

| Class | Round-one IDs | Repair and additional members |
| --- | --- | --- |
| Exercise output inferred from the lab specification | 057, 064, 069, 076, 085, 087–091 | The Python reference supports the greeting helper. The worked exercise asks the learner to check the mapping, greeting, process, user, cache log, configuration and Compose replies. Success criteria ask for learner observations and cleanup checks. The volume explanation in 080 now asks the learner to check the marker. Removed the lab proof from every candidate list, including 005, 008, 022, 044, 052–056, 058–063, 065–068, 070, 073–077, 079–086 and the retired output claims. |
| Inspect fields and access after exit | 033, 037, 040, 048, 072–075 | The top-level inspect reference covers stopped containers and templates. Docker Engine's inspect implementation binds the state and configuration, and its v28.0.0 log tests retrieve logs after waiting for exit. The same references cover 071 and the earlier state and logs explanations. |
| Lesson advice and factual qualifiers | 016, 026, 049, 050, 054, 062, 066 | Labelled lesson advice and bound its premises. The base-image guidance in 021 matches the quiz answer in 050 and uses the same class. Replaced the host-access requirement with the exercise's port-mapping choice and the general socket-prefix statement with a check of the actual endpoint. The naming advice applies whenever creation fails. Docker Buildx documents assigning a tag at build time. |
| Facts needing an upstream candidate | 005, 008, 039, 047 | Added Engine access and Compose setup documentation, the Python Official Image's build recipe, Docker's networking overview, and Docker's reference for restarting the same container. |
| Compose attributes documented elsewhere | 082–083 | Bound the Compose file name, command, image, environment, pull policy and host address mapping to the applicable Docker Compose pages. The image and environment rows 043–044 use the same attribute reference. |
| Shell utilities outside the shell-language chapter | 068 | Added POSIX utility specifications for the non-shell commands. The same utility references cover 055, 057–058, 060, 062–063, 075, 079, and 083–084 where applicable. |
| Page metadata previously supported only by the page or hub | 001–003 | Bound the title and route to the committed metadata and site schema, the marker to the quality rubric, and the completion estimate to the scope and time basis above. The page and sibling lesson still supply the prerequisite and next-route context where appropriate. |
| Unseeded date assertion | Baseline line 32 | “Lab setup” introduces the exercise prerequisites. The minimum Engine version and pinned image digest keep their own claims. |

The proof specification remains a runnable lab contract. Its page digest binds the repaired lesson. Evidence for the result comes from the hosted lab job.
