# Your First Server source repair for fix round 2

The [fix-round-1 verdicts](2026-12-06-zero-to-terminal-module-0.11-fix1-source-verdicts.json) found one unsupported claim among 109. S11-093 at line 260 says the `-i` flag lets the learner read the HTTP status line as well as the response body. The prior candidates documented how curl includes response headers and where HTTP/1.1 puts the status line. [Fix-round-1 record](2026-12-06-zero-to-terminal-module-0.11-fix1-round-record.md)

The new candidate is MDN's WebDriver example, captured on 2026-12-06. It runs `curl -i -H "Content-Type: application/json"` and introduces the example output with "The output will look similar to the following". The captured output starts with `HTTP/1.1 200 OK`, followed by `content-type: application/json; charset=utf-8`, a blank line and the JSON body. The raw snapshot SHA-256 is `aa07ab6e35845786598fb93a6126af059abc0b3d1d5f051f2e1ff33edd063c51`. [MDN New Session example](https://developer.mozilla.org/en-US/docs/Web/WebDriver/Reference/Classic/Commands/NewSession#starting_a_new_session)

## Packet for independent verification

| Input or output | SHA-256 |
| --- | --- |
| Lesson | `25433e13347298f8dcfc1000370196a99073fa444dddb6bbc0c18b3e6a34bf7c` |
| Lab proof | `525260f87d142636d1df5e74d169cc4a85b50817dfdaad8a9cad9df5242bdb73` |
| Parent seed | `3a189ec1d2a9c1a6f48c23e207a66d20a09e488439536b271e2efee34f2b1191` |
| Prior verdicts | `924d23cf752c891f91876e9a8a39bde236029c998a9b69c8ec6c2e4d1dde9234` |
| [Repair seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.11-your-first-server.json) | `6e8bdd9b30d127cd3832d78609061508ae6a7e8ba8662ff5249399adadcee565` |
| Scratch packet | `ac6f2df6bb2f8455f4d48018db95f70fd62332d346ee87f240c607a00d963487` |

The builder at main `3fb206d9c949f5bbd01913f98c25718f3bee0291` reseeded with `--parent-seed` and built the scratch packet with `--prior-seed` and `--prior-verdicts`. It exited 0 with zero literal gaps, zero link gaps and zero waivers. The seed contains 109 claims and 56 snapshots. The builder re-derived all 49 retained web captures and the one redaction carried over from fix round 1. The lesson and lab proof match their fix-round-1 bytes.

The plan carries forward all 108 supported verdicts. The sole batch re-verifies S11-093 because its candidate list changed (`source_changed`). The builder reports zero `affected` claims and zero changed page ranges. Fix round 2 owns the independent source verdict and receipt. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)
