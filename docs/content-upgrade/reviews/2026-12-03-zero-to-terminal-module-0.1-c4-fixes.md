# Zero to Terminal 0.1: cycle-4 fixes for the 13 claims verifier run 3 left unsupported

Page: `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md`.
Old digest `sha256:436b71a4b8e1be0ec4697a94d54efdd06ede188b2a48fd4554b78faeb6096918` (verifier run
`turn-kd-15-ztt01c-opus-verify-r3`, gemini-4-neon-high, google: coverage complete, 213/226 SUPPORTED, 13 UNSUPPORTED).
New digest `sha256:caabf4e778a22977066f2def0d4c67c188a4483bbc911b3cba9a9f70f878186c` (551 lines, line count unchanged).

Scope: exactly the 13 UNSUPPORTED claims (Z036 Z045 Z087 Z091 Z117 Z162 Z170 Z184 Z188 Z202 Z206 Z222 Z226).
Four page lines change (232, 246, 396, 400), one sentence each. Every other fix is a seed change. The seed
still carries all 226 claims with the same ids and spans; the four reworded claims keep their ids and take
their new quotes. Author of the proposals: claude-opus-5-5 (anthropic), dispatch `turn-kd-16-ztt01d-opus`.

## Fix table

| Claim | Line | Old text or source | New text or source | Why |
|---|---|---|---|---|
| Z036 | 162 | Candidates: NIST SSD glossary, IBM SSD page | Page unchanged. Added: Kubernetes 1.35 node-pressure eviction, `lsblk(8)`, Wikipedia "Solid-state drive" | The run judged the HDD, SSD and storage definitions supported but found no candidate for the generic use of "disk". The same "Disk" sentence, seeded alone as Z097, was SUPPORTED from the Kubernetes and `lsblk` captures; Z036 lacked them. Wikipedia adds that an SSD is also called a "solid-state disk". |
| Z045 | 192 | Candidates: Microsoft working set, kernel memory concepts, Wikipedia "Operating system" | Page unchanged. Added: Wikipedia "Graphics processing unit", kernel DRM introduction | The run found the RAM and operating-system parts supported but no source for graphics hardware producing display output. |
| Z087 | 400 | "A filesystem or logical volume is a way to organize and access files; its displayed capacity does not by itself identify the physical drive's type or full capacity." | "A filesystem can sit on one partition of a drive or on a logical volume built from several devices, so its displayed capacity does not by itself identify the physical drive's type or full capacity." Added: `fdisk(8)`, `lvm(8)`, `lsblk(8)`, GNU `df` invocation | A logical volume is a block device, not a way to organize files, and no source supported the limit as worded. The new sentence states the reason the limit holds (partitions and logical volumes), which `fdisk(8)` and `lvm(8)` document. The inference limit stays. |
| Z091 | 499 | Candidate: `df(1)` | Page unchanged. Added: `inode(7)`, Wikipedia "Inode" | `df(1)` names inodes but does not define them; `inode(7)` says each file has an inode holding its metadata. |
| Z117 | 87 | Candidates: Apple `actmntr1002` (serves "Quit an app or process"), Wikipedia "Memory paging", Apple "If your Mac runs slowly" | Page unchanged. Apple capture replaced by `actmntr43452` ("View CPU activity in Activity Monitor on Mac"). Added: `uptime(1)`, `proc_loadavg(5)` | The CPU half had no matching source because the Apple capture was the wrong page. Load average counts runnable work (orders piling up); Activity Monitor shows how much CPU capacity is in use. |
| Z162 | 232 | "Text commands are useful for automation, precise documentation, and work without a graphical desktop." | "Text commands are useful for automation because they can be saved in a script and run again, and they allow work without a graphical desktop." Added: Wikipedia "Command-line interface" | No source supported "precise documentation". The new wording keeps the teaching point (why text commands matter) through what the source states: commands stored in a script file can be used repeatedly. |
| Z170 | 246 | "If the whole screen stops updating, input stops responding, and audio loops or cuts out, the problem may be broader than one application." | "If the whole screen stops updating and input stops responding, the problem may be broader than one application." Added: Microsoft "Advanced troubleshooting for Windows freezes", Wikipedia "Operating system" | No source mentions audio looping. The hedge ("may be broader") and the contrast with the stuck-browser scenario stay; Apple's force-quit page (restart when an app cannot be forced to quit) and Microsoft's whole-computer freeze guidance back the broader case. |
| Z184 | 296 | Candidates: Apple `actmntr1002`, `top(1)`, Apple memory usage | Page unchanged. Apple capture replaced by `actmntr43452`. Added: Apple WWDC19 "Metal for Pro Apps", Wikipedia "Multi-core processor" | The WWDC session covers video editing pipelines that scale across CPU cores; the multi-core article says gains depend on how much of the work runs in parallel. |
| Z188 | 300 | Candidates: MDN "How browsers work", MDN HTTP caching, MDN "why web performance" | Page unchanged. Added: MDN "Storage quotas and eviction criteria", Wikipedia "Web browser" | The run found CPU, memory and network supported but no disk cache. MDN says browser storage, including the Cache API, lives on the device's local disk; the browser article describes its internal cache of page resources. |
| Z202 | 365 | Candidates: Apple `actmntr1002`, `top(1)` | Page unchanged. Apple capture replaced by `actmntr43452`. Added: Apple WWDC19 "Metal for Pro Apps", Wikipedia "Multi-core processor" | Same evidence as Z184 for "editing software can use multiple cores"; `top(1)` and Activity Monitor show the CPU readings that the inference limit asks the learner to check. |
| Z206 | 396 | "Screens can differ by version or access permissions." | "Screens can differ by version, and an administrator can hide some of them." Added: Microsoft Policy CSP "Settings" (`PageVisibilityList`) | Apple 102624 supports the version difference. "Access permissions" had no source; Microsoft documents that an administrator can block Settings pages so they are not visible. |
| Z222 | 493 | Candidates: IBM CPU page, AWS Well-Architected right-sizing, Apple `actmntr1002` | Page unchanged. Apple capture replaced by `actmntr43452`. Added: Wikipedia "Multi-core processor" | The IBM page's "doubling performance" line read as a contradiction. The multi-core article states that gains are limited by the fraction of the software that can run in parallel (Amdahl's law). The AWS page still backs "do not justify buying hardware yet". |
| Z226 | 384 | Candidates: Microsoft "Find information about your Windows device", Apple About settings, Microsoft PC performance tips | Page unchanged. Added: Microsoft Policy CSP "Settings" (`PageVisibilityList`) | That policy, available on Pro, Enterprise and Education editions, lets an administrator hide Settings pages, so screens on a managed computer may be restricted. |

