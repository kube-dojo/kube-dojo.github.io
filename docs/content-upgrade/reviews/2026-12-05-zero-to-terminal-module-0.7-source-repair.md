# Zero to Terminal 0.7 source preparation and lab repair

## Baseline lab inventory

The lesson on main at `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d` has Git blob `d2c9a3753e5da79858c3f3015dad21c84ad8ff82` and SHA-256 `c4f72711661657c7e5e3a8418923890b42bfb4cc7a464903d76a8207a5237c55`. The shared lab inventory ran with a disposable `HOME` and identified 11 executable blocks with 15 statements. The four incident transcripts are outside the recognized executable lab section. They are labeled synthetic and are evaluated by the learner, not run as commands.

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
