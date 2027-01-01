# Docker Fundamentals correction: editorial reading of the final page

`gpt-6.2-sol` (family `openai`) read the lesson in the separate task `kd-l49-5206-read-ed2`, run nonce `a168da29e947457cbe2eef194457fb06`. The lesson SHA-256 is `029c0e3b529c756c058b70d38b0150175677b243b07bba36f6690d01a7e3f8ac`. The reply SHA-256 is `20ceba2a4d4eb1160b123e6b1f56742d9fb0249a1ae029b5b72c93efdb2a443d`. The prompt named no earlier finding. The three notes are optional and stay open. The reply follows unchanged.

---

Verdict: APPROVE_WITH_NITS

Commit `ff9e9080e87bc2798703042c5b5346e7ea02c1ea`  
Lesson SHA-256 `029c0e3b529c756c058b70d38b0150175677b243b07bba36f6690d01a7e3f8ac`

The lesson teaches the stated outcomes well. Learners predict cache reuse, trace a request, diagnose a missing greeting, verify persistence and compare host and Compose addresses. The quiz tests base-image compatibility and the choice of Kubernetes. Moving the user ID prediction to line 286 puts it after `USER 10001:10001` and before `id -u`, with the answer at line 303.

**Findings**

- **P3 · Line 37** — “The exercise pins the image index digest this tag had on 28 November 2026.” A first-time learner can recognize the tag yet miss what the index identifies or why the Dockerfile uses `@sha256:`. Suggested wording: “The tag pointed to a list of images for different platforms on 28 November 2026. The exercise pins that list by its digest, so Docker can select the image for your platform even if the tag moves.”
- **P3 · Lines 187, 223, 228** — “Each later block starts with the `${variable:?message}` form you met above. It returns to your exercise directory.” The learner may credit the variable check with changing directories and miss why repeating the terminal checks interrupts a working session. Suggested wording: “The terminal checks and setup both clear `dojo_dir`. Only successful setup saves the new directory. Each later block uses `cd` to return there. If the variable is missing or `cd` fails, Bash skips the block. If you repeated the checks after building, follow the start-over instructions for your own run.”
- **P3 · Lines 234–235** — “List the containers made from the exercise image with `docker ps -a --filter ancestor=dojo-cn12:lab`.” The filter also matches descendant images. The ownership check helps, but a beginner may mistake a match for proof. Suggested wording: “List possible matches with `docker --context "$dojo_context" ps -a --filter ancestor=dojo-cn12:lab`. This includes descendants. Match each ID to your records before removing it. Leave uncertain matches alone.” [Docker’s ancestor filter](https://docs.docker.com/reference/cli/docker/container/ls/#ancestor)

The setup gates the pull and directory creation on both inventory checks. All ten later blocks guard their bodies. The start-over command can use the project name alone in Compose v2.40.3, including from a new terminal. [Compose project selection](https://github.com/docker/compose/blob/v2.40.3/cmd/compose/compose.go#L216-L232)

**Advice**

All ten passages match the seed text at the specified lines and carry the “Lesson advice” label. Each gives a useful decision or action at this level. In particular, CN12-062 correctly tells learners to disregard subsequent output after a failed create, since the block can still run the host request.

approved_claim_ids: [CN12-016, CN12-021, CN12-024, CN12-026, CN12-028, CN12-049, CN12-050, CN12-054, CN12-062, CN12-066]

**Limits**

I checked Bash syntax and tested the directory guard with an unset variable and a failed `cd`. I did not run Docker, Compose or the app, verify the historical digest or premise sources, or inspect the rendered page. The dispatch worktree was clean. Primary remained on `main` with 274 existing changes.
