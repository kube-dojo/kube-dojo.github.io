# Zero to Terminal 0.7 source preparation and lab repair

## Baseline lab inventory

The lesson on main at `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d` has Git blob `d2c9a3753e5da79858c3f3015dad21c84ad8ff82` and SHA-256 `c4f72711661657c7e5e3a8418923890b42bfb4cc7a464903d76a8207a5237c55`. The shared lab inventory ran with a disposable `HOME` and identified 11 Bash blocks with 15 statements plus four synthetic transcripts at lines 605, 640, 678 and 709. Those four text blocks are skips. Learners interpret the supplied results.

| Block | First command line | Baseline decision and page expectation |
| --- | ---: | --- |
| 1 | 471 | Required. Create and enter a fresh directory, report its path and list only `.` and `..`. The visible shell prompt markers currently prevent execution by the statement runner. |
| 2 | 482 | Live-only public ping. Record the resolved address and reply times if available, or record the lookup or echo failure. |
| 3 | 494 | Live-only public ping. Compare reply times when both probes return them. A hosted runner cannot guarantee public ICMP replies for either probe. |
| 4 | 508 | Skip on Ubuntu. macOS `ipconfig getifaddr` is expected to print the chosen interface's IPv4 address when it has one. |
| 5 | 514 | Required on Ubuntu. Read the host's address list and classify the chosen address. |
| 6 | 526 | Live-only third-party address echo. Compare the returned address to the local address. The proof cannot rely on the provider being reachable. |
| 7 | 540 | Required DNS check. Separate the queried resolver from one returned address. |
| 8 | 552 | Required body retrieval. Look for HTML, or record the actual redirect, proxy message or error. The baseline uses an implicit URL scheme. |
| 9 | 564 | Required HEAD request. Identify the response status and headers. A redirect is a valid observation. |
| 10 | 576 | HEAD request for a missing path. The baseline asks for a `404` and supplies no fallback if the public site responds differently. |
| 11 | 588 | Required file exercise. Save a response and read it back. The two independent commands in the baseline can display an empty file after a failed transfer. |

The cleanup command is in prose, outside the harness. It names a fixed directory that a learner may have substituted earlier. The practice path needs a cleanup check tied to the directory created at setup.

## Independent baseline editorial diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed branch head `f237069822693f67e1bba36167751ed0fa1395a0`, confirmed the page matched main byte for byte, and returned `NEEDS_CHANGES`. The resolver excluded OpenAI and Anthropic. The dispatched result finished at 16:14:20 UTC on 2026-12-05. The verbatim reply and dispatch provenance are retained in the repair evidence archive. The reply's SHA-256 is `14932e00dc7e05920c6d87eae30849b3713fb3d47504680dd7ebcbd44f9dad49`. Module scores D1–D8 were 3, 3, 3, 4, 3, 3, 3, 4 (26/40). Lab scores L1–L5 were 3, 4, 4, 3, 4 (18/25). This call diagnoses the baseline. Its restricted sandbox reproduced empty Linux address output and blocked probe paths.

| Finding | Repair and preserved outcome |
| --- | --- |
| F1. Repeated quiz and practice scenarios, plus five transfer cards. | Retire the duplicate in-body ping and direct-IP prompts and the refused-port card. Quiz 6 still asks the learner to diagnose the database port mismatch. Keep the DNS, ICMP and missing-runbook cases and the Kubernetes transfer. The new quiz tests cross-network evidence, cached addresses, redirect headers, NAT and Service port selection. |
| F2. The NAT prediction showed the result too early. | Put the question and its closed answer before the synthetic external-address transcript. Keep the local-versus-external comparison in the lab and add Quiz 1. |
| F3. Card order, headings and disclosure. | Name the practised outcome, introduce each incident before the transcript, put the entire question before its hints and diagnosis, and remove redundant transitions. Four cards follow the guided tasks, before success criteria. |
| F4. Terms and tools used before explanation. | Introduce the three tools in the opening, explain UDP next to TCP and teach the Service DNS name before the transfer. Clarify a DNS zone, a non-authoritative answer and the distinction between packet TTL and cache TTL. |
| F5. Outcome wording and missing assessment. | The addressing outcome now asks learners to explain NAT's effect on the observed address. The lesson retains authorized routes and public forwarding endpoints as context, while dropping a promise to decide on router forwarding. The Kubernetes outcome now asks learners to trace a request and choose a follow-up check. Quiz 7 tests which Service port the client uses. |
| F6. Examples omitted the URL scheme. | The executable curl commands name HTTPS, and the synthetic direct-IP case names HTTP. Silent commands also show transfer errors, and live curl commands have time limits. |
| F7. Lab setup and failure recovery. | Add a tool-availability check, start with a local echo path, and defer workspace creation to the file-writing task. Add instructions for missing echo permission, an empty Linux address list, a different macOS interface, resolver errors and unexpected HTTP responses. The workspace uses an exact path and nonrecursive cleanup. |
| F8. Redundant material. | Remove duplicate port-mapping explanations, repeated response caveats and incidental trivia. Retain the handoff note, the Service example, the decision table and the worked diagnoses. The DNS distinction between an absent name and an empty answer supports the resolver task. |
| F9. Conflicting address and port analogy. | Explain reuse of private addresses directly. Reserve the apartment-number example for the port. |

