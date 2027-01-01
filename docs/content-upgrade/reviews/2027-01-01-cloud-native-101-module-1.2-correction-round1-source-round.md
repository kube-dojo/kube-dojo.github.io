# Docker Fundamentals correction: source round 1

Result: not accepted. The readers judged the 64 open claims of lesson SHA-256 `ffd95e2e9cd7f173d5d6d5c5b5a899223e3a2acf8dfe3906f5e3116702e16292` and seed SHA-256 `527c4bd50ae986d0ca9b3bcd2989b22d68e49e8d75c387f5939639afde16400c`. They supported 46, found 17 unsupported and 1 contradicted. The other 43 claims kept their accepted verdict. The combined set is in [the round 1 verdicts](2027-01-01-cloud-native-101-module-1.2-correction-round1-source-verdicts.json), SHA-256 `44dc15261938396277de346fb6062b843c5e1b2fac897ea2d6cc9077205f93d4`.

The reader was `gpt-6.2-sol` (family `openai`), one separate task per portion, each with only its own portion in its checkout. The parent task was `kd-l49-5206-read`.

| Portion | Task | Run nonce | Claims | Seconds |
| --- | --- | --- | --- | --- |
| 1 | `kd-l49-5206-read-b1r1` | `bfaaf6a8f17441f9911ad84d87d5500f` | 12 | 298.017 |
| 2 | `kd-l49-5206-read-b2r1` | `4a87d644ecc247cda6a9a3fdba1314dd` | 12 | 429.989 |
| 3 | `kd-l49-5206-read-b3r1` | `c7f35761d33449b89875300e5586347d` | 12 | 288.36 |
| 4 | `kd-l49-5206-read-b4r1` | `cb979b4189da4750ae003d35016b8841` | 12 | 356.341 |
| 5 | `kd-l49-5206-read-b5r1` | `8bbe8f9e21a44f6d88c4e336d1f21dd1` | 12 | 337.395 |
| 6 | `kd-l49-5206-read-b6r1` | `720f591387fd4fd2a22d7286061707f1` | 4 | 173.814 |

An earlier start of portions 1 to 3 (`-b1`, `-b2`, `-b3`) returned no judgment, because those readers could not open the input folder. Their replies hold no verdict.

## Claims that were not accepted

| Claim | Line | Verdict | Reader's reason |
| --- | --- | --- | --- |
| CN12-005 | 14 | UNSUPPORTED | The Docker captures support Linux Engine access and the Compose plugin, and the curl capture documents curl. The eligible candidates leave the exercise’s Bash requirement unverified. |
| CN12-006 | 30 | UNSUPPORTED | The Docker guides cover the installation routes, and the CLI references explain endpoint and server checks. The candidates lack a committed copy of the exercise to verify which checks appear at its start. |
| CN12-008 | 37 | UNSUPPORTED | The official captures document the interpreter and record the November 28 index digest. The candidates lack a committed copy of the exercise to verify that its pin uses that digest. |
| CN12-010 | 43 | UNSUPPORTED | The committed Module 1.1 covers all three topics, and the upstream references explain digest pinning. The candidates lack the committed Module 1.2 build instructions needed to verify what this exercise does. |
| CN12-054 | 195 | UNSUPPORTED | The captures establish endpoint and version checks, loopback publishing, project isolation, and credential exposure. They do not establish how publishing behaves when the same host binding is already occupied. |
| CN12-111 | 229 | UNSUPPORTED | The setup checks detect matching images or project names. An earlier Setup ready message records successful setup on that engine and provides no evidence about who created the resources found now. |
| CN12-115 | 235 | UNSUPPORTED | The ancestor filter matches containers using the image or a descendant. The candidates establish forced removal by ID but do not establish that every match belongs to this learner’s exercise. |
| CN12-056 | 239 | UNSUPPORTED | The references cover environment access, exit behavior, build caching, file modes and local testing with http.server. No candidate contains the example app or Dockerfile to verify its startup check, helper import or the modes and copy order of these two files. |
| CN12-060 | 278 | UNSUPPORTED | The candidates document cat reading standard input and Docker excluding files matched by .dockerignore. They do not document the shell output redirection that creates or overwrites .dockerignore from the here-document. |
| CN12-062 | 288 | CONTRADICTED | The sources support recording a successful create ID. When run as a block, the sequential command list advances to start without pausing for the learner or checking the create status. |
| CN12-063 | 292 | UNSUPPORTED | The captures document the command syntax, including the loopback publication and id -u. They do not establish that the specific slim-derived image contains the id executable needed by the last command. |
| CN12-064 | 303 | UNSUPPORTED | The Dockerfile reference sets the UID for CMD and ENTRYPOINT, and id -u reports its own effective UID. The exec capture does not establish that an exec command without -u inherits the configured UID of 10001. |
| CN12-068 | 325 | UNSUPPORTED | The utility and CLI references cover editing, redirection, building, running, matching, and tag removal. No candidate establishes that grep is installed in the slim-derived image, where this sequence invokes it. |
| CN12-074 | 377 | UNSUPPORTED | The candidates explain exit code 1 and stderr for a string passed to Python exit, the exited state, and Docker log retrieval. They do not establish that this image's app raises SystemExit with Set DOJO_GREETING when started without the setting. |
| CN12-076 | 394 | UNSUPPORTED | The candidates explain the observation commands and host-port mapping. They do not establish that this replacement serves Hello again!, runs python app.py, or contains /app/app.py. |
| CN12-082 | 440 | UNSUPPORTED | The candidates document compose.yaml in the working directory, Compose command overrides, and Python HTTP requests. No candidate records the exercise client's command that makes one request and prints the greeting. |
| CN12-083 | 445 | UNSUPPORTED | Compose documents the service fields, port mapping and command list. Python documents the HTTP exchange and decoding. No candidate establishes that python -c executes the YAML block as inline code or that raising SystemExit reports the unexpected status and exits. |
| CN12-085 | 478 | UNSUPPORTED | The networking rules support the two addresses given the exercise mapping. The candidates do not establish that the custom app returns Hello from Compose! or that the probe prints the specified line. They also do not state that the exercise files remain available for later inspection. |

