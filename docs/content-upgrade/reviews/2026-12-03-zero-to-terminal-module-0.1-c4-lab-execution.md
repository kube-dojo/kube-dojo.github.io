# Lab execution receipt: Zero to Terminal 0.1, "Hands-On Exercise: Check Your Computer's Specs" (cycle 4)

- Page: `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md`
- Page digest: `sha256:caabf4e778a22977066f2def0d4c67c188a4483bbc911b3cba9a9f70f878186c` (as landed on `main` by #4070, commit `fd1fd43524832820f46b5786f02f5ebb781b2b1d`). The commands ran at PR #4070's first head `63eb2f7f666b70873524912f1963ed9b90f56b5d`, whose page bytes are identical to the landed page (same sha256).
- Executor: `claude-opus-5-5` (anthropic), dispatch `turn-kd-16-ztt01d-opus`, run nonce `797b018863ee44bcbdc955df398498b0`, for #2278 and #4058
- Executed: 2026-12-03, 11:25:56Z to 11:25:59Z (`date -u`)
- Scope: the Linux path only. This is a choose-one-path exercise ([closure sequence](../evidence-and-acceptance.md#closure-sequence)).
- Supersedes for this digest: `2026-12-03-zero-to-terminal-module-0.1-c3-lab-execution.md` (bound to `sha256:436b71a4...`) stays as history. Between the two digests the exercise section (lines 380 to 509) changed at line 396 ("Screens can differ by version, and an administrator can hide some of them.") and line 400 (the filesystem and logical-volume sentence). No command and no task instruction changed. This run re-executes the path at the new digest rather than carrying the old result forward.

## Redaction rule

The repository is public. Every machine-specific value (CPU model, core counts, RAM size, disk sizes and use,
filesystem names, OS name and version, process names, hostnames, paths) is written as `<redacted>`. The receipt
proves that each command ran and printed the field the task asks for, not what this machine has. Raw outputs
stayed in the task's scratch directory outside the repository and were not committed.

## Environment

- Class: a GNU/Linux shell session (bash) in an isolated, non-graphical agent workspace. No desktop, so the
  "system settings panel" alternative in Task 1 was not available and was not needed.
- No settings were changed, no software was installed and no load was induced. Every command only reads and
  displays information.
- `iostat` was already installed (`command -v iostat` exited 0), so the page's "if already available" branch applies.
- `top` is interactive. The session has no terminal of its own, so `top` ran unmodified inside a pseudo-terminal
  (`script`), showed its normal full-screen display, and was quit with the `q` key after about 3 seconds.

## Commands, exit status and observed fields

| Page line | Command (exactly as on the page) | Exit | Field the page relies on | Observed |
|---|---|---|---|---|
| 134, 398 | `lscpu` | 0 | processor summary | `Model name: <redacted>`; `Thread(s) per core` and `Core(s) per socket` also printed |
| 137, 398 | `free -h` | 0 | `available` column and swap row (line 103) | header with `buff/cache` and `available`; rows `Mem:` and `Swap:`; values `<redacted>` |
| 140 | `df -h` | 0 | filesystem space and a usage percentage (line 115) | header `Filesystem Size Used Avail Use% Mounted on`; rows `<redacted>` |
| 398 | `df -h /` | 0 | total and free space and the mount point (Task 1) | one row: Size `<redacted>`, Avail `<redacted>`, Use% `<redacted>`, Mounted on `/` |
| 398 | `cat /etc/os-release` | 0 | `PRETTY_NAME`, `VERSION`, `VERSION_ID` | all three keys present; values `<redacted>` |
| 417 | `top` | 0 | CPU and memory summaries and per-process CPU and memory (line 103, Task 3) | summary lines `%Cpu(s): <redacted>`, `MiB Mem :` and `MiB Swap:`; process columns include `%CPU`, `%MEM` and `COMMAND`; processes `<redacted>` |
| 103, 433 | `iostat` | 0 | device input/output statistics | sections `avg-cpu:` (with `%iowait`) and `Device` (with `kB_read/s`); values `<redacted>` |

No command wrote to stderr (0 bytes for each). Every output matched what the page says the command shows.

## Tasks: expected versus observed

| Task | Expected (page) | Observed / answer |
|---|---|---|
| 1. Spec inventory | CPU model, RAM, total and approximate free space with mount point, OS name and version, each recorded or marked unknown | CPU: `<redacted>` (lscpu `Model name`). RAM: `<redacted>` (free -h `Mem:` `total`). Filesystem `/`: `<redacted>` total, `<redacted>` available. OS: `<redacted>` (`PRETTY_NAME`, `VERSION`, `VERSION_ID` all present, none unknown). The physical drive's type and full capacity were not recorded from `df -h /`, as the line-400 guidance says. Pass. |
| 2. RAM versus storage | one sentence for each number and a power-loss prediction | RAM is the `Mem:` `total` from `free -h`, the temporary working memory. Storage is the `Size` and `Avail` of the filesystem containing `/` from `df -h /`, durable file space. If power disappears before saving, the unsaved changes in RAM are at risk; the previously saved file normally stays on storage. Matches the solution guidance (line 412). Pass. |
| 3. Diagnose current pressure | open `top`; name one process with noticeable CPU and one with noticeable memory; suggest CPU or memory pressure or record that the evidence is insufficient; no disk-bound label without I/O evidence | `top` opened. The process with the highest `%CPU` and the one with the highest `%MEM` were `<redacted>`. Conclusion: evidence insufficient. The single `%Cpu(s)` sample showed substantial idle capacity, there was no user-visible symptom to time it against, and one sample cannot show sustained use, so no CPU or memory pressure is claimed (hints at lines 425 to 427). `iostat` without an interval reports averages since boot, not ongoing I/O, so no disk-bound label (lines 420 and 433). Pass. |
| 4. Predict an upgrade | three hypothetical symptoms, each with a confirming observation and a matching action, no cleanup | CPU: a video export stalls other work; confirm with repeated system-wide `%Cpu(s)` near 0 idle during the export; action: reschedule the export. RAM: window switching pauses after many apps open; confirm with low `available` and growing swap use over several samples; action: close memory-heavy apps. Disk space: saves fail with "no space left"; confirm with `df -h PATH` on the failing path; action: move data or expand that filesystem. Nothing was changed. Matches line 460. Pass. |
| 5. (optional) Kubernetes language | rewrite CPU, RAM and disk as capacities; explain node limits | "This machine has compute capacity from its `<redacted>` CPU, memory capacity from `<redacted>` of RAM and storage capacity from a `<redacted>` root filesystem." A Kubernetes node is also a computer with finite CPU, memory and storage. Matches line 473. Pass. |
| 6. Telemetry profiles (synthetic) | leading hypothesis, evidence, action and what to check first, per profile | A: RAM pressure (97% memory, climbing swap, CPU about 20%); check memory pressure or available memory and ongoing paging first; action: close a memory-heavy program. B: CPU contention (system-wide 98% busy across repeated samples, export using most CPU, low memory pressure); check whether per-process figures count per logical CPU; action: pause or reschedule the export. C: filesystem space (root 99% used, "no space left", logs stopped); check `df -h PATH` and `df -i PATH` on the failing path's filesystem; action: move data or expand that filesystem, no deletion. All three match the reveals (lines 487, 493, 499). Pass. |
| Success criteria, transfer check | a different symptom, two causes, a distinguishing observation, and what would change the first hypothesis | Symptom: a web page loads slowly on this machine only. Causes: local memory pressure, or the browser saturating the CPU. Observation: compare repeated `free -h` `available` and `top` `%Cpu(s)` samples while the page loads. If memory stays ample and CPU is near fully busy, the CPU hypothesis replaces the memory one; if other devices are also slow, the network or remote service is more likely (line 298). No repair performed. Pass. |

## Cleanup

Nothing to reset. No setting, file or package changed on the machine. Scratch outputs lived only in the task's
temporary directory, which is deleted when the task settles.

## Not executed (source-checked only)

- macOS commands (`sysctl -n machdep.cpu.brand_string`, `sysctl -n hw.memsize`, `df -h /`), Activity Monitor
  and the System Settings paths.
- Windows PowerShell commands (`Get-CimInstance Win32_Processor`, `Get-CimInstance Win32_ComputerSystem`,
  `Get-PSDrive -PSProvider FileSystem`), Task Manager and the Settings paths.
- The Linux desktop settings panel.

These are other branches of the choose-one-path exercise; no behavior is claimed for them. Their claims are
checked only by the independent source verifier at this digest.
