---
title: "Module 0.4: Services & Logs Demystified"
slug: linux/foundations/everyday-use/module-0.4-services-logs
citations_verified: true
revision_pending: false
sidebar:
  order: 5
lab:
  id: "linux-0.4-services-logs"
  url: "https://killercoda.com/kubedojo/scenario/linux-0.4-services-logs"
  duration: "45-50 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[QUICK]` - Operator practice for Linux services, unit files, and log evidence
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on; Killercoda lab alone is ~45–50 min per frontmatter)
>
> **Prerequisites**:
>
> - **Required**: [Module 0.3: Process & Resource Survival Guide](../module-0.3-processes-resources/), a Linux VM or lab host with `sudo`, systemd, and `journalctl`, plus comfort reading command output under time pressure.
> - **Optional** — Familiarity with Pods, nodes and `kubectl` helps if you want to run the cluster examples. You can answer the log comparison from the examples alone.
>
> The Killercoda lab `linux-0.4-services-logs` provides an Ubuntu host without a cluster. You can complete all the host exercises there without `kubectl`.

## The proxy is down after a certificate rotation

**Simulation.** The edge proxy failed to come back up. Before anyone retries, read these excerpts captured on Ubuntu 24.04 with systemd 255. Match the process number in the first and last excerpts.

**1. What failed?** `systemctl status nginx.service`
```text
Active: failed (Result: exit-code)
Process: 518 ExecStartPre=/usr/sbin/nginx -t -q -g daemon on; master_process on; (code=exited, status=1/FAILURE)
```

**2. Which command was configured?** `systemctl cat nginx.service` shows the file on disk.
```text
ExecStartPre=/usr/sbin/nginx -t -q -g 'daemon on; master_process on;'
ExecStart=/usr/sbin/nginx -g 'daemon on; master_process on;'
```

**3. What did that process report?** `journalctl -u nginx.service --since=-30m --until=now` (long line shortened)
```text
Dec 25 15:23:52 ubuntu nginx[518]: 2026/12/25 15:23:52 [emerg] 518#518: cannot load certificate "/etc/nginx/edge.pem": … No such file or directory …
```

**Name the failed check and the file it needed. Did the main server command run on this attempt?**
<details>
<summary>Check your diagnosis</summary>

Process 518 ran the `ExecStartPre=` check. The [nginx configuration test](https://nginx.org/en/docs/switches.html) (`-t`) tries to open referenced files. It could not find `/etc/nginx/edge.pem`, so [systemd stopped before ExecStart](https://www.freedesktop.org/software/systemd/man/255/systemd.service.html). Save the evidence, check where the rotation put the certificate and correct the path or restore the file. Verify that `nginx -t` passes before starting once and testing a request. Use the same three questions in Task 4.
</details>

## What You'll Be Able to Do

1. **Analyze** a service's current state by connecting `systemctl status`, unit metadata, dependency relationships, cgroups, and recent journal entries. *(Host-only)*
2. **Diagnose** service startup, crash, reload, boot-order, and logging failures with a repeatable flow. *(Host-only)*
3. **Configure** operator-safe unit behavior with `ExecStartPre`, `ExecStart`, `ExecStartPost`, service `Type=`, `Restart=`, `WantedBy=`, and drop-in overrides. *(Host-only)*
4. **Apply** structured journal queries that filter by unit, time range, boot, priority, output format, and journal fields before escalating to syslog or external log agents. *(Host-only)*
5. **Compare** node-level service logs, forwarded host logs, and Kubernetes container logs so you choose `journalctl`, a syslog destination, or `kubectl logs` for the evidence you need.

## Why Services and Logs Matter Together

In Module 0.3 you used a PID to find a running process. Here the daemon never reached its main command. You can still investigate it because systemd, running as PID 1, tracks the service by name and groups its processes in a cgroup. The **service unit** is the object systemd manages, even when it has no running processes. The journal stores messages from the manager as well as output from the processes it launches. ([systemd](https://www.freedesktop.org/software/systemd/man/255/systemd.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/255/systemd-journald.service.html))

Use the unit name to follow one attempt across those sources. A status report shows only a few recent lines. A journal query can recover the earlier error and narrow it to the incident window, even when the process has gone away. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html))

> **To run the examples:** use a disposable machine that boots with systemd. The commands were checked on Ubuntu 24.04 with systemd 255. Most of them inspect `nginx.service`. The exercise also needs `cron`, `curl` and `jq`, and `systemctl edit` needs an editor such as `nano`. Minimal Ubuntu images lack several of these, so install them first:
>
> ```bash
> sudo apt update && sudo apt install -y nginx cron curl jq nano
> ```
>
> Without root, `journalctl` shows system entries only to members of groups such as `adm` or `systemd-journal`; add `sudo` if it prints a hint about missing permissions. Long output opens in a pager; press `q` to leave it, or add `--no-pager`. If you paste whole blocks, run `export SYSTEMD_PAGER=cat` first, because an open pager swallows the lines that follow it. Names such as `payment-worker.service` and `backup.service` are examples to read, not units on your machine.

## Systemd Architecture for Operators

The Linux kernel starts one first userspace process, and on the distributions targeted in this module that process is systemd running as PID 1. PID 1 is special because it is responsible for bringing the system toward a requested target, starting and stopping units, managing dependencies, tracking service processes, and handling unit lifecycle state. When you ask `systemctl` a question, you are asking the service manager for its model of the machine, not merely scanning a process table. ([systemd](https://www.freedesktop.org/software/systemd/man/255/systemd.html), [systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html))

Follow a crash through the diagram. With the default `RestartMode=normal`, an automatic restart passes through `failed` or `inactive`. Only `RestartMode=direct` skips that step on automatic restart. The arrows show the normal path for a daemon with no cleanup hooks. ([systemd.service](https://www.freedesktop.org/software/systemd/man/255/systemd.service.html))

```mermaid
stateDiagram-v2
    [*] --> inactive
    inactive --> activating: start job accepted
    inactive --> inactive: a required unit failed, start job cancelled
    activating --> active: start command succeeded
    activating --> failed: start command failed or timed out
    active --> reloading: reload job when supported
    reloading --> active: reload completed
    active --> deactivating: stop or restart job
    deactivating --> inactive: process stopped cleanly
    active --> failed: crash
    failed --> activating: manual start or permitted retry
    inactive --> activating: permitted retry after clean exit
    failed --> failed: start limit refuses another attempt
    failed --> inactive: systemctl reset-failed
```

`systemctl list-dependencies` is the safe way to start reading the graph before changing it. Dependencies and ordering are separate concepts: `Wants=` and `Requires=` pull units into the transaction with different failure strength, while `After=` and `Before=` order jobs that are already part of the transaction. A unit can require another unit without being ordered after it, and a unit can be ordered after another unit without pulling it in, so a boot-order incident often needs both `systemctl list-dependencies` and `systemctl show -p Wants -p Requires -p After -p Before <unit>`. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

Before you run the next block: if `nginx.service` is enabled but inactive after reboot, which command do you expect to answer “what pulls it into the boot graph,” and which answers “what must finish before it starts”? Write both names, then check.

<details>
<summary>Check your prediction</summary>

`systemctl list-dependencies --reverse` shows which loaded units pull nginx in. `systemctl show -p Wants -p Requires -p After -p Before` separates those relationships from startup order. An unloaded unit can be missing from the reverse list. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html))

</details>

```bash
systemctl list-dependencies nginx.service
systemctl list-dependencies --reverse nginx.service
systemctl show -p Wants -p Requires -p After -p Before nginx.service
systemd-analyze critical-chain nginx.service
```

The `.wants/` and `.requires/` directories are how enablement and package integration become visible on disk. When a unit is enabled for a target, systemd creates a symlink in a directory such as `multi-user.target.wants/`, and the unit manual documents those directories as dependency hooks that avoid editing the target file itself. That is why `systemctl is-enabled` and `systemctl list-dependencies --reverse` are stronger evidence than memory when a service vanishes after reboot. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

Targets are named synchronization points rather than long-running services. A server usually boots toward `multi-user.target`, a graphical host toward `graphical.target`, and emergency workflows toward special targets; target units group other units and establish ordering points. The operator trap is assuming a target behaves like a daemon with a process. It usually does not. It represents a system state and a dependency boundary. ([systemd.target](https://www.freedesktop.org/software/systemd/man/latest/systemd.target.html), [systemd.special](https://www.freedesktop.org/software/systemd/man/latest/systemd.special.html))

| Unit type | What it represents | Operator question it answers | Example command |
|---|---|---|---|
| `.service` | A supervised service process or one-shot action | Which command started, stopped, reloaded, or failed? | `systemctl status ssh.service` |
| `.socket` | A listening socket that can activate a service | Did a connection start the daemon on demand? | `systemctl status systemd-journald.socket` |
| `.timer` | A scheduled activation source | Which scheduled unit runs, and when is the next run? | `systemctl list-timers --all` |
| `.target` | A grouping and ordering point | Which units define this boot or mode boundary? | `systemctl list-dependencies multi-user.target` |
| `.mount` | A mounted filesystem managed as a unit | Did a filesystem dependency block service startup? | `systemctl list-units --type=mount` |
| `.path` | A path watcher that activates another unit | Did a file change trigger the action? | `systemctl list-units --type=path` |
| `.slice` | A resource-management cgroup branch | Which services share this resource boundary? | `systemctl status system.slice` |

Unit types are not naming trivia. They tell you which part of the service manager owns activation, ordering, resource control, or evidence. A socket-activated daemon may look "inactive" until traffic arrives, a timer-backed job may fail only during its scheduled activation, and a mount unit may be the reason a service that works after boot fails during boot. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemd.socket](https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html), [systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html), [systemd.path](https://www.freedesktop.org/software/systemd/man/latest/systemd.path.html), [systemd.slice](https://www.freedesktop.org/software/systemd/man/latest/systemd.slice.html))

### Reading the Transaction Graph Under Pressure

When systemd starts or stops a unit, it builds a transaction. That transaction contains jobs for the requested unit and for units pulled in by dependencies. It then checks ordering rules, conflicts, and job validity before the change happens. This is why a single `start` command can produce messages about several units. The manager is resolving a graph, not launching one process in isolation. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

Suppose a worker uses `Requires=db.service`. Starting the worker pulls in the database. Add `After=db.service` and a failed database start blocks the worker’s start. With or without `After=`, explicitly stopping the database stops the worker too. If the database exits on its own, the worker can stay up. Use `BindsTo=` with `After=` when the worker must never remain active without the database. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html))

`After=` alone pulls in nothing. When both units start, the database starts first. When both stop, the worker stops first. `Before=` expresses the opposite order. Choose `Wants=` if the worker can start even when the database fails to start, `Requisite=` if the database must already be active, or `PartOf=` to propagate stop and restart jobs from another unit. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html))

Use the graph to explain surprising status output. A service can be inactive because its socket is the active unit. A maintenance script can be inactive because a successful `oneshot` command already finished. A service can fail because a mount unit failed earlier. A target can be active without owning a process. The process table alone does not show those relationships. The unit graph does. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemd.target](https://www.freedesktop.org/software/systemd/man/latest/systemd.target.html))

Service names also hide implicit units. If `/var/log` is a separate mount, its unit is `var-log.mount`. A swap device maps to a swap unit. A device can appear as a device unit. A slice represents a cgroup branch for resource control. During incidents, these non-service units matter because applications often depend on filesystems, sockets, timers, and resource boundaries. If the dependency is not a process, `ps` cannot show it. `systemctl status` and `systemctl list-dependencies` can. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemd.slice](https://www.freedesktop.org/software/systemd/man/latest/systemd.slice.html))

The safest graph check starts broad, then narrows. First ask which unit wanted the service with `systemctl list-dependencies --reverse`. Then ask what the service wants with `systemctl list-dependencies`. After that, inspect the exact properties with `systemctl show`. The three views catch different mistakes. The reverse graph finds unexpected owners. The forward graph finds missing dependencies. The property view distinguishes pull-in relationships from ordering relationships. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

Before stopping a shared service, check who depends on it. `list-dependencies --reverse` covers only loaded units. Check installed unit files and drop-ins for additional dependencies and ask which applications use the service directly. A client on another host can lose its database connection without appearing anywhere in the local graph. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html), [systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html))

