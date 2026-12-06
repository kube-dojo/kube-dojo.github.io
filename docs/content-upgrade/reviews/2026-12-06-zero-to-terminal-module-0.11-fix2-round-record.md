# ZTT 0.11 source verification fix round 2

The source receipt for **Your First Server** passed with 109 supported claims, zero unsupported or contradicted claims, zero unreadable judgments, and zero omissions. One new batch verified S11-093. The builder carried the other 108 supported verdicts from fix round 1. [Source receipt](2026-12-06-zero-to-terminal-module-0.11-fix2-source-acceptance.json) · [Combined verdicts](2026-12-06-zero-to-terminal-module-0.11-fix2-source-verdicts.json)

## Frozen inputs

- [Seed repair #4254](https://github.com/kube-dojo/kube-dojo.github.io/pull/4254) landed at `35748a71f2b05b0a80f93f3cb0a2a6c4ad19b5c5`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.11-your-first-server.md) has blob `600c10f82389c5b7cc6687f3dc7a9771c9c507cd` and SHA-256 `25433e13347298f8dcfc1000370196a99073fa444dddb6bbc0c18b3e6a34bf7c`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.11-your-first-server.json) binds 109 claims and 56 snapshots. Its SHA-256 is `6e8bdd9b30d127cd3832d78609061508ae6a7e8ba8662ff5249399adadcee565`. The parent seed SHA-256 is `3a189ec1d2a9c1a6f48c23e207a66d20a09e488439536b271e2efee34f2b1191`. The [prior verdict set](2026-12-06-zero-to-terminal-module-0.11-fix1-source-verdicts.json) has SHA-256 `924d23cf752c891f91876e9a8a39bde236029c998a9b69c8ec6c2e4d1dde9234`.
- The builder reproduced the repair packet byte for byte with zero literal gaps, zero link gaps, and zero waivers. Packet SHA-256 is `ac6f2df6bb2f8455f4d48018db95f70fd62332d346ee87f240c607a00d963487`. It scheduled S11-093 because the candidate list changed. The lesson has zero changed ranges and the new batch reported zero omissions.

## Independent verdict

Claude Opus 5.5 (Anthropic), account a via native Claude Code, verified the batch on the unpushed packet pin `cd56fa1a2d4e767198ee92b76065268b6c69e58a` directly above the repair merge. Task `turn-kd-29-r1-b01` settled `done` with run nonce `5fe321d694cf4c0993c60b444dc8e841`. Its sealed reply SHA-256 is `6004aab4c6bc2e54877a27c14bf9faa3cb889462eff24c3650ad22c643b71472`.

S11-093 at line 260 is **SUPPORTED**. The curl manual says that `-i` puts response headers in the same output stream as the data. MDN's WebDriver example gives the missing evidence for the status line by showing `HTTP/1.1 200 OK` before the headers and body in the output of `curl -i`. The candidate change changed the claim digest, so the builder required no adjudication. [curl manual](https://curl.se/docs/manpage.html) · [MDN New Session example](https://developer.mozilla.org/en-US/docs/Web/WebDriver/Reference/Classic/Commands/NewSession#starting_a_new_session)

The combined verdicts have SHA-256 `2e4ce6bcedc0d8400ca4786d4c4b42d91e8d5e06e78265aa6abd9d7fb9979ac1`. The receipt has SHA-256 `fda97dc18a291b55c96b2be402af60a8682a7e4c8a793cc0675f6e8938804dbe`. The builder returned `accepted: true` and zero reasons after rechecking 49 retained web captures and re-deriving the recorded redaction.

## Evidence at the lesson bytes

- The final editorial returned APPROVE_WITH_NITS, scoring the lesson 34/40 and the lab 21/25 with zero material findings. Its sealed reply SHA-256 is `e337ed6c89a7b11b55e119332bcb424a64b7808fbb0b5d88e40b832d3d79e0f4`. [Editorial evidence](2026-12-05-zero-to-terminal-module-0.11-fix-round1-repair.md)
- The lab at `b75d8349e22fa335c6a1cbfa9d3e16f37265956a` passed all 20 required statements in nine blocks. Six optional blocks need an authorized cloud VM. The lesson blob and the proof match the repair merge. Proof SHA-256 is `525260f87d142636d1df5e74d169cc4a85b50817dfdaad8a9cad9df5242bdb73`. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47584800592/job/145877217133)
- The canonical smoke recorder matched the deployed lesson bytes to the repair revision and confirmed a stable deployment through the fetch. The route returned HTTP 200 and all five expected strings at 03:36:38 UTC. The smoke record SHA-256 is `cd017608e21fde3ee2a69a8ddc0357096ed37e59b6f87e30a4c75efbeec1f451`. [Pages deployment](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47602849482) · [Smoke record](2026-12-06-zero-to-terminal-module-0.11-fix2-deployed-smoke.json)

Whole-page acceptance remains a lead decision under #2278.