CN12-056 and CN12-060 had an accepted verdict for the same words and the same sources, so this round reversed them.

Portion 1 also reported 2 statements without a claim:

- Line 182. Run the terminal commands in order and stop at the first unexpected result, including a permission error or a failed setup command.
- Line 394. The replacement and the Compose web service cannot both publish the same host address and TCP port, 127.0.0.1:18082, at once.

## Editorial reading

A separate `gpt-6.2-sol` task (`kd-l49-5206-read-ed1`, run nonce `7943d9229ba64b7da7b4116282bc6373`, reply SHA-256 `5039c533d1084f9d529fd4a2c0bd2c6724e4448554495e429fd9010311c30fed`) read the same lesson bytes at commit `eef160de7f0c9a38e91b3c2daa09078173d586b7`. Its verdict was `NEEDS_CHANGES`. It approved the wording of all ten advice claims. Its reply follows unchanged.

---

Verdict: NEEDS_CHANGES

Commit `eef160de7f0c9a38e91b3c2daa09078173d586b7`  
Lesson SHA-256 `ffd95e2e9cd7f173d5d6d5c5b5a899223e3a2acf8dfe3906f5e3116702e16292`

The lesson teaches the main concepts well. Learners predict cache reuse, trace a published port, diagnose an exit, recover a file from a volume, and compare host and Compose requests. Quiz questions 4–6 test permissions, base selection, and when to use Kubernetes. The user ID prediction at line 286 now follows the Dockerfile and precedes the check. `USER 10001:10001` supplies the expected UID and GID. [Dockerfile reference](https://docs.docker.com/reference/dockerfile/#user)

## Findings

- **P1 · Lines 229–237 · New.** “If you saw `Setup ready` on this engine before, these are left from your own run.” The learner can finish cleanup, then return to the same engine after someone else has used the project name. The earlier success proves only that the names were free then. “Remove each one with `docker rm -f` and its ID” can kill another person’s container. The ancestor filter also includes descendants. The restart commands omit the checked context, and Compose can discover a different file from the new terminal’s directory. **Replace with** “Before cleanup, confirm the original practice engine and use `docker --context "$dojo_context"` throughout. If you started Compose, use `compose -f "$saved_dir/compose.yaml" -p dojo-cn12 down` with the directory recorded at setup. Remove only containers, tags and volumes you recorded for this run. If ownership is uncertain, stop and ask the lab owner.” [Ancestor filter](https://docs.docker.com/reference/cli/docker/container/ls/#ancestor) · [Compose file selection](https://docs.docker.com/reference/cli/docker/compose/#specifying-multiple-compose-files) · [Forced removal](https://docs.docker.com/reference/cli/docker/container/rm/#force)

- **P2 · Lines 187, 223, 228 · New.** “`unset dojo_dir`” followed by “Run setup.” Repeating the checks after building clears the directory variable. Setup then finds the learner’s own image and refuses to continue. Even the normal cleanup block is gated on that variable. **Replace with** “Record the path printed after `Setup ready`. If you repeated the checks, confirm the original engine and restore `dojo_dir` to that recorded path before resuming. If you lost the path, ask the lab owner for help.”

- **P2 · Lines 288–299, 382–385, 470–474 · Exposed.** “If `docker create` fails, stop” and `cd "${dojo_dir:?Run the setup block first}" && {` give a novice copying the block no pause. The directory guard works, but a failed create still leads to an empty ID and a host request. A failed start on an occupied port can produce a response from another service. **Replace with** “Run the create and ID-printing lines first. Save the ID. Continue only after a successful start.” Split the blocks there and chain each start to its request with `&&`. [Container creation](https://docs.docker.com/reference/cli/docker/container/create/)

- **P2 · Line 37 · New under-explanation.** “The exercise pins the image index digest this tag had on 28 November 2026.” A first-time learner has no explanation of what the index selects or why a platform digest may differ. **Replace with** “The exercise uses the digest that identified this tag’s image index on 28 November 2026. The index lists images for different platforms. Docker selects the one for your machine.” [Image digests](https://docs.docker.com/dhi/explore/security-concepts/digests/)

## Advice

All ten passages match their recorded lines and carry **Lesson advice.** The advice is sound and useful. The findings concern how the exercise implements it.

approved_claim_ids: [CN12-016, CN12-021, CN12-024, CN12-026, CN12-028, CN12-049, CN12-050, CN12-054, CN12-062, CN12-066]

I checked Bash syntax, missing-variable behavior and simulated create failure. I did not run Docker or Compose, render the page, verify premise sources or confirm the historical digest. Both checkouts remained clean.