### Unit-Type Semantics in Real Incidents

The unit suffix often tells you the first command to run. For a `.service`, inspect lifecycle and process state. For a `.socket`, inspect listeners and activation. For a `.timer`, inspect the next and last trigger. For a `.mount`, inspect filesystem readiness and ordering. For a `.slice`, inspect resource ownership rather than application health. This small habit prevents false conclusions during noisy incidents. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [systemd.socket](https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html), [systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html))

A socket-activated service is a common example. The service may show inactive because no connection has arrived. The socket unit may still be active and listening. Ubuntu 24.04 runs its SSH server this way: before the first connection after boot, `ssh.service` is `inactive (dead)` while `ssh.socket` listens on port 22. Restarting the service can do nothing useful if the socket owns the listener. The correct first pass is `systemctl status name.socket name.service`. Then read the journal for both units in the same time window. ([systemd.socket](https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

A timer-backed job has a different shape. After a successful run the service is inactive again, which is normal. After a failed run it stays `failed` until the next run or `systemctl reset-failed`. The timer remains the scheduler. On Ubuntu, for example, `apt-daily-upgrade.timer` triggers `apt-daily-upgrade.service`, which installs package updates. ([Ubuntu automatic updates](https://documentation.ubuntu.com/server/how-to/software/automatic-updates/)) `systemctl status backup.service` shows how the last run ended, while `systemctl list-timers --all` shows when the next attempt will run. For scheduled jobs, inspect both the timer and the service. The timer owns cadence. The service owns execution. ([systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

Mount and path units also change triage. A service that fails at boot may be healthy after login because the filesystem later appears. A path-triggered unit may run only after a file change, so inactivity can be normal. A slice can show resource grouping for many services, but it does not prove any one application is healthy. The operator move is to match the unit type to the evidence type before making a change. ([systemd.mount](https://www.freedesktop.org/software/systemd/man/latest/systemd.mount.html), [systemd.path](https://www.freedesktop.org/software/systemd/man/latest/systemd.path.html), [systemd.slice](https://www.freedesktop.org/software/systemd/man/latest/systemd.slice.html))

## Unit File Anatomy

Read the files before editing them. `systemctl cat <unit>` shows the unit file and drop-ins on disk. A local replacement can hide a vendor file, and unsynchronized edits can differ from the properties the manager reports with `systemctl show`. Use `systemctl edit <unit>` for local drop-ins so package upgrades can still update the original unit. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html))

```ini
[Unit]
Description=Example payment worker
Documentation=man:payment-worker(8)
Wants=network-online.target
After=network-online.target postgresql.service

[Service]
Type=notify
ExecStartPre=/usr/bin/test -r /etc/payment-worker/config.yaml
ExecStart=/usr/local/bin/payment-worker --config /etc/payment-worker/config.yaml
ExecStartPost=/usr/bin/logger -t payment-worker "service entered start path"
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=10s
TimeoutStartSec=90s

[Install]
WantedBy=multi-user.target
```

The `[Unit]` section describes identity, documentation, dependencies, and ordering. The `[Service]` section describes how systemd starts, reloads, stops, tracks, times out, and restarts the process. The `[Install]` section is not used during normal runtime; it tells `systemctl enable` which symlinks to create when the unit is installed into a target or alias relationship. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

`ExecStartPre=` is for checks or setup that must finish before the main process starts, `ExecStart=` is the command that defines the service's start action, and `ExecStartPost=` runs after the start command is considered complete. A pre-start validation failure is often a good failure because it prevents a bad configuration from becoming a live process. A post-start hook should be treated carefully because it can make the unit's activation look failed even when the main daemon launched. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

| Service type | When systemd considers the service started | Best operator fit | Common failure clue |
|---|---|---|---|
| `simple` | As soon as systemd has forked the process, before the program itself runs | Foreground daemons that do not signal readiness | `systemctl start` reports success even when the binary is missing |
| `exec` | After the executable was successfully invoked | Safer foreground services where missing binaries should fail clearly | Bad path or permission fails at start boundary |
| `forking` | After the parent exits and a child continues | Legacy daemons that self-daemonize | Wrong PID file or parent exits before child is ready |
| `oneshot` | After all configured commands complete | Setup, migration, or maintenance tasks | Unit is inactive after success unless `RemainAfterExit=yes` |
| `notify` | After the service sends readiness through `sd_notify` | Modern daemons that can report readiness precisely | Service starts but never sends READY before timeout |
| `dbus` | After the configured bus name appears | D-Bus activated services | Bus name never acquired |
| `idle` | Delayed until other jobs are dispatched | Low-priority console-noise reduction | Misused for real dependency ordering |

For `Type=notify`, the daemon must report `READY=1`, usually through `sd_notify`. If it keeps running without doing so, the start job times out and the unit fails.

Choose the service type from the program's readiness behavior, not from preference. A `simple` service can be healthy for a process that starts quickly and handles its own readiness, but a payment API or node agent that needs initialization should expose readiness with `Type=notify` or a service-specific mechanism when supported. A legacy daemon that double-forks belongs under `Type=forking` only if systemd can still identify the main process reliably. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

The service type is where many "it started, but it is not ready" outages begin. With `Type=simple`, systemd considers the service started almost immediately. That may be acceptable for a local cache. It is risky for an API that must open databases, warm schemas, or load certificates before traffic arrives. With `Type=notify`, the daemon can report readiness after its own checks pass. The unit state then tracks application readiness more closely. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

Do not use dependency ordering as a fake readiness check. `After=postgresql.service` only waits for PostgreSQL's start job, not for every schema, migration, or application-level dependency. If the worker needs a specific database table, make the worker validate that condition. Put the validation in the application, or use a small `ExecStartPre=` command when the check is safe and deterministic. That makes the failure explicit in the unit journal. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))

`ExecStartPre=` should fail loudly when the main process would only fail later. A missing config file, unreadable certificate, or unavailable required directory is a good pre-start failure. A long network wait is usually a bad pre-start failure because it can block boot and hide the real owner. Keep pre-start commands short. Make their messages clear. Then `systemctl status` shows the check that failed before the daemon launched. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

`ExecStartPost=` needs even more care. It runs after the start action is considered complete, yet it still belongs to the service activation path. A broken notification command can make a successful daemon look failed. A slow post-start migration can keep the unit activating long after the main process is present. When a status output says the main process exists but the unit failed, inspect every `ExecStart*` command. The journal usually names the command that returned the failing status. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

Restart policy should match the failure domain. A stateless web worker often benefits from `Restart=on-failure`. A schema migration usually should not restart forever. If a unit sets `WatchdogSec=` but the daemon never sends watchdog notifications, `Restart=on-watchdog` restarts a healthy process again and again. A restart policy is part of the operational design, not a decoration. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

A start limit stops a crash loop. `StartLimitIntervalSec=` and `StartLimitBurst=` say how many starts are allowed in an interval; after that, systemd leaves the unit `failed`. Both belong in `[Unit]`, not in `[Service]`, although they act together with `Restart=`:

```ini
[Unit]
StartLimitIntervalSec=60
StartLimitBurst=3

[Service]
Restart=on-failure
RestartSec=2s
```

Under `[Service]`, `StartLimitIntervalSec=` is ignored. On Ubuntu 26.04, `verify` reports `Unknown key 'StartLimitIntervalSec' in section [Service], ignoring.` The burst value is still accepted there. The interval falls back to the manager setting, normally 10 seconds. With that default and `RestartSec=5s`, a fourth start never falls within the same 10 seconds, so the loop continues. `systemctl show -p StartLimitIntervalUSec -p StartLimitBurst <unit>` shows the values in force. The limit counts manual starts too, so after a repair you may need `systemctl reset-failed <unit>`. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [systemd-system.conf](https://www.freedesktop.org/software/systemd/man/latest/systemd-system.conf.html))

When you inherit a unit, inspect the exit contract before changing restarts. `SuccessExitStatus=` can make selected nonzero exits count as clean. `RestartPreventExitStatus=` can block restarts for specific exit codes. `RestartForceExitStatus=` can force restarts for others. These settings are useful for precise programs. They are also easy to miss during triage. `systemctl show -p SuccessExitStatus -p RestartPreventExitStatus -p RestartForceExitStatus <unit>` makes them visible. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

For a daemon, `Restart=always` covers clean and unclean exits. `Type=oneshot` rejects both `always` and `on-success`. No restart policy overrides `systemctl stop`. For the other choices, ask which failures are safe to retry. A timeout counts for `on-abnormal`, for example, while a program returning exit code 1 normally needs `on-failure` to retry. ([systemd.service](https://www.freedesktop.org/software/systemd/man/255/systemd.service.html))

| Restart policy | Use when | Avoid when | First triage command |
|---|---|---|---|
| `no` | A one-shot task should leave success or failure visible | A long-running daemon must self-heal after crashes | `systemctl status <unit>` |
| `on-failure` | Availability matters and failed exits are safe to retry | Repeated failure can corrupt state or flood dependencies | `journalctl -u <unit> -p warning` (warning and more severe; syslog `warning=4`, `err=3`, `crit=2`, `alert=1`, `emerg=0`) |
| `on-abnormal` | You only want signal, timeout, or watchdog-style recovery | Normal nonzero exits should also recover | `systemctl show -p NRestarts <unit>` |
| `on-abort` | A signal abort should be treated as crash recovery | Exit-code failures also need restart | `coredumpctl list COREDUMP_UNIT=<unit>` |
| `on-watchdog` | The daemon participates in watchdog health checks | The daemon cannot send watchdog notifications | `journalctl -u <unit> -g watchdog` |
| `always` | The process is a resilient worker whose exit is never desired | A clean exit means the work is done, or a bad config should stay down for investigation | `systemctl reset-failed <unit>` only after notes |

`coredumpctl` needs a match that contains `=` to select a unit; a bare name is compared with the program name instead. It finds only dumps that `systemd-coredump` collected. Ubuntu packages that collector separately and hands crashes to Apport by default, so install it before the crash you want to study. ([coredumpctl](https://www.freedesktop.org/software/systemd/man/latest/coredumpctl.html))

After editing a file by hand, run `systemd-analyze verify` to catch syntax and dependency mistakes, then `systemctl daemon-reload` to make the manager reread the files. Compare the drop-in on disk with the property the manager now reports. Reloading the manager alone does not restart the daemon. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [systemd-analyze](https://www.freedesktop.org/software/systemd/man/255/systemd-analyze.html))

Try a named drop-in on nginx on a disposable machine. Never run `systemctl revert` where other local overrides may exist, because `revert` deletes every local drop-in and replacement file for the unit. The first command opens an editor only if the practice drop-in is absent. Between the two comment markers, add `# KubeDojo 0.4 practice`, `[Service]`, and `Restart=on-failure`, then save and leave the editor:

```bash
[ -e /etc/systemd/system/nginx.service.d/99-kubedojo-practice.conf ] && echo 'STOP: drop-in exists' || sudo systemctl edit --drop-in=99-kubedojo-practice nginx.service
```

Check that systemd uses your drop-in:

```bash
sudo systemctl daemon-reload
systemd-analyze verify nginx.service
systemctl cat nginx.service
systemctl show -p Type -p Restart -p ExecStart nginx.service
```

On Ubuntu 26.04, `verify` can also report that `CPUAccounting=` is ignored in packaged units such as `xfsprogs` or `walinuxagent.service`. Read the unit name on each diagnostic to see whether it is about your unit.

Then remove it again:

```bash
if [ -f /etc/systemd/system/nginx.service.d/99-kubedojo-practice.conf ] && [ ! -L /etc/systemd/system/nginx.service.d/99-kubedojo-practice.conf ] && grep -qxF '# KubeDojo 0.4 practice' /etc/systemd/system/nginx.service.d/99-kubedojo-practice.conf; then
  sudo rm -- /etc/systemd/system/nginx.service.d/99-kubedojo-practice.conf && sudo rmdir --ignore-fail-on-non-empty /etc/systemd/system/nginx.service.d && sudo systemctl daemon-reload
fi
```

`systemctl edit` reloads the manager by itself when you save; the explicit `daemon-reload` is the habit you need after changing a file any other way.

## Operator Triage Flow

Use the same three questions as for the certificate outage. What failed? Which command was configured? What did it report? The last two commands below widen the search if startup was slow or several services failed together. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html))

```bash
UNIT=nginx.service
systemctl status "$UNIT"
systemctl cat "$UNIT"
journalctl -u "$UNIT" --since=-1h --until=now
systemd-analyze blame | head -20
systemctl --failed
```

Use `status` for the state, main PID and cgroup, `cat` for the files on disk and `journalctl -u` for the sequence of events. If the command in `status` differs from the file, check the manager’s properties with `show` before reloading anything. `systemd-analyze blame` measures time spent activating. It omits time waiting in the job queue and can miss delays in `Type=simple` services. Compare the journal timestamps and `critical-chain` before blaming the first unit in the list. `systemctl --failed` lists other failed units. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [systemd-analyze](https://www.freedesktop.org/software/systemd/man/255/systemd-analyze.html))

```bash
journalctl -u nginx.service --since "2026-05-21 08:00" --until "2026-05-21 09:00"
journalctl -u nginx.service -b -p warning
journalctl -u nginx.service --since=-1h --until=now -o json | jq -r '.PRIORITY, .MESSAGE'
systemctl show -p MainPID -p ExecMainStatus -p NRestarts nginx.service

# Match on fields: only what PID 1 recorded about this unit
journalctl _PID=1 UNIT=nginx.service --since=-1h
```

Replace the dates with your incident window. `-- No entries --` means no accessible records matched. Widen the time range and remove the priority filter. Check the unit, boot and your permissions. Then check where `StandardOutput=` and `StandardError=` send messages. Even if the service wrote to the journal, rate limiting can drop messages and retention can remove old records. ([journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html), [systemd.exec](https://www.freedesktop.org/software/systemd/man/255/systemd.exec.html), [journald.conf](https://www.freedesktop.org/software/systemd/man/255/journald.conf.html))

Branch only after the first pass. If status shows `failed` and the journal shows `ExecStartPre` failed, validate configuration before restarting. If the unit is enabled but inactive after boot, inspect install links and dependencies. If the service is active but the application is unavailable, move to ports, sockets, application health checks, and upstream dependencies. If the unit crash loops under `Restart=always`, preserve journal evidence before resetting failures or changing policy. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

The restart-versus-reload decision deserves a written reason. `restart` stops and starts the service, while `reload` runs the unit's reload action if it exists; `reload-or-restart` asks systemd to reload when possible and restart otherwise. For web servers and proxies with active connections, a reload often applies configuration with less disruption, but support depends on the daemon and the unit's `ExecReload=`. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

```bash
systemctl show -p ExecReload nginx.service
sudo systemctl reload nginx.service
sudo systemctl reload-or-restart nginx.service
sudo systemctl try-restart nginx.service
```

### Worked Outage: Crash Loop With Evidence Loss Risk

**Hypothetical scenario:** A crash loop is noisy under `Restart=always`.

Pause: what do you preserve before changing restart policy, and how do you choose the first failure over the last journal line?

<details>
<summary>Check your crash-loop plan</summary>

Preserve evidence first: `systemctl status`, `systemctl show -p NRestarts -p ExecMainStatus -p ExecMainCode`, and `journalctl -u api.service --since=-15m -o short-iso`. Export the window before policy changes — volatile journals can lose early messages. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

Resolve from the first failure (address in use → sockets; permission denied → user/files; parse failed → offline validate). Then stop the loop, fix, `daemon-reload` if needed, start once, and verify the journal from the fix time forward. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

</details>

## Journald as Structured Evidence

The journal is not just a text file with timestamps. Journal entries carry fields such as `MESSAGE`, `PRIORITY`, `_SYSTEMD_UNIT`, `_PID`, `_UID`, `_GID`, `_HOSTNAME`, `_BOOT_ID`, `_TRANSPORT`, `SYSLOG_IDENTIFIER`, and many others documented in the journal-fields manual. This is why `journalctl -o json` is valuable: a receiver or an operator can filter on fields instead of parsing human-formatted text. ([Journal Fields](https://www.freedesktop.org/software/systemd/man/latest/systemd.journal-fields.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

```mermaid
flowchart LR
    P[Service process] -->|stdout and stderr| J[systemd-journald]
    S[syslog API or /dev/log] --> J
    K[Kernel messages] --> J
    J -->|volatile store| R[/run/log/journal/]
    J -->|persistent store| V[/var/log/journal/]
    J -->|journalctl filters and JSON| O[Operator evidence]
    J -->|ForwardToSyslog| X[rsyslog or syslog daemon]
    J -->|journal upload| U[remote journal receiver]
    J -->|agent reads journal| A[Vector, Fluent Bit, or Alloy to Loki/Elasticsearch/etc.]
    X --> D[Durable log storage]
    U --> D
    A --> D
```

A service restart and a machine reboot have different consequences. Restarting a service leaves its earlier journal records available until they expire or are removed. A reboot clears the volatile journal in `/run/log/journal`. With `Storage=persistent`, journald prefers `/var/log/journal` and falls back to runtime storage early in boot or when the disk is unavailable. `auto` uses persistent storage if that directory exists. `volatile` uses only runtime storage and `none` keeps no local journal. Forwarded copies may survive independently. ([journald.conf](https://www.freedesktop.org/software/systemd/man/255/journald.conf.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/255/systemd-journald.service.html))

Read `--list-boots` before choosing a boot. On the local machine `-b` selects this boot. Use `-b -1` for the preceding recorded boot only if its dates match the incident. The last line below illustrates that lookup for SSH. ([journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html))

```bash
journalctl --disk-usage
journalctl --list-boots
journalctl -b -1 -u ssh.service
```

On a new machine or one using volatile storage, expect no previous boot. If the failure happened as this machine came up, look in **this** boot even if the previous one is available. If the relevant boot is missing, check the forwarded copy before drawing conclusions.

Do not treat vacuum commands as harmless cleanup during an investigation. They delete archived journal files beyond the requested boundary, which may be correct for disk pressure but wrong for evidence preservation. First export the relevant range with `journalctl -u <unit> --since ... --until ... -o json` or `journalctl --output=export` if another system needs native journal import. Then vacuum only the data you can afford to remove. ([journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html), [journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html))

```bash
# Practice on an isolated directory; omit --directory only after exporting host evidence.
( jdir=$(mktemp -d /var/tmp/journal-vacuum.XXXXXX) || exit 1
  case "$jdir" in /var/tmp/journal-vacuum.??????) [ -d "$jdir" ] && [ ! -L "$jdir" ] || exit 1 ;; *) exit 1 ;; esac
  trap 'rm -rf -- "$jdir"' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
  journalctl --directory="$jdir" --vacuum-time=14d && journalctl --directory="$jdir" --vacuum-size=2G )
```

Start with the full interval. A stack trace can vanish when you add `-p warning` because stdout and stderr routed to the journal default to `info`. The unit can change `SyslogLevel=` and a line’s priority prefix can override it unless `SyslogLevelPrefix=no`. Compare fields such as `PRIORITY`, `_SYSTEMD_UNIT`, `_PID` and `_BOOT_ID` before filtering. The word “error” inside `MESSAGE` alone sets no priority. ([systemd.exec](https://www.freedesktop.org/software/systemd/man/255/systemd.exec.html), [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html), [systemd.journal-fields](https://www.freedesktop.org/software/systemd/man/255/systemd.journal-fields.html))

## Forwarding and Durable Storage

Local journals are excellent for first response, but they are not the same as centralized retention. There are two ways to get journal messages into a syslog daemon. Journald can forward them to a syslog socket, which `ForwardToSyslog=yes` in `/etc/systemd/journald.conf` or a drop-in switches on. Or the syslog daemon can read the journal files itself, as rsyslog does with its [`imjournal` module](https://www.rsyslog.com/doc/configuration/modules/imjournal.html); then `ForwardToSyslog=` plays no part, and journald must store its data. Check which one your distribution uses before you change a setting: `systemd-analyze cat-config systemd/journald.conf` prints the main file and every drop-in. Ubuntu 24.04, for example, ships a drop-in with `ForwardToSyslog=yes`, and that is how `rsyslog` receives what it writes to `/var/log/syslog`. The POSIX syslog interface remains a classic logging boundary, but the operator question is where the durable copy lives and which fields survive the hop. ([journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/latest/systemd-journald.service.html), [syslog(3)](https://man7.org/linux/man-pages/man3/syslog.3.html), [Red Hat: Managing systemd](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/managing-systemd_configuring-basic-system-settings))

Remote journal transport is another option when you want systemd-native fields across hosts. `systemd-journal-upload` sends journal events to a remote endpoint, and the systemd manuals document the upload service alongside journal remote components. This keeps journal semantics closer to the source than plain text syslog, but it still requires an intentional receiver, authentication design, retention policy, and failure monitoring. ([systemd-journal-upload.service](https://www.freedesktop.org/software/systemd/man/latest/systemd-journal-upload.service.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

The classic journald-to-rsyslog path is still common on enterprise hosts. Journald receives stdout, stderr, kernel, syslog, and native journal messages. Through either route, a syslog daemon can receive the messages and apply mature routing rules. Rsyslog can write local files, send over the network, and integrate with existing compliance tooling. The tradeoff is field fidelity. Plain syslog lines can lose structured journal fields unless the pipeline preserves them deliberately. ([journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html), [syslog(3)](https://man7.org/linux/man-pages/man3/syslog.3.html), [Red Hat: Managing systemd](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/managing-systemd_configuring-basic-system-settings))

The journald-to-agent path is more flexible for modern observability stacks. Vector's `journald` source and Fluent Bit's `systemd` input can read journal entries, attach labels, transform fields, and send to many destinations. Grafana Alloy can scrape system journal entries for Loki-style pipelines. These agents can preserve `_SYSTEMD_UNIT`, priority, host, and boot fields when configured well. They can also drop fields, relabel units poorly, or back up under load when configured poorly. Test the mapping before the incident. ([Vector journald source](https://vector.dev/docs/reference/configuration/sources/journald/), [Fluent Bit systemd input](https://docs.fluentbit.io/manual/pipeline/inputs/systemd), [Grafana Alloy Linux monitoring](https://grafana.com/docs/grafana-cloud/send-data/alloy/monitor/monitor-linux/))

Use a simple comparison before choosing a path.

| Forwarding pattern | Strong fit | Main risk | Evidence check |
|---|---|---|---|
| Journald to rsyslog | Sites with mature syslog routing, local file policy, or compliance archives | Structured fields may become formatted text | Can the central record keep unit, host, priority, and boot identity? |
| Journald to Vector, Fluent Bit, or Alloy | Cloud-native log pipelines with labels, transforms, and many outputs | Agent backpressure or field mapping can hide host evidence | Can a query filter by `_SYSTEMD_UNIT` after ingestion? |
| Journald to journal-remote | Teams that want systemd-native journal semantics off host | Receiver, transport security, and retention need explicit operation | Can `journalctl` or an equivalent reader query the remote copy by field? |

Forwarding also changes failure handling. If rsyslog is down, journald may still have local data. If the agent is down, the host journal may be the only source until the agent recovers. If the remote receiver is down, upload queues and retry behavior must be monitored. Always define the local retention window separately from the central retention window. A central outage should not erase the only local witness after one reboot. ([journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/latest/systemd-journald.service.html))

When forwarding, preserve the unit boundary. A central store that keeps `unit=nginx.service`, `_HOSTNAME`, boot ID, priority, and timestamp can answer operator questions quickly. A central store that only keeps formatted message text may force responders back onto the host during the incident, which fails if the host is gone, rebooted, or under disk pressure. ([Journal Fields](https://www.freedesktop.org/software/systemd/man/latest/systemd.journal-fields.html), [Vector journald source](https://vector.dev/docs/reference/configuration/sources/journald/), [Grafana Alloy Linux monitoring](https://grafana.com/docs/grafana-cloud/send-data/alloy/monitor/monitor-linux/))

## Containers, Kubelet, and Node Logs

> **Host-only vs cluster fork:** This section uses `kubectl` and needs a running Kubernetes cluster. Pick your path before running anything:
>
> - **Killercoda lab / local Linux host:** The linked lab `linux-0.4-services-logs` is an Ubuntu host scenario without a cluster. Complete the systemd/journal exercise there and read this section as a worked example — nothing here is required for the host path.
> - **Optional cluster path:** If you have a local [`kind`](https://kind.sigs.k8s.io/) cluster or an existing cluster with `kubectl` access, run the commands below live on it.
> - **Skip-as-read:** Without a cluster, read the commands and outputs as illustrative examples; pod names, timestamps, and journal contents below are illustrative, and a live cluster will differ.

Container logging changes the first command, not the evidence discipline. Kubernetes documentation describes containerized applications writing logs to stdout and stderr, the node logging agent or runtime making those logs available, and `kubectl logs` retrieving the current or previous container log stream. That means application container output belongs first to `kubectl logs`, while node services such as `kubelet`, `containerd`, CRI-O, CNI helpers, and host log agents often belong first to `journalctl -u <unit>`. ([Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [kubectl logs](https://v1-35.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/))

```bash
# Application output, from anywhere with cluster access.
# This assumes a Deployment "api" in the namespace "payments".
kubectl logs -n payments deploy/api --since=30m
kubectl logs -n payments deploy/api --previous

# Node services, on the node itself
journalctl -u kubelet --since=-30m -p info
journalctl -u containerd --since=-30m
```

`--previous` works only after a container has restarted. Otherwise `kubectl` answers that the previous terminated container was not found.

Use the layer that owns the failure. If a Pod's application is throwing exceptions, `kubectl logs` gives the container stream. If the kubelet cannot create sandboxes, mount volumes, rotate container logs, or report node readiness, `journalctl -u kubelet` is the node-agent evidence. If a container runtime is unhealthy, `journalctl -u containerd` or the runtime's service name is usually closer to root cause than the Pod log. ([Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

The difference matters during node incidents. `kubectl logs` may fail when the kubelet is down or the node cannot serve the log request, while the local journal may still contain the kubelet error that explains the failure. Conversely, a healthy kubelet journal does not mean the application wrote useful stdout or stderr. Keep both paths in the runbook and record which one supplied the evidence. ([kubectl logs](https://v1-35.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/))

This split matters when a Pod is `CrashLoopBackOff`. The previous container log may show the application exception. `kubectl describe pod` may show the restart reason and events. The kubelet journal may only show that it restarted the container according to policy. That is normal. Do not turn a clean kubelet journal into a node diagnosis. Start with `kubectl logs --previous`, then move outward only when the workload evidence points to node involvement. ([kubectl logs](https://v1-35.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/))

The opposite pattern is just as common. If every Pod on a node cannot start, the application logs may be empty because containers never reached user code. The kubelet journal may show image pull failures, sandbox creation failures, volume mount errors, or runtime connection errors. The container runtime journal may show a lower-level storage or shim problem. In that case, `kubectl logs` is the wrong first evidence source. The node services own the failure. ([Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

Log rotation also differs by layer. Kubernetes manages container log files on the node according to kubelet behavior and node configuration. Journald manages its own storage under runtime or persistent journal directories. A central log agent may read one path, both paths, or neither path correctly. During a retention review, verify which source feeds the central store. Then test a restarted container, a kubelet restart, and a reboot. Those three events expose most incorrect assumptions about node logging. ([Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html))

A useful node runbook states the evidence boundary in one line. For application stdout and stderr, use `kubectl logs` and include `--previous` during restarts. For kubelet decisions, use `journalctl -u kubelet` with the same time window. For runtime failures, use the runtime service journal. For host log forwarding, inspect the log agent unit and its destination. That boundary keeps responders from arguing about tools while the outage clock is running. ([kubectl logs](https://v1-35.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

## Common Operator Tasks

Use graceful reload before restart when the daemon and unit support it and the service carries live traffic. The evidence path is `systemctl show -p ExecReload <unit>`, then `systemctl reload <unit>`, then a journal query for reload messages. If there is no reload path, `reload-or-restart` expresses the fallback clearly, but you should still note that a restart may drop connections or reset in-memory state depending on the daemon. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

Use transient units for one-shot debugging when the command should be supervised, logged, and cleaned up. `systemd-run` can create transient service and scope units, set properties, collect unit state after exit, and route output into the journal. That is safer than a mystery shell background job because the debug action gets a unit name, logs, resource properties, and a lifecycle visible to the next operator. ([systemd-run](https://www.freedesktop.org/software/systemd/man/latest/systemd-run.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))

```bash
sudo systemd-run --unit=debug-dns --wait --collect \
  /usr/bin/bash -c 'date; getent ahosts example.com'

journalctl -u debug-dns.service
```

`--wait` waits for completion and prints the result, exit status and runtime. `--collect` lets systemd unload the finished unit even on failure. By then `systemctl status` may say `Unit debug-dns.service could not be found.` Look for the `date` line in the journal to distinguish captured runs that are still retained. ([systemd-run](https://www.freedesktop.org/software/systemd/man/255/systemd-run.html), [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html))

A user manager supervises one user’s services, such as a developer’s background jobs. `--user` selects that manager for service control. With lingering enabled, the user manager starts at boot and stays around after logout. Use a system unit when a job needs system-wide dependencies or host privileges. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html), [loginctl](https://www.freedesktop.org/software/systemd/man/255/loginctl.html))

```bash
# A stand-in for a developer tool: a user service that sleeps for a minute
systemd-run --user --unit=my-dev-agent sleep 60

systemctl --user list-units --type=service
systemctl --user status my-dev-agent.service
journalctl --user -u my-dev-agent.service --since=today
```

Run the first three commands as the intended user with access to that user’s manager and bus. A login session normally provides this access. A cron job or `sudo` may lack it even with lingering enabled. `journalctl --user` reads stored records separately and requires persistent logging. ([systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html), [loginctl](https://www.freedesktop.org/software/systemd/man/255/loginctl.html))

Socket activation is useful when demand should start the service. A `.socket` unit owns the listening socket, and the service starts when a connection arrives, which can reduce idle footprint and make dependencies implicit. The operator caution is that a service may be intentionally inactive until traffic arrives, so check both the socket unit and service unit before calling it down. ([systemd.socket](https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html), [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html))

## Boot Policy, Masking, and Presets

Current state and boot policy are separate decisions. `systemctl start` and `systemctl stop` affect the unit now, while `systemctl enable` and `systemctl disable` affect how the unit is pulled into future boot targets through install-time symlinks. `systemctl enable --now` is explicit when both decisions should change together, and `systemctl disable --now` is explicit when a service should stop now and stay out of the next normal boot. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))

```bash
systemctl is-active nginx.service
systemctl is-enabled nginx.service
if systemctl is-active --quiet nginx.service && systemctl is-enabled --quiet nginx.service; then
  sudo systemctl disable --now nginx.service && sudo systemctl enable --now nginx.service
fi
```

Do not confuse `disabled`, `static`, and `masked`. A disabled unit has no enablement symlink but can still be started manually or pulled in by another dependency. A static unit has no install section for normal enablement and is usually activated by another unit. A masked unit is linked to `/dev/null`, so systemd refuses activation even when a user or dependency tries to start it. Mask only when the operating intent is "this must not start." ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))

```bash
systemctl list-unit-files --type=service | sed -n '1,25p'

if [ "$(systemctl is-enabled nginx.service 2>/dev/null)" != masked ] && sudo systemctl mask nginx.service; then
  systemctl is-active nginx.service; sudo systemctl restart nginx.service || true; sudo systemctl unmask nginx.service
fi
```

Masking does not stop a running service: `is-active` still says `active`. The `restart` is refused with `Unit nginx.service is masked.` Add `--now` to the mask command when the service must also stop. A unit file that you placed in `/etc/systemd/system` yourself cannot be masked there, because the link needs the same path; stop and disable that unit instead.

Presets are distribution or site policy, not the same as an operator's immediate incident decision. Packages and images can ship preset rules that define whether units should be enabled by default, and `systemctl preset` applies that policy. During triage, record whether you used `enable`, `disable`, `mask`, or `preset` because those commands express different intent and leave different evidence for the next boot. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [Red Hat: Managing systemd](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/managing-systemd_configuring-basic-system-settings))

| Boot command | Current process impact | Future boot impact | Operator intent |
|---|---|---|---|
| `start` | Starts now | No direct change | Test or restore current availability |
| `enable` | No direct start unless `--now` is used | Adds install symlink policy | Return after reboot |
| `disable` | No direct stop unless `--now` is used | Removes install symlink policy | Do not return by default |
| `mask` | No stop unless `--now` is used; blocks every new start | Prevents activation until unmasked | Block a dangerous or replaced unit |
| `preset` | None; `--now` has no effect here | Enables or disables by distribution or site default | Reconcile package policy after install |

Before closing a service incident, write down both the current state and the next-boot policy. That one sentence prevents the classic failure where a manually restored daemon disappears during the next kernel patch reboot. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

## Triage Drills

**Simulation.** The payment worker failed during this boot. Its journal shows a missing configuration file. A moment later the mount containing the file became available. A manual start now succeeds. The mount already has its own unit, `secrets.mount`, but nothing else pulls it in reliably. A teammate proposes adding only `After=secrets.mount`. Would you ship that change? Describe a test that could prove you wrong.

<details>
<summary>Check the proposed repair</summary>

First compare the worker and mount timestamps in `journalctl -b`. Check enablement, target links, and the worker’s `Wants`, `Requires` and `After` properties. If both jobs ran, check their order with `systemd-analyze critical-chain`. If no mount job ran, ordering alone could never have helped. ([journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html), [systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html), [systemd-analyze](https://www.freedesktop.org/software/systemd/man/255/systemd-analyze.html))

For a mandatory mount, pair `Requires=secrets.mount` with `After=secrets.mount`. Test a fresh lab boot without starting either unit manually. The mount must finish before the worker’s check, and the worker must serve a request. For a second lab boot, simulate a mount that fails to start. That failure should block the worker, which can remain inactive. A successful manual restart after the file appeared proves neither property. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html), [systemd.mount](https://www.freedesktop.org/software/systemd/man/255/systemd.mount.html))

If the worker also needs a remote database, neither `network.target` nor `network-online.target` proves that the database is accepting requests. Decide whether waiting for network setup is worth the boot delay and handle remote outages with application retries. ([systemd.special](https://www.freedesktop.org/software/systemd/man/255/systemd.special.html))

</details>

If a service keeps returning after someone kills its PID, explain ownership before changing state. The kernel delivered the signal, but systemd still owns the service policy and may restart it under `Restart=`. The operator command is `systemctl stop <unit>` when the desired state is stopped, followed by `disable --now` only when the desired boot policy also changes. ([systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))

If logs disappear after reboot, inspect journal persistence rather than blaming `journalctl`. `journalctl --list-boots` shows whether older boots are available, `journalctl --disk-usage` shows current journal footprint, and `journald.conf` decides whether data should live in runtime or persistent storage. If centralized retention is required, prove forwarding or agent ingestion before the next incident. ([journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html), [journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/latest/systemd-journald.service.html))

If a unit edit seems ignored, suspect the effective configuration path. Use `systemctl cat`, check drop-in ordering, run `systemctl daemon-reload`, and inspect `systemctl show` for the property you changed. Editing a vendor file, forgetting daemon reload, or creating a drop-in with the wrong section header are common causes that status alone will not explain. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html), [systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))

## Did You Know?

- Systemd separates dependency pull-in from ordering, so `After=` can order a service after PostgreSQL without starting PostgreSQL for that transaction. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html))
- A masked unit is linked to `/dev/null`, which is why systemd refuses activation even when a dependency tries to start it. ([systemctl](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html))
- The default `SystemMaxUse=` is 10% of the filesystem, capped at 4 GiB. `SystemKeepFree=` can restrict growth further. The 4 GiB cap applies to the calculated default. Actual usage can exceed the limit because vacuuming removes only archived files. ([journald.conf](https://www.freedesktop.org/software/systemd/man/255/journald.conf.html))
- Kubernetes workload logs and node service journals are different evidence paths, so `kubectl logs` and `journalctl -u kubelet` should answer different incident questions. ([Kubernetes Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html))

## Common Mistakes

| Mistake | Why it hurts | Better operator move |
|---|---|---|
| Restarting first and reading logs second | Restart can erase volatile process state and move the journal timeline past the original failure | Capture status, unit files, loaded properties, and recent journal entries first |
| Treating `After=` as a requirement | Ordering alone does not pull the other unit into the transaction | Pair ordering with `Wants=` or `Requires=` when the dependency must be started |
| Editing packaged unit files directly | Package updates can replace vendor units and reviewers cannot distinguish local intent | Use `systemctl edit` drop-ins and record the reason |
| Assuming active means healthy | systemd can know the process is running while the application is unhealthy | Combine service state with logs, ports, health checks, and dependency status |
| Vacuuming journals under pressure without export | Evidence needed for incident review can be deleted | Export the relevant time range, then vacuum according to retention policy |
| Using `kubectl logs` for node agents | Pod logs do not explain kubelet or runtime service failures | Use `journalctl -u kubelet` or the runtime unit for node service evidence |

## Quiz

<details>
<summary>Monitoring reports that <code>app.service</code> is <code>inactive (dead)</code>, and a colleague wants to page the owner. <code>systemctl status app.socket</code> shows <code>active (listening)</code>. Is the application down? What do you check next?</summary>

Not on this evidence. With socket activation, systemd holds the listening socket and starts the service when the first connection arrives, so an idle service is inactive by design. Connect to the port once, then read `systemctl status app.socket app.service` and the journal of both units for that minute. If the service starts and answers, change the monitoring check, not the service. If the start fails, the service journal now contains the reason.
</details>

<details>
<summary>A teammate added <code>After=postgresql.service</code> to a worker unit, but PostgreSQL still does not start when the worker starts. What concept did they miss?</summary>

They added ordering without a requirement. `After=` puts the worker second when both start and first when both stop. It does not pull PostgreSQL into the transaction. The worker needs an appropriate `Wants=` or `Requires=` relationship when starting PostgreSQL is part of the worker's operating contract, plus `After=` when ordering also matters.
</details>

<details>
<summary>A worker has a burst limit of three starts per minute. After three quick failures you fix its file, but the next manual start is refused. Does that prove your fix failed? How can you test it without relaxing the limit?</summary>

Check the journal for a refused start and `systemctl show -p StartLimitIntervalUSec -p StartLimitBurst <unit>` for the actual limits. A manual start counts too. If the limit blocked this attempt, the worker never tested the repaired file. Save the original failures, wait for the interval to pass or use `systemctl reset-failed <unit>` to clear the counter, then start once and verify a fresh request. Raising the limit would let an unfixed worker keep retrying. ([systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html), [systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html))
</details>

<details>
<summary>An nginx config change is ready on a busy edge host. Why is <code>systemctl reload nginx</code> usually a better first command than <code>systemctl restart nginx</code>?</summary>

Reload uses the unit's reload action when it exists, commonly asking the daemon to re-read configuration without a full stop-start cycle. Restart is a harder lifecycle transition and can drop active work depending on the service. The operator move is to inspect `ExecReload=`, run reload, then confirm the journal and application health.
</details>

<details>
<summary><code>journalctl -u api.service --since=-1h</code> shows thousands of entries. Which filters help narrow the evidence without losing the unit boundary?</summary>

Keep `-u api.service` and narrow the time with `--since` and `--until`. Use `-b` for this boot or select a recorded boot by ID. Inspect `-o json` for `_PID`, `SYSLOG_IDENTIFIER`, `_BOOT_ID` and `PRIORITY`. Only then try `-p warning` for warning and more severe messages. It hides `info` lines, the default for journal-bound stdout and stderr. Check the unfiltered interval for a traceback before ruling out an application failure.
</details>

<details>
<summary>A Pod is crash looping, but <code>journalctl -u kubelet</code> is clean for the same time window. What does that tell you, and what should you read next?</summary>

It suggests the node agent may be healthy enough and the problem may be inside the container or workload configuration. Read `kubectl logs <pod> --previous`, current `kubectl logs`, `kubectl describe pod`, and events for the workload. Keep the kubelet journal in the timeline, but do not force a node-level diagnosis when the application log owns the failure.
</details>

<details>
<summary>A one-time diagnostic command must run as root, survive terminal disconnect, and leave logs for the next responder. Why is <code>systemd-run</code> better than <code>nohup ... &amp;</code>?</summary>

A transient service gives the command a unit name and a supervisor independent of the terminal. `systemctl status` can show the unit while it runs. With journal output enabled, the next responder can find captured, retained entries by unit name and time even after the unit is unloaded. A background shell command alone gives you no separate unit to query.
</details>

## Hands-On Practice

You will build a small service, break it in a way you cannot predict, and find the cause from evidence. Use a disposable machine with `sudo` and systemd, such as the Killercoda `linux-0.4-services-logs` lab or a virtual machine. The tasks change services and write to `/etc/systemd/system`, so do not use a shared machine. Install the packages named at the start of the lesson first. No Kubernetes cluster is needed.

### Task 1: Read a Unit You Did Not Write

Find out three things about the cron service without opening its unit file in an editor: its `Type=`, its restart policy, and the target that pulls it in at boot.

```bash
systemctl status cron.service
systemctl cat cron.service
systemctl show -p Type -p Restart -p ExecStart cron.service
systemctl list-dependencies --reverse cron.service
```

Ubuntu and Debian call this unit `cron.service`; on RHEL it is `crond.service`. Write down the three answers and the output line that supports each one.

<details>
<summary>Check your reading</summary>

`Type=` and `Restart=` come from `systemctl show`, which also reports values that the unit file never mentions, because systemd fills in defaults. The reverse dependency list names `multi-user.target`: the unit file says `WantedBy=multi-user.target`, and enabling the unit turned that line into a link.
</details>

### Task 2: Configure a Service

Give a tiny web server a page to serve. This block first checks that nothing on the machine uses the names and the port of this exercise, and creates nothing if something does:

```bash
taken=$(find /srv/dojo-web /etc/systemd/system/dojo-{web,other}.service{,.d} -maxdepth 0 2>/dev/null
  for unit in dojo-web.service dojo-other.service; do
    state=$(systemctl show -p LoadState -p ActiveState --value "$unit" | xargs)
    [ "$state" = 'not-found inactive' ] || echo "$unit: $state"
  done
  ss -Hltn 'sport = :8088' || echo 'ss failed')
if [ -n "$taken" ]; then
  printf 'STOP, already in use:\n%s\n' "$taken"
elif sudo mkdir /srv/dojo-web && sudo touch /srv/dojo-web/.kubedojo-0.4; then
  echo 'hello from dojo-web' | sudo tee /srv/dojo-web/index.html
fi
```

The loop asks systemd itself, because a unit can come from a directory that the file check does not list, such as `/run/systemd/system`. Only the answer `not-found inactive` means that the name is free: a service whose unit file was deleted while it ran is `not-found` and still `active`.

If it prints `STOP`, do not go on. If the names are left over from an earlier run of this exercise, run the [Clean Up](#clean-up) block and start Task 2 again. Otherwise they belong to something else: use another machine. The empty file `.kubedojo-0.4` marks `/srv/dojo-web` as yours; the unit block below records the unit file's SHA-256 digest in `.kubedojo-0.4-unit` only after creating `dojo-web.service`, and later commands and Clean Up touch the unit only when that digest matches.

Now draft, in your home directory or on paper, a unit file `dojo-web.service` that runs this command:

```text
/usr/bin/python3 -m http.server 8088 --bind 127.0.0.1 --directory /srv/dojo-web
```

The service must meet five requirements. Write the lines yourself before you open the solution, and decide for each line which section it belongs in.

- The start fails if `/srv/dojo-web/index.html` is not readable.
- `systemctl start` reports an error if the program cannot be run at all.
- The service restarts one second after a failure.
- systemd gives up after three starts within a minute.
- Enabling the service makes it start at every normal boot.

<details>
<summary>Hint: which directives to look for</summary>

The check before the start is an `ExecStartPre=`. The table of service types shows which `Type=` notices a missing binary. The start limit has two directives, and they do not live in the same section as `Restart=`.
</details>

<details>
<summary>Solution: the unit file</summary>

```bash
if [ ! -e /srv/dojo-web/.kubedojo-0.4 ]; then
  echo 'STOP: the first block of Task 2 did not succeed, nothing was written'
elif [ -e /etc/systemd/system/dojo-web.service ] || [ -L /etc/systemd/system/dojo-web.service ] || [ -e /etc/systemd/system/dojo-web.service.d ] || [ "$(systemctl show -p LoadState -p ActiveState --value dojo-web.service | xargs)" != 'not-found inactive' ]; then
  echo 'STOP: dojo-web.service already exists, nothing was written'
elif sudo tee /etc/systemd/system/dojo-web.service >/dev/null <<'EOF'
[Unit]
Description=KubeDojo practice web service
StartLimitIntervalSec=60
StartLimitBurst=3

[Service]
Type=exec
DynamicUser=yes
Environment=PYTHONUNBUFFERED=1
ExecStartPre=/usr/bin/test -r /srv/dojo-web/index.html
ExecStart=/usr/bin/python3 -m http.server 8088 --bind 127.0.0.1 --directory /srv/dojo-web
Restart=on-failure
RestartSec=1s

[Install]
WantedBy=multi-user.target
EOF
then
  sha256sum /etc/systemd/system/dojo-web.service | sudo tee /srv/dojo-web/.kubedojo-0.4-unit >/dev/null
fi
```

`DynamicUser=yes` gives the service a temporary identity. `PYTHONUNBUFFERED=1` disables Python’s stdout and stderr buffering, so the journal can receive the output as the server writes it. ([systemd.exec](https://www.freedesktop.org/software/systemd/man/255/systemd.exec.html))
</details>

Install the unit from the solution, so that the next tasks match, and check it:

```bash
if [ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null; then
systemd-analyze verify /etc/systemd/system/dojo-web.service
sudo systemctl daemon-reload && sudo systemctl enable --now dojo-web.service
sleep 1
systemctl is-active dojo-web.service
systemctl is-enabled dojo-web.service
curl -sS http://127.0.0.1:8088/
fi
```

`verify` should report no problem with `dojo-web.service`. It can still print the unrelated `CPUAccounting=` warnings described above. The last three lines must be `active`, `enabled`, and `hello from dojo-web`. Now read the same service as structured evidence:

```bash
sudo journalctl -b -u dojo-web.service -o json | jq -c '{PRIORITY, _PID, _SYSTEMD_UNIT, MESSAGE}'
```

Compare the `_SYSTEMD_UNIT` values. Some lines were written by your web server, others by systemd about your web server. Which field would you filter on in a central log store to get only the server's own output?

<details>
<summary>Check your answer</summary>

Lines from the web server carry `_SYSTEMD_UNIT=dojo-web.service`. Messages such as `Started dojo-web.service` come from PID 1 and carry `init.scope`. `journalctl -u` shows both kinds because it also matches messages that systemd wrote about the unit. In a central store, `_SYSTEMD_UNIT` selects the server's own output, and dropping that field loses the distinction.
</details>

### Task 3: Kill It, Then Stop It

Predict before you run this: what does `is-active` print after the `SIGKILL`, and what after the `stop`?

```bash
systemctl show -p MainPID -p NRestarts dojo-web.service
[ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null && sudo systemctl kill --kill-whom=main --signal=KILL dojo-web.service
sleep 3
systemctl is-active dojo-web.service
systemctl show -p MainPID -p NRestarts dojo-web.service
```

`systemctl kill` only sends the signal, here to the main process; it does not tell systemd to stop the service. Now stop it properly:

```bash
[ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null && sudo systemctl stop dojo-web.service
sleep 3
systemctl is-active dojo-web.service
[ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null && sudo systemctl start dojo-web.service
```

<details>
<summary>Check your prediction</summary>

After the `SIGKILL` the service is `active` again with a new `MainPID`, and `NRestarts` went from 0 to 1. Death by an unclean signal is a failure, so `Restart=on-failure` applied. After `systemctl stop` it prints `inactive` and stays there, because no restart policy overrides a stop you asked for. To keep a service down, talk to systemd and not to the process.

Every start in this task counts toward the start limit. If you repeat the task within a minute and a start is refused, run `sudo systemctl reset-failed dojo-web.service` and start it again.
</details>

### Task 4: Diagnose an Unknown Fault

**Exercise scenario:** a colleague worked on this machine, and `dojo-web.service` is down. Nobody wrote down what changed. The next block picks one of several faults at random, so reading it does not tell you which one you have.

```bash
if [ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null && systemctl is-active --quiet dojo-web.service; then
  fault_time=$(date '+%Y-%m-%d %H:%M:%S')
  case $(shuf -n 1 -e 1 2 3) in
    1) sudo mv /srv/dojo-web/index.html /srv/dojo-web/index.html.old ;;
    2) sudo systemctl stop dojo-web.service &&
       sudo systemd-run --quiet --collect --unit=dojo-other --description='KubeDojo second web server' \
         /usr/bin/python3 -m http.server 8088 --bind 127.0.0.1 ;;
    3) sudo mkdir /etc/systemd/system/dojo-web.service.d &&
         printf '# KubeDojo 0.4 fault\n[Service]\nExecStart=\nExecStart=/usr/local/bin/python3-dojo -m http.server 8088\n' |
         sudo tee /etc/systemd/system/dojo-web.service.d/override.conf >/dev/null &&
         sudo systemctl daemon-reload ;;
  esac
  sleep 1
  sudo systemctl reset-failed dojo-web.service
  sudo systemctl restart --no-block dojo-web.service
  sleep 8
  echo "The fault was set at $fault_time"
else
  echo 'STOP: the dojo-web.service of this exercise is not running. Finish Task 2 or repair it first.'
fi
```

Do not restart anything yet. Collect evidence with the triage flow from the lesson, but start your journal queries at the time of the fault with `--since "$fault_time"`. An older window also shows the kill from Task 3, which has nothing to do with this fault. In a new terminal the variable is empty; type the time that the block printed. Answer four questions in writing:

1. What state is the unit in, and how often did systemd try to start it?
2. Which command failed: `ExecStartPre=`, or `ExecStart=`?
3. Which single line of evidence names the cause?
4. What is the smallest change that repairs it, and how will you prove the repair?

<details>
<summary>Hint: commands that collect the evidence</summary>

```bash
systemctl status dojo-web.service
systemctl cat dojo-web.service
sudo journalctl --no-pager -u dojo-web.service --since "$fault_time"
systemctl show -p Result -p NRestarts -p ExecMainStatus dojo-web.service
```
</details>

<details>
<summary>Hint: where each kind of fault shows up</summary>

Look for the first failure after the fault was set, not for the last lines; those only say that the start limit was reached. An exit status like `203/EXEC` means systemd could not run the program at all. A Python traceback means the program ran and hit a problem. If a program complains about something it does not own, such as a port, ask the kernel who owns it: `sudo ss -ltnp 'sport = :8088'`.
</details>

<details>
<summary>Worked solution for Task 4</summary>

In every case the unit is `failed` after three starts, because `StartLimitBurst=3` ended the loop. `NRestarts=3` does not contradict that: it counts the restarts that systemd scheduled, and the start limit refused the third one. The evidence separates the causes:

| Evidence | Cause | Smallest repair |
|---|---|---|
| The journal shows the control process, `ExecStartPre`, exiting with status 1, and no traceback | The content file is missing or unreadable, so the check stopped the start | Put `index.html` back |
| A traceback ends in `OSError: [Errno 98] Address already in use`, and `ss` shows another process on port 8088 | Another service took the port; `systemctl status <PID>` names it as `dojo-other.service` | Stop the other service, or move one of the two to another port |
| `status=203/EXEC`, and `systemctl cat` shows a drop-in with a different `ExecStart=` | A drop-in replaced the command with a program that does not exist | Remove the drop-in and run `daemon-reload` |

Apply only the repair that your evidence supports. Then clear the start limit, start once, and check the service itself, not only the state:

```bash
if [ ! -f /etc/systemd/system/dojo-web.service ] || [ -L /etc/systemd/system/dojo-web.service ] || ! sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null; then
  echo 'STOP: Task 2 did not create this service, nothing was changed'
elif [ -e /srv/dojo-web/index.html.old ]; then
  sudo mv /srv/dojo-web/index.html.old /srv/dojo-web/index.html
elif [ "$(systemctl show -p Description --value dojo-other.service)" = 'KubeDojo second web server' ]; then
  sudo systemctl stop dojo-other.service
elif [ -f /etc/systemd/system/dojo-web.service.d/override.conf ] && [ ! -L /etc/systemd/system/dojo-web.service.d/override.conf ] && grep -qxF '# KubeDojo 0.4 fault' /etc/systemd/system/dojo-web.service.d/override.conf; then
  sudo rm -- /etc/systemd/system/dojo-web.service.d/override.conf &&
    sudo rmdir --ignore-fail-on-non-empty /etc/systemd/system/dojo-web.service.d &&
    sudo systemctl daemon-reload
fi

[ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null &&
  sudo systemctl reset-failed dojo-web.service && sudo systemctl start dojo-web.service
sleep 1
systemctl is-active dojo-web.service
curl -sS http://127.0.0.1:8088/
```

A restart before the diagnosis would have failed the same way and added noise. For more practice, run the setup block again until you have met all three faults.
</details>

### Task 5: Leave an Audit Trail with a Transient Unit

Run a one-time check as root that asks whether `dojo-web.service` is active. Run it as a transient unit named `service-log-probe`, wait for it to finish, and leave its output where the next person on call can find it. Then read that output back.

<details>
<summary>Hint: which command and options</summary>

`systemd-run` takes the unit name with `--unit=`. One of its options waits for the end and prints the result; another unloads the unit even after a failure. The unit is gone when you want to read it, so `systemctl status` cannot help you.
</details>

<details>
<summary>Solution for Task 5</summary>

```bash
probe_time=$(date '+%Y-%m-%d %H:%M:%S.%N' | cut -c1-26)
sudo systemd-run --unit=service-log-probe --wait --collect \
  /usr/bin/bash -c 'echo probe-start; systemctl is-active dojo-web.service && echo probe-ok'

# The whole story, including what systemd wrote about the unit
sudo journalctl --no-pager -u service-log-probe.service --since "$probe_time"

# Only what the command itself printed
sudo journalctl --no-pager -o cat _SYSTEMD_UNIT=service-log-probe.service --since "$probe_time"
```

The last command prints `probe-start`, `active` and `probe-ok`. If the web service were down, `probe-ok` would be missing and `systemd-run` would return the exit status of `is-active`. The journal shows only records it captured and still retains. Several runs can share a unit name, so keep `--since "$probe_time"` to avoid mistaking an earlier success for this run’s result. Using `%N | cut -c1-26` instead of `%6N` avoids an Ubuntu 26.04 `uutils` `date` 0.10 bug that drops leading zeros in `%6N` during the first 100 ms of a second and shifts `probe_time` into the future. Compare the probe’s own lines with the manager’s messages in the first query.
</details>

### Task 6: Will the Evidence Survive a Reboot?

Decide whether this machine could answer the question "why did the service fail before the reboot?" Name the evidence for your answer.

```bash
journalctl --disk-usage
journalctl --list-boots
systemd-analyze cat-config systemd/journald.conf | grep -E '^#?Storage='
ls -d /var/log/journal
```

<details>
<summary>Check your decision</summary>

On Ubuntu 26.04, you may see `#Storage=persistent` in the packaged file. With `persistent`, journald tries to use `/var/log/journal` and can fall back to memory if the disk is unavailable. With `auto`, check whether that directory exists. A volatile journal disappears at reboot. More than one boot in `--list-boots` shows that older records are available.
</details>

### Task 7: Which Log Can Prove It?

Use the examples above, with or without a cluster. A container in a Pod has restarted, a volume mount failed on its node and someone says the node’s logs reached the central syslog archive before a reboot. Where would you look for the application’s final output, the node’s reason for the mount failure and proof of delivery? Write one sentence for each. What would let you match a forwarded record to the right boot?

<details>
<summary>Check your comparison</summary>

1. Read `kubectl logs <pod> --previous` for the terminated container’s stdout and stderr if still available. A container that never started cannot supply an application trace.
2. On the node, read `journalctl -u kubelet` for the relevant boot and time window. The kubelet can report a failed mount before application code runs.
3. Search the receiving syslog archive for the same event. A local forwarding setting proves configuration only. Match host, time, unit and boot ID where preserved. If the forwarder discarded the boot ID, similar messages on either side of a reboot may be impossible to distinguish by text alone.
</details>

### Clean Up

Run this at the end, and also if you stop halfway: it undoes a fault from Task 4 that you did not repair. It removes only what this exercise created, and it stops `dojo-other.service` only if the unit has the description that Task 4 gave it.

```bash
if [ -e /srv/dojo-web/.kubedojo-0.4 ]; then
  ( [ "$(systemctl show -p Description --value dojo-other.service)" != 'KubeDojo second web server' ] || sudo systemctl stop dojo-other.service ) &&
  ( [ ! -r /srv/dojo-web/.kubedojo-0.4-unit ] || {
      if [ -e /etc/systemd/system/dojo-web.service ] || [ -L /etc/systemd/system/dojo-web.service ]; then
        [ -f /etc/systemd/system/dojo-web.service ] && [ ! -L /etc/systemd/system/dojo-web.service ] && sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null &&
          sudo systemctl disable --now dojo-web.service && sudo rm -- /etc/systemd/system/dojo-web.service
      fi &&
      if [ -e /etc/systemd/system/dojo-web.service.d/override.conf ] || [ -L /etc/systemd/system/dojo-web.service.d/override.conf ]; then
        [ -f /etc/systemd/system/dojo-web.service.d/override.conf ] && [ ! -L /etc/systemd/system/dojo-web.service.d/override.conf ] && grep -qxF '# KubeDojo 0.4 fault' /etc/systemd/system/dojo-web.service.d/override.conf &&
          sudo rm -- /etc/systemd/system/dojo-web.service.d/override.conf
      fi &&
      ( [ ! -d /etc/systemd/system/dojo-web.service.d ] || sudo rmdir --ignore-fail-on-non-empty /etc/systemd/system/dojo-web.service.d ) &&
      sudo systemctl daemon-reload && ( sudo systemctl reset-failed dojo-web.service 2>/dev/null || true )
    } ) &&
  sudo rm -f -- /srv/dojo-web/index.html /srv/dojo-web/index.html.old &&
  sudo rm -f -- /srv/dojo-web/.kubedojo-0.4-unit /srv/dojo-web/.kubedojo-0.4 &&
  sudo rmdir /srv/dojo-web || echo 'Cleanup incomplete; markers kept for retry' >&2
else
  echo 'Nothing removed: /srv/dojo-web is missing or was not created by this exercise'
fi
```

### Success Criteria

- [ ] I named the `Type=`, the restart policy and the boot target of a unit I did not write, each from command output.
- [ ] My own service is active, enabled, checks its content before the start, and has its start limit in `[Unit]`.
- [ ] I can say which journal field separates a service's own output from systemd's messages about it.
- [ ] I explained why the service came back after `kill` and stayed down after `systemctl stop`.
- [ ] I diagnosed the unknown fault from a line of evidence, made the smallest repair, and proved it with a request.
- [ ] I read the output of a transient unit after it had ended.
- [ ] I decided from evidence whether this machine's journal survives a reboot.
- [ ] I chose evidence for a container exit, a node failure and successful delivery to a log archive.

## Next Module

In **[Module 0.5: Everyday Networking Tools](../module-0.5-networking-tools/)**, you will connect service state to network evidence: listening ports, DNS resolution, route selection, TLS checks, and connectivity tests.

## Sources

- [systemd](https://www.freedesktop.org/software/systemd/man/255/systemd.html) - documents systemd as the system and service manager, PID 1 behavior, unit concepts, and manager responsibilities.
- [systemd.unit](https://www.freedesktop.org/software/systemd/man/255/systemd.unit.html) - documents unit-file syntax, unit types, dependency directives, drop-ins, load paths, aliases, and `.wants/` or `.requires/` directories.
- [systemd.service](https://www.freedesktop.org/software/systemd/man/255/systemd.service.html) - documents `[Service]`, service `Type=`, `ExecStart*`, `ExecReload=`, restart behavior, timeouts, and service lifecycle semantics.
- [systemctl](https://www.freedesktop.org/software/systemd/man/255/systemctl.html) - documents status, start, stop, reload, restart, enable, disable, list, show, cat, edit, failed-unit, and user-manager operations.
- [systemd.special](https://www.freedesktop.org/software/systemd/man/255/systemd.special.html) and [systemd.target](https://www.freedesktop.org/software/systemd/man/255/systemd.target.html) - document target units and standard synchronization points.
- [systemd.socket](https://www.freedesktop.org/software/systemd/man/255/systemd.socket.html), [systemd.timer](https://www.freedesktop.org/software/systemd/man/255/systemd.timer.html), [systemd.mount](https://www.freedesktop.org/software/systemd/man/255/systemd.mount.html), [systemd.path](https://www.freedesktop.org/software/systemd/man/255/systemd.path.html), and [systemd.slice](https://www.freedesktop.org/software/systemd/man/255/systemd.slice.html) - document non-service unit types used in operator triage.
- [systemd-analyze](https://www.freedesktop.org/software/systemd/man/255/systemd-analyze.html) and [systemd-run](https://www.freedesktop.org/software/systemd/man/255/systemd-run.html) - document boot timing analysis, unit verification, transient units, and supervised diagnostic commands.
- [coredumpctl](https://www.freedesktop.org/software/systemd/man/255/coredumpctl.html) - documents listing core dumps and the match syntax for a program, a path, or a journal field.
- [rsyslog imjournal module](https://www.rsyslog.com/doc/configuration/modules/imjournal.html) - documents how rsyslog reads the systemd journal directly.
- [journalctl](https://www.freedesktop.org/software/systemd/man/255/journalctl.html), [systemd journal fields](https://www.freedesktop.org/software/systemd/man/255/systemd.journal-fields.html), [systemd-journald.service](https://www.freedesktop.org/software/systemd/man/255/systemd-journald.service.html), and [journald.conf](https://www.freedesktop.org/software/systemd/man/255/journald.conf.html) - document journal querying, structured fields, transports, storage modes, forwarding, and retention controls.
- [systemd-journal-upload.service](https://www.freedesktop.org/software/systemd/man/255/systemd-journal-upload.service.html), [systemd-journal-remote.service](https://www.freedesktop.org/software/systemd/man/255/systemd-journal-remote.service.html), and [syslog(3)](https://man7.org/linux/man-pages/man3/syslog.3.html) - document remote journal upload, remote journal receiving, and the classic syslog application interface.
- [nginx command-line parameters](https://nginx.org/en/docs/switches.html) explain which files the configuration test opens.
- [systemd.exec](https://www.freedesktop.org/software/systemd/man/255/systemd.exec.html), [loginctl](https://www.freedesktop.org/software/systemd/man/255/loginctl.html) and [systemd-system.conf](https://www.freedesktop.org/software/systemd/man/255/systemd-system.conf.html) describe stream priorities, user lingering and manager defaults.
- [Python environment variable reference](https://docs.python.org/3/using/cmdline.html#envvar-PYTHONUNBUFFERED) explains unbuffered streams. The [Ubuntu Server glossary](https://ubuntu.com/server/docs/reference/glossary/) and [Debian Reference](https://www.debian.org/doc/manuals/debian-reference/ch03.en.html) cover distribution terminology and initialization.
- [Fluent Bit systemd input](https://docs.fluentbit.io/manual/pipeline/inputs/systemd), [Vector journald source](https://vector.dev/docs/reference/configuration/sources/journald/), and [Grafana Alloy Linux monitoring](https://grafana.com/docs/grafana-cloud/send-data/alloy/monitor/monitor-linux/) - document journald ingestion by common log agents.
- [Kubernetes v1.35 Logging Architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) and [kubectl logs](https://v1-35.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) - document container stdout/stderr logging, node logging behavior, and the `kubectl logs` command.
