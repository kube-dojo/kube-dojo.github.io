# Zero to Terminal 0.1: cycle-5 fixes for the two claims verifier run 4 did not support

Page: `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md`.
Old digest `sha256:caabf4e778a22977066f2def0d4c67c188a4483bbc911b3cba9a9f70f878186c` (verifier run
`turn-kd-16-ztt01d-opus-verify-r1`, gemini-4-neon-high, google: coverage complete, 224/226 SUPPORTED,
Z009 UNSUPPORTED, Z089 CONTRADICTED).
New digest `sha256:a40f65d80709ebb4a14d122bc81381341ba309dff074a49d3130528f0dbcc24a` (551 lines, line count unchanged).

Scope: exactly the two failed claims, plus the one sibling the class census below found. One page line changes
(440), one cell on it. Every other fix is a seed change. The seed still carries all 226 claims with the same ids,
order and spans; Z089 keeps its id and takes its new quote. Author of the proposals: claude-opus-5-5 (anthropic),
dispatch `cto-a6f9-ztt01e-opus`.

## Fix table

| Claim | Line | Old text or source | New text or source | Why |
|---|---|---|---|---|
| Z089 | 440 | `Mem:            8.0Gi       6.0Gi       0.5Gi       0.1Gi       1.5Gi       1.2Gi` | `Mem:            8.0Gi       6.8Gi       0.5Gi       0.1Gi       1.5Gi       1.2Gi` | `free(1)` defines `used` as "Used or unavailable memory (calculated as total - available)", so a row with total 8.0Gi and available 1.2Gi shows used 6.8Gi. The old 6.0Gi was total minus free minus buff/cache, the older definition. The prose under the example (line 447) talks only about `available`, swap and idle time, so it is unchanged. Candidates unchanged: `free(1)`, `top(1)` and the page itself. |
| Z009 | 62 | Candidates: NIST SSD glossary, Wikipedia "Computer data storage", Microsoft "Free up drive space in Windows", IBM SSD page | Page unchanged. Added: Wikipedia "Backup", NCSC "Always back up your most important data", `systemd-journald.service(8)` | None of the four candidates mentioned backups or logs. Wikipedia "Backup" and the NCSC page were already captured for Z040, Z044, Z081, Z111, Z143, Z144 and Z199: a backup is a separate copy that can restore lost, changed or deleted files, and devices can be lost, stolen or stop working. `systemd-journald.service(8)` says the journal "stores log data either persistently below /var/log/journal or in a volatile way below /run/log/journal/ (in the latter case, it is lost at reboot)", and that unwritten log data is "written to disk". |
| Z133 | 160 | Candidates: Wikipedia "Computer data storage", Microsoft "Free up drive space in Windows", Apple 102624 | Page unchanged. Added: `systemd-journald.service(8)` | Same class as Z009: the claim lists logs among what storage holds, and no candidate named logs. Run 4 judged it SUPPORTED from the other items in the list; the added source removes the gap rather than relying on that reading. |

## Class census

**Synthetic output that contradicts its tool's definition.** Every synthetic or illustrative number on the page
was checked against the definition of the tool or unit it imitates:

| Line | Example | Check | Member? |
|---|---|---|---|
| 440 | `free -h` `Mem:` row | used = total - available: 8.0 - 1.2 = 6.8, shown as 6.0 | Yes, fixed |
| 441 | `free -h` `Swap:` row | used + free = total: 0.5 + 1.5 = 2.0 | No |
| 444 | `top` `%Cpu(s)` row | 20.0 us + 5.0 sy + 0.0 ni + 75.0 id + 0.0 wa = 100.0; line 447 reads 75% idle | No |
| 447 | prose under the example | 1.2 GiB available and 0.5 GiB of swap match the row | No |
| 164 | units | 1 GiB = 2^30 = 1,073,741,824 bytes; 1 TB = 1,000 GB | No |
| 400 | illustrative inventory | 210 GB available of 460 GB total | No |
| 480-482 | Profiles A, B and C | 98% busy + 2% idle = 100%; the other figures are single readings with no sum to check | No |

**Storage keeps logs, with no source naming logs.** Claims that say storage holds logs: Z009 and Z133 (members,
both fixed). Not members: Z042 and Z066 cite the Kubernetes node-pressure eviction page, which names log storage;
Z041 says a full disk can stop log writes, which `write(2)` (`ENOSPC`) covers for every file write.

**Backups needed, with no backup source.** Claims that say backups matter: Z009, Z040, Z111, Z144 and Z199. Only
Z009 lacked a backup candidate; the others already cite Wikipedia "Backup" or the NCSC page.

## Recapture

The cycle-4 raw captures are not retained, so all 118 external sources carried from the cycle-4 seed were captured
again on 2026-12-03 with `build_source_receipt capture`. After main-region extraction all 118 have text identical
to the cycle-4 seed; final URL, content type and extraction method are also unchanged. Snapshot digests and
retrieval dates are new. One new source was captured: `systemd-journald.service(8)` on man7.org (full-text
extraction; the page has no `<main>` region).

## Named refusals

- Wikipedia "Computer program" and "Instructions per cycle" returned `http_429` (rate limit) to the capture tool
  on six and seven attempts respectively, from the first capture pass to 14:24Z, while other Wikipedia pages captured normally in
  between. A plain request for each URL then returned HTTP 200 from Wikipedia's edge cache, and the capture tool
  succeeded immediately afterwards. The captures in the seed are those tool captures; the plain requests were
  probes only and their bytes were not used. No source was replaced because of a refusal.