## Class census: mismatched capture title

The defect class is a capture whose bytes are a different page from the one its URL and claims name. Every
external capture in the seed (104 carried, 15 new) was checked by comparing its captured page title with its
URL and its claims. One member found: Apple `actmntr1002`, whose URL slug says "view CPU activity" but whose
bytes are "Quit an app or process in Activity Monitor on Mac". It is replaced in all 11 claims that cited it
(Z117 Z121 Z127 Z179 Z180 Z184 Z202 Z210 Z212 Z221 Z222) by `actmntr43452`, whose captured title is "View CPU
activity in Activity Monitor on Mac". `systemd-halt.service(8)` serves the `systemd-poweroff.service(8)` page,
which documents the halt service, so it is not a member of the class. The redirected captures (Microsoft Support,
NCSC and Apple's regional guide paths) land on the same article at a new path, so they are not members either.

## Recapture

All 104 external sources carried from the cycle-3 seed were captured again on 2026-12-03 with
`build_source_receipt capture`, because the cycle-3 raw captures are not retained. After main-region
extraction, 103 have text identical to the cycle-3 seed. The NCSC "protect your data" page differs only in
whitespace. Snapshot digests and retrieval dates are new.

## Named refusals

- Wikipedia "Hang (computing)", "File system", "Logical volume management", "Disk partitioning", "CPU-bound",
  "Load (computing)", "Web cache" and "Video editing software": `http_429` (rate limit) on every attempt in this
  cycle. Replaced with the man7, MDN, Microsoft and Apple sources above.
- Microsoft Learn `troubleshoot-windows-freeze-issues`: `http_404`. Replaced with the current "Advanced
  troubleshooting for Windows freezes" path.
