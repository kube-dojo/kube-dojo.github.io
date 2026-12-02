# Lab execution receipt: Zero to Terminal 0.1, "Hands-On Exercise: Check Your Computer's Specs"

- Page: `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md`
- Page digest: `sha256:954b4c88301175062fcbb3e58a7085451d3524f1b2e1c7ffd95826ddf297f1bd` (unchanged on `main` at `07d2a559825fe84094af4150be308c38770c6e2f`)
- Executor: `claude-opus-5-5` (anthropic), dispatch `turn-kd-12-acc01-opus`, run nonce `12bfcca5930f40cbbcaad55ddf33cffa`, for #2278
- Executed: 2026-12-02, 15:57:02Z to 15:57:27Z (`date -u`)
- Scope: the Linux path only. This is a choose-one-path exercise ([closure sequence](../evidence-and-acceptance.md#closure-sequence)).

## Redaction rule

The repository is public. Every machine-specific value (CPU model, core counts, RAM size, disk sizes and use,
filesystem names, OS name and version, process names, hostnames, paths) is written as `<redacted>`. The receipt
proves that each command ran and printed the field the task asks for, not what this machine has. Raw outputs
stayed in the task's scratch directory outside the repository and were not committed.

## Environment

- Class: a GNU/Linux shell session (bash) in an isolated, non-graphical agent workspace. No desktop, so the
  "system settings panel" alternative in Task 1 was not available and was not needed.
- No settings were changed, no software was installed and no load was induced. Every command is read-only.
- `iostat` was already installed (`command -v iostat` found it), so the page's "if already available" branch applies.
- `top` is interactive. The session has no terminal of its own, so `top` ran unmodified inside a pseudo-terminal
  (`script`), showed its normal full-screen display, and was quit with the `q` key after about 3 seconds.

## Commands, exit status and observed fields

| Page line | Command (exactly as on the page) | Exit | Field the page relies on | Observed |
|---|---|---|---|---|
| 134, 398 | `lscpu` | 0 | processor summary | `Model name: <redacted>`; also `CPU(s)`, `Thread(s) per core`, `Core(s) per socket` printed |
| 137, 398 | `free -h` | 0 | `available` column and swap row (line 103) | header `total used free shared buff/cache available`; rows `Mem:` and `Swap:`; values `<redacted>` with binary unit suffixes (`Gi`/`Mi`) |
| 140 | `df -h` | 0 | filesystem space and a usage percentage (line 115) | header `Filesystem Size Used Avail Use% Mounted on`; rows `<redacted>` |
| 398 | `df -h /` | 0 | total and free space and the mount point (Task 1) | one row: Size `<redacted>`, Avail `<redacted>`, Use% `<redacted>` (a value of the form `N%`), Mounted on `/` |
| 398 | `cat /etc/os-release` | 0 | `PRETTY_NAME`, `VERSION`, `VERSION_ID` | all three keys present; values `<redacted>` |
| 417 | `top` | 0 | CPU and memory summaries and per-process CPU and memory (line 103, Task 3) | summary lines `%Cpu(s): <redacted> us, <redacted> sy, ... id, ... wa, ...`, `MiB Mem :` and `MiB Swap:`; process table columns `PID USER PR NI VIRT RES SHR S %CPU %MEM TIME+ COMMAND` |
| 103, 433 | `iostat` | 0 | device input/output statistics | sections `avg-cpu: %user %nice %system %iowait %steal %idle` and `Device tps kB_read/s kB_wrtn/s kB_dscd/s kB_read kB_wrtn kB_dscd`; values `<redacted>` |

No command wrote to stderr. Every output matched what the page says the command shows.

## Tasks: expected versus observed

| Task | Expected (page) | Observed / answer |
|---|---|---|
| 1. Spec inventory | CPU model, RAM, total and approximate free space with mount point, OS name and version, each recorded or marked unknown | CPU: `<redacted>` (lscpu `Model name`). RAM: `<redacted>` (free -h `Mem:` `total`). Filesystem `/`: `<redacted>` total, `<redacted>` available. OS: `<redacted>` (`PRETTY_NAME`, `VERSION`, `VERSION_ID` all present, none unknown). Pass. |
| 2. RAM versus storage | one sentence for each number and a power-loss prediction | RAM is the `Mem:` `total` from `free -h`, the temporary working memory. Storage is the `Size` and `Avail` of `/` from `df -h /`, durable file space. If power disappears before saving, the unsaved changes in RAM are at risk; the previously saved file normally stays on storage. Matches the page's solution guidance (line 412). Pass. |
| 3. Diagnose current pressure | open `top`; name one process with noticeable CPU and one with noticeable memory; suggest CPU or memory pressure or record that the evidence is insufficient; no disk-bound label without I/O evidence | `top` opened. The process with the highest `%CPU` (nonzero) was `<redacted>`; the process with the highest `%MEM` (nonzero) was `<redacted>`. Conclusion: evidence insufficient. There was one snapshot and no user-visible symptom to time it against, so no CPU or memory pressure is claimed (hints at lines 425-427). `iostat` without an interval reports averages since boot, not ongoing I/O, so no disk-bound label. Matches the page's guidance (lines 420, 433, 447). Pass. |
| 4. Predict an upgrade | three hypothetical symptoms, each with a confirming observation and a matching action, no cleanup | CPU: a video export stalls other work; confirm with repeated system-wide `%Cpu(s)` near 0 idle while the export runs; action: reschedule the export. RAM: window switching pauses after many apps open; confirm with low `available` and growing swap use over several samples; action: close memory-heavy apps. Disk space: updates fail with "no space left"; confirm with `df -h PATH` on the failing path; action: move data or expand that filesystem. Nothing was changed. Matches line 460. Pass. |
| 5. (optional) Kubernetes language | rewrite CPU, RAM and disk as capacities; explain node limits | "This machine has compute capacity from its `<redacted>` CPU, memory capacity from `<redacted>` of RAM and storage capacity from a `<redacted>` root filesystem." A Kubernetes node is also a computer with finite CPU, memory and storage. Matches line 473. Pass. |
| 6. Telemetry profiles (synthetic) | leading hypothesis, evidence, action and what to check first, per profile | A: RAM pressure (97% memory, climbing swap, CPU about 20%); check memory pressure or available memory and ongoing paging first; action: close a memory-heavy program. B: CPU contention (system-wide 98% busy across repeated samples, export using most CPU, low memory pressure); check whether per-process figures are per logical CPU; action: pause or reschedule the export. C: filesystem space on `/` (99% used, "no space left", logs stopped); check `df -h PATH` and `df -i PATH` on the failing path's filesystem; action: move data or expand that filesystem, no deletion. All three match the page's reveals (lines 487, 493, 499). Pass. |
| Success criteria, transfer check | a different symptom, two causes, a distinguishing observation, and what would change the first hypothesis | Symptom: a web page loads slowly on this machine only. Causes: local CPU saturation by another process, or a slow network path. Observation: load the same page from another device on the same network while watching `top`. If the other device is also slow and local CPU is mostly idle, the network hypothesis replaces the CPU one. No repair performed. Pass. |

## Cleanup

Nothing to reset. No setting, file or package changed on the machine. Scratch outputs lived only in the task's
temporary directory, which is deleted when the task settles.

## Not executed (source-checked only)

- macOS commands (`sysctl -n machdep.cpu.brand_string`, `sysctl -n hw.memsize`, `df -h /`), Activity Monitor
  and the System Settings paths.
- Windows PowerShell commands (`Get-CimInstance Win32_Processor`, `Get-CimInstance Win32_ComputerSystem`,
  `Get-PSDrive -PSProvider FileSystem`), Task Manager and the Settings paths.
- The Linux desktop settings panel.

These are other branches of the choose-one-path exercise; no behavior is claimed for them. Their claims were
checked only by the independent source verifier (`2026-12-02-zero-to-terminal-module-0.1-source-verdicts.json`).
No source-acceptance receipt exists, because that verification did not pass. In it, claim Z084 (the macOS
System Settings paths, page line 396) is UNSUPPORTED and belongs to the page-fix residual.
