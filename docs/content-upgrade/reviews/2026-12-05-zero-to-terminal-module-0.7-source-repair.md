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

## Lab proof on the repaired lesson

The [proof](../../../scripts/labs/proofs/ztt-0.7-what-is-networking.json) checks tool availability, loopback echo replies, Linux addresses, DNS output, HTTPS content, root and missing-path HEAD responses, the saved body and workspace removal. It binds 16 blocks. Ten are required and six are skipped. The skips cover public ICMP, macOS address discovery, the optional address echo and the three synthetic incident transcripts. Site responses can vary in a learner environment. The lesson explains what to record in that case.