Baseline nits N1, N2, N3, N4 and N6 are addressed through documentation addresses in simulated outputs, a Service-specific transfer answer, an explicit stale proxy destination, version-neutral Kubernetes prose and authorized-route language. N5, moving the quiz after the lab, stays optional. The repository's structural verifier expects this page's quiz before the lab. The earlier November records' router-forwarding, vocabulary, duplicate mapping, 404 fallback and omitted-claim observations were checked against this baseline and the repaired text.

## Editorial verification and correction

The editorial call at `b7f160fb8b6fd392510bbb3357b9349284c02fd5` confirmed F1–F9 resolved. Gemini 4 Neon High (Google, native AGY, high effort) scored the module 32/40 and the lab 21/25 and returned `NEEDS_CHANGES` for one new finding. Quiz 5 asked learners to interpret redirects and the `Location` header before those concepts and GET were taught (M1, page lines 224–278, 384–388 and 510). Line 271 now explains GET, HEAD and the redirect destination before Quiz 5 and Task 7. The quiz, lab commands and outcomes keep their scope. The verbatim reply is retained with SHA-256 `bd011558b9a30a252b6926876900adec7b21ebaedbc166fcf59fd9fc556f5d97`. The process carries four optional nits about early terminology and flags, quiz punctuation, spelling consistency and quiz placement.

## Lab proof on the repaired lesson

The [proof](../../../scripts/labs/proofs/ztt-0.7-what-is-networking.json) checks tool availability, loopback echo replies, Linux addresses, DNS output, HTTPS content, root and missing-path HEAD responses, the saved body and workspace removal. It binds 16 blocks. Ten are required and six are skipped. The skips cover public ICMP, macOS address discovery, the optional address echo and the three synthetic incident transcripts. Site responses can vary in a learner environment. The lesson explains what to record in that case.

The [first hosted run on #4222](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47542049217/job/145742277914) and [the run before the M1 correction](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47542574586/job/145743928734) each passed all 12 required statements. The correction leaves every lab block and expectation unchanged. The regenerated proof binds page blob `216d50023bd4e6982a730dc19c7671248f2d9716`, page SHA-256 `f92d586a5a4417018396cbb02b320984d67e6d17eefefcad6091d111f12e03e6`, proof SHA-256 `533542d801ec73281538fb1f7e9638541a55cc9d5af7694bd204663aeb16ec8b`. The local run passed all 12 statements at these digests. Two cleanup controls exited 1 and preserved the fixture in the wrong directory and the unrelated file in a nonempty practice directory. The four existing harness tests passed. The [main run used for the lab list](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47537756535/job/145728898319) passed 25 of 25 required statements for Editing Files and 82 of 82 for Git Basics. [PR #4222 checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4222/checks) carry the hosted result for the final candidate.

## Candidate-source checks and omission census

The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json), SHA-256 `124e9a15ca3b5bb4082bfececed0acaf2bb1f2b03ebdf4a22a0fd8ec7ac6e6b9`, covers 184 author proposals using 54 retained captures and seven Git objects. The unchanged main builder at `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d` produced a 3,851,421-byte packet, SHA-256 `85c9d75cddb19776eca6ee0cf6e884279388335b8eafd6a2dfb70f15a591dfb7`. This yields 16 planned batches, at most 12 claims each. The M1 correction updates the proposal at line 271 using the already captured RFC 9110 and curl manual.

| Candidate literal check | Matching evidence |
| --- | --- |
| Seven occurrences of `--max-time` in candidate excerpts | curl manual, maximum transfer time. The packet builder found zero gaps. |
| Short ping options and echo fields | Linux and macOS ping manuals, ICMP and IPv4 specifications, and the loopback output in the proof. |
| Bash, directory and file behavior | Bash and POSIX shell manuals, the GNU utility manuals, the lab proof and its cleanup controls. |
| Address and DNS commands and the curl short options | Apple and Debian manuals, the BIND and iputils output formatters, ipify upstream and the curl manual. |

| Link check | Matching evidence |
| --- | --- |
| Four predecessor and successor links | Matching Git objects with the lesson routes. |
| Twenty-seven reference links | Exact request or final URL of the retained capture. RFC 9110 uses the plaintext edition after the HTML capture exceeded the fetch limit. The two Apple manuals link to the raw sources used for capture. |
| Total | Thirty-one targets, zero uncovered, zero waivers. |

The author census records every line and its complete text, including table cells, disclosure text and headings outside the fences. It found zero uncovered material statements across 729 lines after binding the first-use terms, diagnostic distinctions, expected outputs and shell behavior. The remaining lines are formatting, instructions, hypothetical inputs, illustrative outputs or already-supported assessment prompts. The full census, author proposals, exact packet, and raw captures go to the independent source round. Candidate coverage establishes that the proposed evidence is available. The next round judges factual support and searches independently for omissions.
