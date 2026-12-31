---
revision_pending: false
title: "Module 1.2: Jobs and CronJobs"
slug: k8s/ckad/part1-design-build/module-1.2-jobs-cronjobs
sidebar:
  order: 2
lab:
  id: ckad-1.2-jobs-cronjobs
  url: https://killercoda.com/kubedojo/scenario/ckad-1.2-jobs-cronjobs
  duration: "45-50 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Essential CKAD skill with specific production tradeoffs
>
> **Time to Complete**: 45-50 minutes
>
> **Prerequisites**: Module 1.1 (Container Images), basic Pod lifecycle knowledge, and a working Kubernetes {{exam-version ckad}} cluster

The examples in this module use the standard CKAD shortcut `alias k=kubectl`. Create it in your shell before practicing so the commands match the exam-style workflow and the troubleshooting examples below.

```bash
alias k=kubectl
```

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** Jobs and CronJobs with correct completion counts, parallelism, retry limits, cleanup controls, and schedules.
- **Configure** CronJob concurrency, deadline, suspension, and history behavior for recurring batch workloads.
- **Diagnose** failed batch workloads by correlating Job status, Pod events, container logs, restart policy, and controller retry behavior.
- **Compare** Jobs, CronJobs, Deployments, and ad hoc Pods so you can choose the right controller for one-time, recurring, and long-running work.

## Why This Module Matters

Hypothetical scenario: a production database maintenance operation goes badly wrong and leaves the team restoring data under intense customer pressure. The lesson is directly relevant: operational work that feels like "just a script" can become a business incident when retries, scheduling, ownership, and cleanup are vague. A backup, migration, report, or cleanup task is not safer because it is short-lived; it is safer only when the platform knows when it should start, when it should stop, how many times it may retry, and what evidence it should leave behind for diagnosis.

Kubernetes separates this kind of work from Deployments because the desired end state is different. A Deployment tries to keep a number of Pods running indefinitely, while a Job tries to reach a number of successful completions and then stop creating Pods. A CronJob adds time to that model: it creates Jobs on a schedule, applies overlap rules when a previous run is still active, and retains a bounded amount of history so teams can inspect recent successes and failures without letting old Pods fill the namespace.

For CKAD work, Jobs and CronJobs are high-value because they mix API knowledge with debugging judgment. You may be asked to create a Job imperatively, generate YAML for a CronJob, change `parallelism`, fix an invalid `restartPolicy`, or explain why a scheduled backup did not start. This module teaches the mechanics, but it also teaches the operational shape: every batch workload has a start rule, a completion rule, a retry rule, a cleanup rule, and a failure investigation path.

That operational shape is the difference between "a command that happened to run" and "a workload the platform can reason about." If a one-off migration fails on a developer laptop, the evidence may live only in a terminal scrollback. If the same migration runs as a Job, the cluster records status, events, logs, owner references, and retry attempts in places the whole team can inspect. The controller does not make bad scripts good, but it gives good scripts a reliable execution envelope.

CronJobs add another layer of accountability because schedules often outlive the person who wrote them. A cleanup job created during a release crunch may still be running months later, and a backup job may become part of compliance evidence. For that reason, a CronJob manifest should read like an operational policy: when it runs, what happens if it is late, what happens if it overlaps, how much history remains, and how a human can test the same template without waiting for the next scheduled time.

> **The Factory Shift Analogy**
>
> Deployments are like permanent factory staff: they clock in and stay until the business changes the staffing plan. Jobs are like contractors hired for a specific piece of work: they arrive, complete the work, and leave records behind. CronJobs are like scheduled maintenance crews: they arrive at specific times, do the work, and follow rules about whether a late or overlapping shift should still happen.

## Jobs: Completion Controllers For One-Time Work

A Job is a controller for finite work. It owns one or more Pods, tracks their outcomes, and decides whether enough Pods have succeeded to mark the work complete. That distinction matters because Kubernetes does not read your script and infer whether the backup, migration, or report was meaningful; by default it counts Pod successes and failures, including some deletions, and checks container restarts with `OnFailure` (`podFailurePolicy` can also act on specific exit codes and Pod conditions). Your container command therefore becomes part of the contract between the application and the control plane.

The simplest Job runs one Pod and needs one successful completion. This is the pattern you use for small migrations, smoke reports, and exam tasks where the command does a single piece of work and exits. The imperative command is fast for CKAD tasks, and the dry-run form is useful when you need to add fields that `k create job` does not expose directly.

```bash
# Preview on stdout. No Jobs or files are created.
# Simple job
k create job backup --image=busybox:1.36 --dry-run=client -o yaml -- echo "Backup complete"

# Job with a shell command
k create job report --image=busybox:1.36 --dry-run=client -o yaml -- /bin/sh -c "date; echo 'Report generated'"

# Generate YAML
k create job backup --image=busybox:1.36 --dry-run=client -o yaml -- echo "done"
```

When you turn that command into YAML, the important part is not the `kind: Job` line by itself. The important part is the nested Pod template and the Job-level controls around it. The template says what work should run; `backoffLimit`, `activeDeadlineSeconds`, `completions`, `parallelism`, and `ttlSecondsAfterFinished` say how the controller should behave when work succeeds, fails, takes too long, or finishes and needs cleanup.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: backup-job
spec:
  template:
    spec:
      containers:
      - name: backup
        image: busybox
        command: ["sh", "-c", "echo 'Backing up data' && sleep 10"]
      restartPolicy: Never  # or OnFailure
  backoffLimit: 4           # Retry attempts
  ttlSecondsAfterFinished: 100  # Auto-cleanup
```

| Property | Purpose | Default |
|----------|---------|---------|
| `restartPolicy` | What to do on failure | Defaults to `Always`, which Jobs reject; must be `Never` or `OnFailure` |
| `backoffLimit` | Max retry attempts | 6 (or 2147483647 when `backoffLimitPerIndex` is set) |
| `activeDeadlineSeconds` | Max job runtime | None (no time limit; still stops on completion or backoff limit) |
| `ttlSecondsAfterFinished` | Auto-delete after finishing (`Complete` or `Failed`) | None (keep until deleted) |
| `completions` | Required successful completions | 1 only when `parallelism` is also unset; otherwise unset (work-queue Job) |
| `parallelism` | Desired parallel Pods | 1 |

The `restartPolicy` rule is one of the easiest ways to catch a fake Job manifest. Jobs may use `Never` or `OnFailure`; omitting `restartPolicy` defaults it to `Always`, which the API server rejects at creation because an always-restarting Pod can never naturally express successful completion. With `Never`, a failed container leaves a failed Pod and the Job controller creates another Pod with an exponential back-off delay (`10s`, `20s`, `40s`, ..., capped at 10 minutes) if retries remain. With `OnFailure`, kubelet restarts the container inside the same Pod, and once the Job reaches `backoffLimit`, the Pod is terminated—so its logs can be lost unless you inspect them earlier or forward them to a logging system.

The tradeoff between `Never` and `OnFailure` is partly about evidence. `Never` tends to leave a clearer trail because each failed Pod keeps its own events, status, and logs, which Kubernetes recommends while debugging a failing Job. `OnFailure` can be better for short transient failures because kubelet can restart the container without forcing the Job controller to create a replacement Pod. Neither policy fixes a broken command; each only changes where retries happen and what evidence remains.

> **Pause and predict**: A Job requires `restartPolicy` to be set to either `Never` or `OnFailure`. Why does the API server reject `Always`, the default you associate with long-running controllers?

<details><summary>Check your prediction</summary>

A Job is complete only when the controller can count successful Pod completions. A container that restarts forever fits a web server, not finite batch work, because it never reaches a terminal `Succeeded` phase. If you need a worker process that continuously watches a queue, a Deployment may be the better controller; if you need a bounded number of successful completions, a Job is the better controller.

</details>

```yaml
# Option 1 (recommended while debugging): create a new Pod per failed attempt (up to backoffLimit retries)
restartPolicy: Never
```

```yaml
# Option 2: restart the failed container in the same Pod (Pod is terminated when backoffLimit is reached)
restartPolicy: OnFailure
```

The next design choice is how many successful completions you want and how much concurrency the cluster should allow. A single completion is the default and fits one-off work. Multiple sequential completions fit repeatable independent work when order or resource pressure matters. Parallel completions fit a workload where many shards can run at the same time, provided the application can determine which shard to process and can tolerate several Pods executing together.

This is where many learners accidentally over-credit Kubernetes. The Job controller can count successful Pods, but it does not automatically divide your input data into safe units. If ten Pods all run `process-all-files.sh`, you may process the same files ten times unless the script, queue, or indexed-completion design prevents it. Parallelism is a capacity knob, not a correctness guarantee. Correctness still comes from idempotent application behavior, safe task claiming, and output paths that tolerate retries.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: single-job
spec:
  template:
    spec:
      containers:
      - name: worker
        image: busybox
        command: ["echo", "Single task done"]
      restartPolicy: Never
```

Sequential completions are useful when the cluster should run the same template several times while normally keeping one Pod active at a time. Note that `parallelism: 1` is not a distributed lock: Kubernetes documents that even with `parallelism: 1`, `completions: 1`, and `restartPolicy: Never`, the same program may sometimes be started twice, and running Pods can briefly exceed `parallelism` while a Pod is terminating. Protect a single database writer with an explicit database lock or transaction. The key is that Kubernetes counts completions, not business objects, unless your script maps each Pod execution to a specific object.

In practice, sequential Jobs are also useful as a stepping stone while you harden a batch process. You may begin with `completions: 5` and `parallelism: 1` because you want predictable logs and low pressure on a downstream service. After you prove that each attempt is independent and repeatable, you can raise `parallelism` carefully. This staged approach is slower than jumping to maximum concurrency, but it reveals hidden assumptions before they become production outages.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: sequential-job
spec:
  completions: 5        # Run 5 times
  parallelism: 1        # One at a time
  completionMode: Indexed  # Exposes JOB_COMPLETION_INDEX
  template:
    spec:
      containers:
      - name: worker
        image: busybox
        command: ["sh", "-c", "echo Task $JOB_COMPLETION_INDEX"]
      restartPolicy: Never
```

Parallel processing changes the capacity profile. The controller still wants a fixed number of successful completions, but it is allowed to keep several Pods active at the same time. That means you must think about shared resources: a CPU-bound image processor may benefit from parallelism, while a schema migration that writes to one database table may become dangerous if several Pods execute the same mutation concurrently.

The safe way to choose parallelism is to start from the narrowest bottleneck, not from the number of nodes. A cluster may have enough CPU for many Pods, but the external API, database connection pool, object store, or license server may tolerate far fewer simultaneous clients. A Job that overwhelms a dependency can look like a Kubernetes failure even when the controller is behaving perfectly. Resource requests guide scheduling and resource limits cap container use; application-level limits protect the systems your Pods call.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: parallel-job
spec:
  completions: 10       # 10 total completions
  parallelism: 3        # 3 pods at a time
  template:
    spec:
      containers:
      - name: worker
        image: busybox
        command: ["sh", "-c", "echo Processing batch && sleep 5"]
      restartPolicy: Never
```

A work-queue Job is slightly different because the queue, not Kubernetes, defines when there is no more work. In that model you set `parallelism` and omit `completions`, then let workers pull items until the queue is empty. In a work-queue Job, once **any** Pod succeeds, the controller starts no new workers. The Job completes when the others finish unless a failure rule intervenes. With `backoffLimit: 0`, a second worker can still fail the Job. This shifts correctness into the queue protocol: workers must claim work safely, handle duplicate attempts, and coordinate so that no peer still has unprocessed work once one worker exits 0.

Queue-driven Jobs are common in production because they decouple cluster capacity from business demand. If a queue has many items, you can raise `parallelism` and run more workers; if the queue is empty, workers exit and the Job finishes. The danger is that a worker that polls forever will prevent completion, while a worker that exits 0 too early stops new Pod creation before the rest of the queue is drained. A reliable worker needs clear empty-queue semantics, timeout behavior, and logging that explains whether it completed work or found nothing to do.

```yaml
# Pattern manifest: replace the image and command with your queue-worker binary
apiVersion: batch/v1
kind: Job
metadata:
  name: queue-job
spec:
  parallelism: 3        # 3 workers
  # Omit completions: after the first worker exits 0, no new Pods start;
  # the Job completes after the others finish unless a failure rule intervenes.
  template:
    spec:
      containers:
      - name: worker
        image: busybox:1.36
        command: ["sh", "-c", "echo 'Replace with your queue-worker command' && exit 0"]
      restartPolicy: Never
```

A useful way to debug your own design is to state the completion rule in plain language before writing YAML. For example, "run one backup and stop" maps to default completions and parallelism. "Process ten independent shards with normally up to three Pods active" maps to `completions: 10`, `parallelism: 3`, and `completionMode: Indexed`. "Run workers until Redis says no tasks remain" maps to a queue-driven design, where Kubernetes controls worker count but your application controls task ownership.

One more design habit pays off on both the exam and real teams: decide whether failed attempts are valuable evidence or just noise. During development, you may deliberately keep finished Jobs around so you can compare Pods, logs, and events. In stable scheduled work, you usually keep only a small window of history and rely on alerts or metrics for long-term visibility. Retention is not an aesthetic preference; it controls whether operators can see enough evidence without drowning in stale objects.

## CronJobs: Schedules That Create Jobs

A CronJob is a Job factory with a clock. It does not run your container directly; it creates a Job from `spec.jobTemplate` **approximately once** per scheduled execution time, and each created Job then manages its own Pods. Scheduling is approximate because certain failure or race conditions can produce two Jobs for one scheduled time, or none—which is the primary reason scheduled batch work must be idempotent. This layering is also why CronJob debugging has two levels: first verify whether the CronJob created a Job, then inspect the Job and Pods to learn whether the run succeeded.

The schedule uses the familiar five-field cron format: minute, hour, day of month, month, and day of week. Kubernetes {{exam-version ckad}} CronJobs also support a `timeZone` field (stable since Kubernetes 1.27), which is safer than relying on controller-manager local time or comments in a manifest. If your schedule represents a business-local deadline, document the time zone directly in the spec so daylight saving changes and operator geography do not become hidden assumptions. <!-- exam-version-literal: historical 1.27 -->

The time-zone detail is easy to underestimate because many lab clusters run everything in UTC and examples often avoid local business rules. Real schedules are rarely that neutral. A payroll export, end-of-day report, or maintenance window may be tied to a region, a legal jurisdiction, or a customer contract. When the schedule is business-local, the manifest should carry that fact. Otherwise, a future platform migration or daylight saving transition can change behavior without any application release.

```bash
# Pattern commands (using --dry-run=client so you do not leave live CronJobs running)
# Every minute
k create cronjob minute-task --image=busybox:1.36 --schedule="* * * * *" --dry-run=client -o yaml -- echo "Every minute"

# Every hour at minute 30
k create cronjob hourly-task --image=busybox:1.36 --schedule="30 * * * *" --dry-run=client -o yaml -- date

# Daily at midnight
k create cronjob daily-cleanup --image=busybox:1.36 --schedule="0 0 * * *" --dry-run=client -o yaml -- echo "Daily cleanup"

# Print YAML to stdout
k create cronjob backup --image=busybox:1.36 --schedule="0 2 * * *" --dry-run=client -o yaml -- /backup.sh
```

The generated YAML deserves careful reading because the Job template is nested more deeply than a normal Job. Fields such as `schedule`, `concurrencyPolicy`, `successfulJobsHistoryLimit` (default `3`), `failedJobsHistoryLimit` (default `1`), `startingDeadlineSeconds`, and `suspend` belong to the CronJob. Fields such as `backoffLimit`, `ttlSecondsAfterFinished`, and the Pod template belong under `jobTemplate.spec`, because they configure each Job the CronJob creates.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: daily-backup
spec:
  schedule: "0 2 * * *"                    # 2 AM daily
  concurrencyPolicy: Forbid                 # Skip if an active Job is recorded
  successfulJobsHistoryLimit: 3             # Default is 3
  failedJobsHistoryLimit: 1                 # Default is 1
  startingDeadlineSeconds: 200              # Max delay to start
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: busybox:1.36
            command: ["sh", "-c", 'echo "Backup at $(date)"']
          restartPolicy: OnFailure
```

The cron expression is compact, so use the diagram as a reading tool rather than memorizing examples blindly. The leftmost field changes most often, and the rightmost fields narrow the calendar. In production reviews, the biggest mistake is not a typo; it is a schedule that was technically valid but expressed the wrong business intent because the author confused day-of-month, day-of-week, or UTC.

Cron expressions also hide frequency cost. A schedule of `* * * * *` looks tiny, but it creates up to 1,440 opportunities per day for the controller to create Jobs. That may be fine for a lightweight heartbeat, but it is excessive for a report that pulls large data sets. When you choose a schedule, estimate how many Jobs it creates per day and how much log, event, and object churn that implies. The cost is not only compute; it is also operational noise.

```
┌───────────── minute (0 - 59)
│ ┌───────────── hour (0 - 23)
│ │ ┌───────────── day of month (1 - 31)
│ │ │ ┌───────────── month (1 - 12)
│ │ │ │ ┌───────────── day of week (0 - 6) (Sunday = 0)
│ │ │ │ │
* * * * *
```

| Schedule | Meaning |
|----------|---------|
| `* * * * *` | Every minute |
| `*/5 * * * *` | Every 5 minutes |
| `0 * * * *` | Every hour (at minute 0) |
| `0 */2 * * *` | Every 2 hours |
| `0 0 * * *` | Daily at midnight |
| `0 0 * * 0` | Weekly on Sunday at midnight |
| `0 0 1 * *` | Monthly on the 1st at midnight |
| `30 4 * * 1-5` | 4:30 AM on weekdays |

The default `Allow` lets a CronJob start another Job while the previous one runs. `Forbid` skips a scheduled start when the controller sees an active Job. The controller can miss a running Job, so use a lock if overlap would be unsafe. `Replace` requests background deletion of the old Job and starts a new one. Old Pods may still be terminating and writing to the same target.

Choosing among those policies is a business decision disguised as a YAML field. `Allow` says every scheduled time matters independently, even if work overlaps. `Forbid` says completion matters more than overlapping runs, and combines with `startingDeadlineSeconds` to decide whether a missed run should start late or be dropped. `Replace` says the latest run is more valuable than finishing the previous run. If you cannot explain that choice in one sentence, the CronJob probably needs a design review before it is trusted.

> **Stop and think**: You have a CronJob that runs a database backup every hour, but sometimes the backup takes 75 minutes. What happens when the next scheduled run triggers while the previous one is still running—and what happens 15 minutes later when the first backup finishes? Which fields would you set and why?

<details><summary>Check your answer</summary>

Choose `concurrencyPolicy: Forbid` to skip the hourly start while the backup is recorded as active. At minute 75 the missed start is already 900 seconds old. The controller looks strictly after the deadline cutoff, so `900` excludes that start. Catch-up is possible with no `startingDeadlineSeconds` or a value greater than the delay when the controller checks again. Use `300` to skip this late run.

</details>

```yaml
# Choose one concurrencyPolicy under CronJob spec:
spec:
  concurrencyPolicy: Allow    # Run concurrent Jobs (default)
  # concurrencyPolicy: Forbid # Skip while a Job is recorded as active
  # concurrencyPolicy: Replace # Request deletion, then start without waiting
```

| Policy | Behavior | Use Case |
|--------|----------|----------|
| `Allow` | Run concurrent Jobs | Independent tasks |
| `Forbid` | Skip while a Job is recorded as active. An eligible missed run may start later | Reduce resource contention |
| `Replace` | Request deletion and start a replacement. Pods may overlap | Latest data matters |

`startingDeadlineSeconds` handles missed schedules, not ordinary runtime. If the controller is unavailable, the cluster is under pressure, or the CronJob is otherwise delayed, this field tells Kubernetes how long after the scheduled time a run is still worth starting. A short deadline is useful for work that loses value quickly, such as frequent cache refreshes; a longer deadline is better for work that must eventually happen, such as compliance exports.

This field is especially important after outages. Without `startingDeadlineSeconds`, missed occurrences have no deadline: on recovery the controller starts at most one Job for the most recent missed schedule (earlier missed schedules are never started), and if more than 100 schedules were missed it emits a `TooManyMissedTimes` Warning event while still starting that most recent one. The controller reacts to events and queues the next check for the scheduled time. Very short deadlines can expire before reconciliation. Kubernetes documentation cautions against values below 10 seconds.

```yaml
# Field snippet under CronJob spec:
spec:
  startingDeadlineSeconds: 100  # Must start within 100s of schedule
```

Setting `spec.suspend: true` pauses new scheduled Jobs. Existing Jobs keep running, so check them before testing the template manually. Schedules that pass during suspension count as missed. On resume, the controller can start the most recent eligible missed run immediately if the concurrency policy permits. With no `startingDeadlineSeconds`, that run has no age limit.

**If catch-up would be harmful, keep the CronJob suspended until the latest missed start is outside the deadline.** Set `startingDeadlineSeconds` while suspended and check the schedule and time zone against cluster time. Even a 30-second deadline allows a missed 12:00 run to start at 12:00:10. For an every-minute schedule with that deadline, resume after 12:00:30 and before 12:01 only if the 12:01 run is safe. Each new missed minute opens another window. If you cannot verify a safe gap, leave the CronJob suspended until the workload can safely handle a late start.

## Retry, Cleanup, and Debugging Behavior

Troubleshooting batch workloads begins by identifying which controller state you are looking at. A CronJob may be healthy while the Job it created is failing, and a Job may be retrying while individual Pods have already terminated. Start broad with `k get cronjobs`, `k get jobs`, and labels, then narrow to `k describe`, logs, events, and Pod status. This order prevents a common mistake: reading the newest Pod log and assuming it explains the entire Job history.

The controller hierarchy is your map. CronJob status answers scheduling questions, Job status answers completion and retry questions, Pod status answers scheduling and container lifecycle questions, and container logs answer application questions. Moving down the hierarchy too early wastes time because an application log cannot tell you why the CronJob never created a Job. Moving up too late also wastes time because a healthy CronJob does not prove the created Pod had permission to read a ConfigMap or write output.

```bash
# Pattern commands: replace my-job with your Job name
# List jobs
k get jobs

# List cronjobs
k get cronjobs

# Get job pods
k get pods -l batch.kubernetes.io/job-name=my-job

# Check job status
k describe job my-job

# Watch job completion (press Ctrl+C to exit)
k get job my-job -w
```

Logs are easiest when the Job has exactly one active or completed Pod, because `k logs job/my-job` can find the Pod for you. When there have been multiple retries, use the `batch.kubernetes.io/job-name` label to list Pods and inspect the specific Pod that failed in the way you care about (the unprefixed `job-name` label is still set for compatibility, but has been deprecated since Kubernetes 1.27). With `restartPolicy: OnFailure`, remember that the same Pod may contain restarted container attempts, so look at restart counts and previous logs before the Job reaches `backoffLimit` and terminates the Pod. <!-- exam-version-literal: historical 1.27 -->

Events explain what logs cannot. An image pull error, failed scheduling decision, missing ConfigMap, denied volume mount, or exceeded deadline may happen before your application starts, so there may be no useful application log at all. `k describe` combines status and events in one view, which is why it should be part of every Job investigation. If the container never ran, the fix is usually in the Pod template, permissions, image reference, or cluster capacity rather than in the application script.

```bash
# Pattern commands: replace my-job and my-job-abc12 with your Job and Pod names
# Get logs from job's pod
k logs job/my-job

# Get logs from specific pod
k logs my-job-abc12

# Follow logs
k logs -f job/my-job
```

A manual trigger bypasses CronJob concurrency checks in both directions. It can start alongside a scheduled Job, and `Forbid` does not count the manual Job as active. Check that concurrent execution is safe before triggering. The preview below reads the template. A live test in the lab checks image pulls, commands and mounts. `k create job --from=cronjob/...` sets an owner reference, so history limits and CronJob deletion also affect the manual Job.

This distinction is useful in incident response because it narrows the search quickly. If a manual trigger fails the same way as the scheduled run, focus on the Job template and dependencies. If a manual trigger succeeds but the scheduled run did not appear, focus on the CronJob schedule, suspension state, deadline, time zone, and controller events. Separating those two failure classes keeps you from rewriting working container commands while the real problem is a scheduling rule.

```bash
# Pattern command: replace daily-backup with an existing CronJob name
# Preview the Job without starting a backup
k create job manual-backup --from=cronjob/daily-backup --dry-run=client -o yaml
```

Cleanup should be designed, not treated as an afterthought. Finished Jobs and Pods are useful evidence, but they also create visual noise and consume API objects. Deleting a Job with `k delete job` also deletes the Pods it created, and deleting a CronJob removes the Jobs and Pods it created. CronJobs already default to `successfulJobsHistoryLimit: 3` and `failedJobsHistoryLimit: 1`; standalone Jobs have no automatic cleanup unless you set `ttlSecondsAfterFinished`, which removes finished Jobs (both `Complete` and `Failed`) and their Pods after the TTL expires. When both CronJob history limits and `ttlSecondsAfterFinished` are configured, whichever limit triggers first deletes the Job.

The right retention window depends on how quickly humans and monitoring systems notice failures. For a frequent cleanup job, keeping three successful runs and one failed run may be enough because the next failure will happen soon and alerts should fire promptly. For a monthly compliance export, you might keep more history or export evidence elsewhere before TTL removes the Job. Kubernetes retention settings should complement, not replace, logs, metrics, and external audit storage.

```bash
# Pattern commands: replace my-job and my-cronjob with your object names
# Preview deletion without changing either object
k delete job my-job --dry-run=client
k delete cronjob my-cronjob --dry-run=client

# Delete finished jobs (Complete or Failed) after TTL
# (Automatic if ttlSecondsAfterFinished is set)
```

When a Job will not complete, read it like a chain of contracts. The manifest must first pass API validation (a Job with `restartPolicy: Always` or an omitted `restartPolicy` is rejected at creation), then the Pod must schedule and pull its image, then the command must run and exit with the intended code while retries and time remain. A Pod stuck in `Pending` because of an unschedulable node or image pull failure has not failed its container and does **not** consume `backoffLimit` retries; a non-zero container exit code or OOM kill does.

The exit code contract is why shell wrappers deserve care. A command like `sh -c "step1; step2; echo done"` may print a happy message even when an earlier step failed, depending on how the shell is written. In production scripts, teams often use `set -e` or explicit error checks so the container exits non-zero when the work did not actually succeed. A zero exit status can turn a script failure into a successful Pod and a false completion.

```bash
# Pattern commands: replace my-job with your Job name
# Check status
k describe job my-job

# Common runtime issues on an existing Job:
# - Container command exits non-zero or hits OOMKilled (counts toward backoffLimit)
# - Image pull or scheduling fails (Pod stays Pending; does not consume backoffLimit)

# Inspect all available Pod logs. If none exist yet, check events.
k logs job/my-job --all-pods=true
```

> **What would happen if**: You create a Job with `backoffLimit: 6` (the default), `parallelism: 1`, and `restartPolicy: Never`. The container's script has a bug that always exits with code 1. Before running this, how many Pods do you expect from `k get pods -l batch.kubernetes.io/job-name=my-job`, and how does the timing behave?

<details><summary>Check your prediction</summary>

With `backoffLimit: 6` and `restartPolicy: Never`, Kubernetes creates **7 failed Pods** (1 initial attempt plus 6 retries—the Job fails once failed Pods exceed `backoffLimit`). Replacement Pods are created with an exponential back-off delay (`10s`, `20s`, `40s`, ..., capped at 10 minutes) before the Job enters `Failed` with reason `BackoffLimitExceeded`. With `restartPolicy: OnFailure`, kubelet restarts the container in the same Pod instead, and once the backoff limit is reached the Pod is terminated—so read its logs before termination or use `Never` while debugging.

</details>

```bash
# Pattern commands: replace my-job with your Job name
# Check backoffLimit
k get job my-job -o jsonpath='{.spec.backoffLimit}'

# If hitting limit, check why pods fail
k describe pods -l batch.kubernetes.io/job-name=my-job
```

CronJob failures require one extra question: did the schedule create a Job at all? If `lastScheduleTime` is empty or stale, inspect the schedule, suspension flag, deadline, and controller events. If Jobs exist but fail, shift your attention to the Job and Pods. This split keeps you from changing retry fields when the real issue is a suspended CronJob or a missed schedule.

Names can also guide the investigation. Jobs created by a CronJob normally include the CronJob name plus generated suffixes, and their Pods carry labels that link them back to the Job. Use owner references and labels instead of guessing from timestamps when several batch workloads run in the same namespace. This becomes important during outages, when several CronJobs may all create delayed or failed work around the same time.

```bash
# Pattern commands: replace my-cronjob with your CronJob name
# Check cronjob status
k describe cronjob my-cronjob

# Check last schedule time
k get cronjob my-cronjob -o jsonpath='{.status.lastScheduleTime}'

# Check if suspended
k get cronjob my-cronjob -o jsonpath='{.spec.suspend}'

# Preview resume. A missed run may start if the policy permits it.
k patch cronjob my-cronjob --dry-run=client -o yaml -p '{"spec":{"suspend":false}}'
```

Hypothetical scenario: a platform team schedules a nightly report generator as a CronJob with the default `Allow` policy because the YAML looks smaller and the first few runs finish quickly. At month end, each run takes longer, the next schedule creates another Job, and several Pods compete for the same database read replica until dashboard latency spikes. Set `concurrencyPolicy: Forbid`, add a runtime deadline, tune resource requests, and alert on skipped runs. Limit concurrent queries at the database if overlap would overload it.

## Patterns & Anti-Patterns

Good batch design starts by making the work idempotent. A Job may retry after a node failure or a container crash, and a CronJob creates a Job approximately once per scheduled time (so two runs or none are possible) and may create a later run after an earlier run partially completed. Once `activeDeadlineSeconds` expires, however, all running Pods are terminated and the Job enters `type: Failed` with reason `DeadlineExceeded`—it does not retry, because `activeDeadlineSeconds` takes precedence over `backoffLimit`. If your script can safely run twice and converge on the same result, Kubernetes retry behavior becomes an asset instead of a threat. If your script cannot tolerate duplicates, you need external locking, transaction boundaries, or a different workflow.

Idempotency does not mean the work has no side effects. It means repeated attempts produce an acceptable final state. Uploading a file to a deterministic object key, marking a database row processed inside a transaction, or writing output with a unique completion index can all be idempotent designs. Appending blindly to a report, deleting by a broad pattern, or charging a customer inside a retrying Job are dangerous unless the application uses safeguards beyond Kubernetes.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Single-completion Job | One migration, one backup test, one report export | The controller needs exactly one successful Pod and then stops | Keep `backoffLimit` low enough that a bad command fails visibly |
| Fixed parallel completions | Many independent shards or files | `completions` defines total work, `completionMode: Indexed` assigns shards, and `parallelism` sets desired concurrent Pods | Match parallelism to cluster capacity and downstream rate limits |
| Queue-driven workers | Work items live in Redis, a database table, or another queue | Kubernetes controls worker count while the queue controls item ownership | Workers must claim items atomically and exit cleanly when no work remains |
| CronJob with `Forbid` | Backups, cleanup, compaction, or reports that touch shared state | The controller skips starts while it sees an active Job. A missed run may start late | Lock shared state and alert on missed runs |

Anti-patterns usually come from treating Jobs as small Deployments or treating CronJobs as ordinary crontab lines. Kubernetes adds controller behavior, status, events, and garbage collection, but it also expects your manifest to define the lifecycle clearly. The safest review question is, "What happens if this command fails halfway through and Kubernetes tries again?"

Another useful review question is, "Who owns the result after the Pod exits?" A Job can tell you that a container exited successfully, but it cannot prove that the backup is restorable, the report is correct, or the cleanup deleted only intended data. Mature batch systems pair Kubernetes controller status with application-level verification, such as checksum validation, row counts, smoke queries, or a restore test. The controller proves execution; the application must prove business correctness.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Using a Deployment for finite migration work | The Pod restarts after success and the migration may run repeatedly | Use a Job with a clear command, retry limit, and cleanup policy |
| Leaving CronJob concurrency at `Allow` for shared-state work | Long runs overlap and compete for the same files, locks, or databases | Use `Forbid` and protect shared writes with a lock or safe concurrent updates |
| Setting high retries without observability | A broken command burns time and creates many failing Pods before anyone notices | Use a deliberate `backoffLimit`, inspect events, and alert on failed Jobs |
| Raising history limits too high or leaving standalone Jobs without TTL | Namespaces become cluttered and humans stop noticing real failures | Keep CronJob history limits small (defaults are 3 successful, 1 failed) and set `ttlSecondsAfterFinished` on standalone Jobs |

The pattern that scales best is the one whose failure mode you have rehearsed. A parallel image processor can retry individual shards if the output path includes the shard identity. A database backup should avoid overlap because two backup streams may overload storage and produce confusing evidence. A report generator may use `Replace` if only the newest data matters, but a cleanup job should rarely be replaced mid-delete unless the cleanup operation is explicitly transactional.

For CKAD, you will not build a complete production batch platform, but the same reasoning helps you answer scenario questions quickly. Identify whether the workload is finite or continuous, decide whether time is part of the requirement, choose the controller, then tune retry, concurrency, and cleanup. Most wrong answers violate one of those steps. They use a Deployment for finite work, forget overlap policy for scheduled work, or debug a Pod log when no Job was ever created.

## Decision Framework

Choose the controller by asking what "healthy" means. If healthy means "there should always be three Pods serving traffic," use a Deployment or another long-running controller. If healthy means "this task should eventually complete once," use a Job. If healthy means "a Job should be created on a calendar," use a CronJob. The controller should encode the desired lifecycle, not just happen to launch a container.

After you choose the controller, choose the failure budget for the work. Expensive or destructive jobs usually deserve fewer retries, stronger observability, and manual review when they fail. Cheap and idempotent jobs can often tolerate more retries because repeated attempts are safe and useful. The mistake is to copy retry values from an example without asking what a retry costs. A failed thumbnail job and a failed data migration do not deserve the same operational policy.

```text
Need the workload to keep running?
        |
        +-- yes --> Use a Deployment, StatefulSet, or another long-running controller.
        |
        +-- no --> Is the work scheduled repeatedly?
                  |
                  +-- no --> Use a Job with completions, parallelism, retry, and TTL rules.
                  |
                  +-- yes --> Use a CronJob with schedule, concurrency, deadline, and history rules.
```

| Decision | Prefer This | Avoid This |
|----------|-------------|------------|
| One migration must complete once | Job with `parallelism: 1`, deliberate retries, and an idempotent or locked migration | Deployment that restarts the migration container forever |
| Hourly backup sometimes exceeds one hour | CronJob with `concurrencyPolicy: Forbid` and a backup lock | Default overlap that launches competing backup Pods |
| Cache refresh where newest run matters most | CronJob with `Replace` after checking termination safety | Killing non-idempotent work without cleanup guarantees |
| Hundreds of independent files need processing | Job with fixed `completions`, `completionMode: Indexed`, and bounded `parallelism` | One enormous Pod that serializes everything and hides partial failures |
| Queue workers consume until empty | Job with `parallelism` and queue-aware worker logic | Assuming Kubernetes knows how many external queue items remain |

For CKAD speed, build a mental template that you can adapt under pressure. Create or generate the object, inspect the nested spec, set lifecycle controls, run it, then diagnose from controller to Pod. The exam rarely rewards exotic features; it rewards clear resource choice, valid YAML, and practical debugging. In real clusters, the same habits prevent batch jobs from becoming silent background hazards.

For production speed, make the template readable enough that the next engineer can audit it under stress. Put the important lifecycle decisions in fields, not only in comments or runbooks. A CronJob with explicit concurrency, deadline, history, and time-zone behavior is easier to review than a minimal manifest whose behavior depends on defaults. Defaults are not bad, but hidden defaults are expensive when a scheduled task fails at an inconvenient hour and the responder has to infer the original intent.

## Did You Know?

- **Indexed Jobs expose a completion index.** In indexed completion mode, each Pod can know its index through `JOB_COMPLETION_INDEX`, which is useful when you shard data and want each Pod to process a different partition.
- **CronJobs support time zones in modern Kubernetes.** The `spec.timeZone` field lets you say that a business schedule should run in a named time zone instead of relying on the controller's local clock behavior.
- **The `activeDeadlineSeconds` field limits the whole Job runtime.** If the deadline expires, Kubernetes terminates active Pods for that Job even if some individual attempts were still making progress.
- **CronJob history limits and Job TTL solve different cleanup problems.** History limits decide how many Jobs a CronJob keeps, while `ttlSecondsAfterFinished` lets the TTL controller remove finished Jobs after a configured delay.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| `restartPolicy: Always` in a Job template | The author copies a Pod or Deployment template and forgets that Jobs must finish | Use `Never` when separate failed Pods help debugging, or `OnFailure` when in-Pod restarts are acceptable |
| Leaving `backoffLimit` implicit for risky commands | The default feels harmless during creation but can hide repeated application failures | Set an explicit retry limit that matches the cost and safety of the operation |
| Using the wrong cron field for business time | Cron expressions are compact, and UTC or time zone assumptions are easy to miss | Validate the expression, set `spec.timeZone` when needed, and verify `status.lastScheduleTime` after the first scheduled run (a manual Job only tests the template) |
| Leaving standalone Jobs without TTL or raising CronJob history limits too high | Standalone Jobs have no automatic cleanup, and high CronJob limits accumulate finished objects | Set `ttlSecondsAfterFinished` on standalone Jobs and keep `successfulJobsHistoryLimit` (default 3) and `failedJobsHistoryLimit` (default 1) bounded |
| Allowing overlap for shared-state tasks | `Allow` is the default, and short test runs do not reveal month-end runtime | Use `Forbid` and a lock if overlap is unsafe. Set `startingDeadlineSeconds` to limit how late a run can start |
| Debugging only the newest Pod log | Retries create several Pods or restarts, and the newest attempt may not show the first error | Inspect Job status, events, all Pods with the `batch.kubernetes.io/job-name` label, and previous logs before `OnFailure` terminates the Pod |
| Treating `startingDeadlineSeconds` as a runtime limit | The field name sounds like a general timeout, but it controls missed starts | Use `activeDeadlineSeconds` for runtime limits and `startingDeadlineSeconds` for late schedules |

## Quiz

<details><summary>Your team deploys a database migration as a Job, but the manifest uses <code>restartPolicy: Always</code> because it was copied from a Deployment. What happens, and what should you change?</summary>

The API server rejects the Job because the Pod template for a Job must use `Never` or `OnFailure`. A Job needs Pods that can finish so the controller can count completions, and `Always` describes long-running behavior instead. Use `Never` if you want each failed attempt preserved as a separate Pod for easier postmortem inspection. Use `OnFailure` if restarting inside the same Pod is acceptable and you want fewer replacement Pods.

</details>

<details><summary>Your operations team needs a log cleanup script to run at 4:30 AM on weekdays only, and the cleanup sometimes takes more than a day. What schedule and concurrency policy would you choose?</summary>

The schedule is `30 4 * * 1-5`, which means minute 30, hour 4, any day of month, any month, Monday through Friday. For the concurrency policy, choose `Forbid` and lock the target if concurrent cleanup would be unsafe. `Allow` could stack multiple cleanups against the same filesystem or database, and `Replace` could terminate a cleanup halfway through. When the long cleanup finishes, the most recent missed run can still start if it falls inside the `startingDeadlineSeconds` window or no deadline is set.

</details>

<details><summary>You need to process 100 images through a thumbnail generator, each image takes about 10 seconds, and the cluster can handle five extra Pods. How should you configure the Job and what must the application handle?</summary>

Set `completions: 100` and `parallelism: 5` so Kubernetes normally runs up to five Pods while it works toward 100 successful completions. The application still needs a reliable way to map each completion to a specific image, such as `completionMode: Indexed` or an external queue. Without that mapping, five Pods may all process the same image or skip work. The controller manages completion counts; your application must manage business item ownership.

</details>

<details><summary>A CronJob runs every five minutes with <code>successfulJobsHistoryLimit: 100</code>, and standalone Jobs in the same namespace have no TTL, so finished Jobs and Pods are piling up. Which controls should you change or add, and how do they interact?</summary>

Lower `successfulJobsHistoryLimit` on the CronJob (the default is `3`, and `failedJobsHistoryLimit` defaults to `1`). Add `ttlSecondsAfterFinished` on standalone Jobs—and under `jobTemplate.spec` if you also want CronJob-created finished Jobs (`Complete` or `Failed`) deleted after a time delay. CronJob history limits cap retention by count, while TTL removes finished Jobs by age; when both apply, whichever limit is reached first deletes the Job and its Pods.

</details>

<details><summary>A scheduled backup did not run during a short control-plane outage, and now the CronJob shows no new Job for that schedule. What fields and status would you inspect before changing the image or command?</summary>

First inspect the CronJob with `k describe cronjob` and check `status.lastScheduleTime`, `spec.suspend`, `spec.schedule`, `spec.timeZone`, and `spec.startingDeadlineSeconds`. If the missed schedule reached the starting deadline, Kubernetes skips it rather than starting late. If the CronJob is suspended, no future schedules are created until it is resumed—and on resume the latest eligible missed run can start immediately if the concurrency policy permits. Only after confirming that a Job was actually created should you move to image, command, Pod, and log debugging.

</details>

<details><summary>A Job with <code>restartPolicy: Never</code> and a failing command has several failed Pods. A teammate wants to delete the Job and recreate it immediately. What should you inspect first?</summary>

Inspect `k describe job`, list Pods with `k get pods -l batch.kubernetes.io/job-name=<name>`, and read logs from the failed Pods before deleting evidence. A Pod that cannot be scheduled or cannot pull its image stays `Pending` and does not consume a `backoffLimit` retry—inspect Pod events for those—whereas separate failed Pods under `Never` preserve each runtime attempt's exit status and logs. You should also check `backoffLimit` and any deadline fields to understand whether Kubernetes stopped retrying as configured. Recreating the Job too quickly can erase the trail that explains the root cause.

</details>

<details><summary>Your team is deciding between a Deployment, a Job, and a CronJob for a nightly report generator that exits after publishing a file. Which controller fits, and when would the answer change?</summary>

A CronJob fits because the work is finite and recurring on a schedule. A plain Job would fit for a one-time report, but it would not create future runs by itself. A Deployment would be the wrong default because the desired state is not a continuously running Pod; the report command should exit after success. Use a Deployment for a continuous service that watches for requests or queue messages.

</details>

## Hands-On Exercise

On a fresh Kubernetes {{exam-version ckad}} cluster, you will create a one-time Job, trigger a CronJob manually, and run parallel indexed completions. Predict how API validation, retry limits, image pulls, `Forbid`, and `suspend` affect the Jobs you see. Finish by building a backup CronJob with history limits and TTL cleanup.

### Setup

Use a new Bash session with Docker, kind v0.33.0 and compatible `kubectl`. Setup creates an isolated Kubernetes 1.37.0 cluster. In the lab, `k` runs kubectl with an explicit private kubeconfig and namespace. Stop on any error except the expected rejection in Drill 4. <!-- exam-version-literal: example 1.37 -->

```bash
unalias k 2>/dev/null || true
k() {
  [[ -n ${JOBS_LAB_NODE_ID:-} && -f ${JOBS_LAB_DIR:-}/kubeconfig ]] ||
    { echo "No active lab. Run Setup first." >&2; return 1; }
  command kubectl --kubeconfig="$JOBS_LAB_DIR/kubeconfig" -n jobs-lab "$@"
}
start_jobs_lab() {
  [[ -z ${JOBS_LAB_DIR:-} ]] || { echo "Setup already started. Use the existing lab or follow Recovery below." >&2; return 1; }
  JOBS_LAB_DAEMON=$(docker info --format '{{.ID}}') && [[ -n $JOBS_LAB_DAEMON ]] ||
    { echo "Cannot identify the Docker daemon. Check docker info and retry." >&2; return 1; }
  JOBS_LAB_DIR=$(mktemp -d /tmp/ckad-jobs.XXXXXXXX) || { echo "Cannot create the lab directory. Check /tmp permissions and free space." >&2; return 1; }
  unset JOBS_LAB_NODE_ID
  JOBS_LAB_CLUSTER=jobs-$(basename "$JOBS_LAB_DIR" | tr '[:upper:].' '[:lower:]-')
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$JOBS_LAB_CLUSTER" \
    --kubeconfig "$JOBS_LAB_DIR/kubeconfig" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || {
      echo "Could not create $JOBS_LAB_CLUSTER. Check kind get clusters and follow the recovery steps below for $JOBS_LAB_DIR." >&2
      return 1
    }
  kubectl --kubeconfig="$JOBS_LAB_DIR/kubeconfig" create namespace jobs-lab &&
    kubectl --kubeconfig="$JOBS_LAB_DIR/kubeconfig" -n jobs-lab wait --for=create serviceaccount/default --timeout=60s &&
    JOBS_LAB_NODE_ID=$(docker inspect --format '{{.Id}}' "$JOBS_LAB_CLUSTER-control-plane") &&
    [[ -n $JOBS_LAB_NODE_ID ]] ||
    { echo "Lab setup incomplete. Follow Recovery below." >&2; return 1; }
}
cleanup_jobs_lab() {
  [[ -n ${JOBS_LAB_DIR:-} ]] || { echo "Nothing left to clean up."; return 0; }
  [[ -n ${JOBS_LAB_NODE_ID:-} ]] || { echo "No node ID recorded. Nothing removed. Follow the recovery steps below." >&2; return 1; }
  [[ $JOBS_LAB_DIR =~ ^/tmp/ckad-jobs\.[[:alnum:]]{8}$ &&
     ${JOBS_LAB_CLUSTER:-} == "jobs-$(basename "$JOBS_LAB_DIR" | tr '[:upper:].' '[:lower:]-')" ]] ||
    { echo "Lab directory and cluster name do not match. Check the original setup variables." >&2; return 1; }
  if [[ -z ${JOBS_LAB_DAEMON:-} || $(docker info --format '{{.ID}}') != "$JOBS_LAB_DAEMON" ]]; then
    echo "Cannot confirm the original Docker daemon. Reconnect to it and retry cleanup." >&2; return 1
  fi
  [[ $(docker inspect --format '{{.Id}}' "$JOBS_LAB_CLUSTER-control-plane") == "$JOBS_LAB_NODE_ID" ]] ||
    { echo "Cannot confirm the original node. Nothing removed. Follow the recovery steps below." >&2; return 1; }
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$JOBS_LAB_CLUSTER" --kubeconfig "$JOBS_LAB_DIR/kubeconfig" ||
    { echo "Could not delete $JOBS_LAB_CLUSTER. Fix the error and retry cleanup." >&2; return 1; }
  { [[ ! -e $JOBS_LAB_DIR/kubeconfig ]] || rm -- "$JOBS_LAB_DIR/kubeconfig"; } &&
    rmdir -- "$JOBS_LAB_DIR" ||
    { echo "Check the lab directory for remaining files. Follow Recovery below." >&2; return 1; }
  echo "Removed $JOBS_LAB_CLUSTER"
  unset JOBS_LAB_DIR JOBS_LAB_CLUSTER JOBS_LAB_NODE_ID JOBS_LAB_DAEMON
}
start_jobs_lab && k version
```

**Recovery after a failed start.** Stop before Task 1. Keep the same shell and the variables from Setup.

1. Check that `docker info --format '{{.ID}}'` prints the value of `$JOBS_LAB_DAEMON`. Run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for the exact name from `echo "$JOBS_LAB_CLUSTER"`. If either check fails, reconnect to the original daemon and retry.
2. If kind reported that the name already existed, leave that cluster alone. Otherwise, only if the name is listed and you can confirm this run created it, run `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$JOBS_LAB_CLUSTER" --kubeconfig "$JOBS_LAB_DIR/kubeconfig"`. Check the list again. Stop if ownership is uncertain or deletion failed.
3. Once this run has no cluster left, remove its kubeconfig if present with `rm -- "$JOBS_LAB_DIR/kubeconfig"`, then run `rmdir -- "$JOBS_LAB_DIR"`. After removal succeeds, run `unset JOBS_LAB_DIR JOBS_LAB_CLUSTER JOBS_LAB_NODE_ID JOBS_LAB_DAEMON` and repeat Setup for a fresh name.

### Task 1: Run and Inspect a One-Time Job

Start with the smallest useful Job: one Pod, one successful completion, one log stream to inspect. Before running the command, predict which objects will exist after completion, what Job condition will be set, and what phase the Pod will be in.

```bash
# Create a job that simulates a database backup
k create job db-backup --image=busybox:1.36 -- sh -c "echo 'Backing up database' && sleep 5 && echo 'Backup complete'"

# Wait for completion
k wait --for=condition=complete job/db-backup --timeout=60s
k get job db-backup

# Check logs
k logs job/db-backup
```

<details><summary>Solution notes for Task 1</summary>

After completion, you should have the `db-backup` Job (`1/1`, `Complete` condition) and one owned Pod in the `Succeeded` phase, with logs showing both `Backing up database` and `Backup complete`. If the wait times out, describe the Job and list Pods with `-l batch.kubernetes.io/job-name=db-backup` before changing anything.

</details>

### Task 2: Create a CronJob and Trigger It Manually

Now create a scheduled controller, and test the template immediately with a manual Job instead of waiting for the top of the hour. Predict who owns `manual-cleanup` before checking `ownerReferences`.

```bash
# Create cronjob for hourly cleanup
k create cronjob hourly-cleanup \
  --image=busybox:1.36 \
  --schedule="0 * * * *" \
  -- sh -c 'echo "Cleanup at $(date)"'

# Manually trigger for testing
k create job manual-cleanup --from=cronjob/hourly-cleanup

# Check results and owner reference
k get jobs
k wait --for=condition=complete job/manual-cleanup --timeout=60s
k logs job/manual-cleanup
k get job manual-cleanup -o jsonpath='owner={.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name}{"\n"}'
```

<details><summary>Solution notes for Task 2</summary>

`manual-cleanup` should complete and print a real timestamp (`Cleanup at ...`, not literal `$(date)`), and its `ownerReferences` points to `CronJob/hourly-cleanup`—meaning CronJob history limits and deleting `hourly-cleanup` also govern the manual Job. This proves the Job template works, not that the hourly schedule has fired; use `k describe cronjob hourly-cleanup` to inspect schedule status, `lastScheduleTime`, and events.

</details>

### Task 3: Run a Parallel Job

The next manifest runs an indexed parallel Job so you can observe completions, active Pods, and completed indexes. Send the manifest directly to kubectl on standard input.

```bash
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: parallel-process
spec:
  completions: 6
  parallelism: 2
  completionMode: Indexed
  template:
    spec:
      containers:
      - name: worker
        image: busybox:1.36
        command: ["sh", "-c", "echo Processing item $JOB_COMPLETION_INDEX && sleep 3"]
      restartPolicy: Never
EOF

k wait --for=create pod -l batch.kubernetes.io/job-name=parallel-process --timeout=30s
k get pods -l batch.kubernetes.io/job-name=parallel-process
k wait --for=condition=complete job/parallel-process --timeout=60s
k get job parallel-process
k get job parallel-process -o jsonpath='completedIndexes={.status.completedIndexes}{"\n"}'
```

<details><summary>Solution notes for Task 3</summary>

The Job targets six completions with `parallelism: 2` and `completionMode: Indexed`, so it finishes with `6/6` and `completedIndexes=0-5`. The wait confirms a matching Pod exists. Read the phases to see which Pods are still active.

</details>

### Task 4: Practice Focused CKAD Drills

Before running each drill below, predict the controller behavior—how many failed Pods `retry-job` leaves, whether an image pull failure uses up `backoffLimit`, what happens after `no-overlap` finishes its 75-second run, and what happens the moment `suspend-demo` is resumed. Keep the solution notes closed until you have made your prediction.

```bash
# Drill 1: Create and verify a one-shot Job
# Predict first: how many completions and what log output do you expect?
k create job hello-job --image=busybox:1.36 -- echo "Hello from job"
k wait --for=condition=complete job/hello-job --timeout=60s
k get job hello-job
k logs job/hello-job
k delete job hello-job
```

```bash
# Drill 2: Create an every-minute CronJob and wait in a bounded loop for its scheduled Job
# Predict first: when should its first scheduled Job appear?
k create cronjob every-minute --image=busybox:1.36 --schedule="* * * * *" -- date -u +scheduled-run=%FT%TZ

jobs_for() {
  k get jobs --sort-by=.metadata.creationTimestamp -o jsonpath="{range .items[?(@.metadata.ownerReferences[0].name==\"$1\")]}{.metadata.name}{'\n'}{end}"
}
wait_for_job() {
  local names name
  for _ in {1..30}; do
    names=$(jobs_for "$1") || return 1
    for name in $names; do
      if [[ $name != "${2:-}" ]]; then
        echo "$name"
        return 0
      fi
    done
    sleep 3
  done
  echo "Timed out waiting for a Job from $1. Check CronJob events." >&2
  return 1
}
EVERY_MINUTE_JOB=$(wait_for_job every-minute) &&
  k wait --for=condition=complete "job/$EVERY_MINUTE_JOB" --timeout=60s &&
  k logs "job/$EVERY_MINUTE_JOB" &&
  k delete cronjob every-minute
```

```bash
# Drill 3: Controlled failure with backoffLimit: 3 and restartPolicy: Never
# Predict first: how many failed Pods will exist when the Job fails?
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: retry-job
spec:
  backoffLimit: 3
  template:
    spec:
      containers:
      - name: fail
        image: busybox:1.36
        command: ["sh", "-c", "echo 'Trying...' && exit 1"]
      restartPolicy: Never
EOF

k wait --for=condition=failed job/retry-job --timeout=180s
k get pods -l batch.kubernetes.io/job-name=retry-job
k get job retry-job -o jsonpath='failed={.status.failed}{"\n"}{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
k delete job retry-job
```

```bash
# Drill 4: Two broken Job manifests
# Predict first: does restartPolicy: Always fail at creation, and does ImagePullBackOff increment status.failed?
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: invalid-restart-job
spec:
  template:
    spec:
      containers:
      - name: app
        image: busybox:1.36
        command: ["echo", "never runs"]
      restartPolicy: Always
EOF

cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: bad-image-job
spec:
  backoffLimit: 1
  template:
    spec:
      containers:
      - name: app
        image: registry.invalid/nope:1
      restartPolicy: Never
EOF

k wait --for=create pod -l batch.kubernetes.io/job-name=bad-image-job --timeout=30s
k wait pod -l batch.kubernetes.io/job-name=bad-image-job --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=ImagePullBackOff --timeout=120s &&
  echo "Observed ImagePullBackOff"
k get pod -l batch.kubernetes.io/job-name=bad-image-job -o jsonpath='phase={.items[0].status.phase} reason={.items[0].status.containerStatuses[0].state.waiting.reason}{"\n"}'
k get job bad-image-job -o jsonpath='failed={.status.failed} active={.status.active}{"\n"}'
k delete job bad-image-job
```

```bash
# Drill 5: Parallel Job with completions: 5 and parallelism: 2
# Predict first: how many Pods can run at once, and how many must succeed?
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: parallel
spec:
  completions: 5
  parallelism: 2
  template:
    spec:
      containers:
      - name: worker
        image: busybox:1.36
        command: ["sh", "-c", "echo Worker done && sleep 2"]
      restartPolicy: Never
EOF

k wait --for=create pod -l batch.kubernetes.io/job-name=parallel --timeout=30s
k get pods -l batch.kubernetes.io/job-name=parallel
k wait --for=condition=complete job/parallel --timeout=60s
k get job parallel
k delete job parallel
```

```bash
# Drill 6: Forbid with a 75-second run on a one-minute schedule
# Predict first: what happens during the 75s run, and what happens right after it completes?
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: CronJob
metadata:
  name: no-overlap
spec:
  schedule: "* * * * *"
  timeZone: Etc/UTC
  concurrencyPolicy: Forbid
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: worker
            image: busybox:1.36
            command: ["sh", "-c", "echo 'Start' && sleep 75 && echo 'Done'"]
          restartPolicy: Never
EOF

k get cronjob no-overlap -o jsonpath='policy={.spec.concurrencyPolicy}{"\n"}'
sample_first_run() {
  local samples count complete
  MAX_ACTIVE=0
  for _ in {1..30}; do
    samples=$(k get jobs -o jsonpath='{range .items[?(@.metadata.ownerReferences[0].name=="no-overlap")]}{.status.active}{"\n"}{end}') || return 1
    count=$(awk '$1 >= 1 {n++} END {print n+0}' <<<"$samples") || return 1
    if (( count > MAX_ACTIVE )); then MAX_ACTIVE=$count; fi
    complete=$(k get job "$FIRST_JOB" -o jsonpath='{.status.conditions[?(@.type=="Complete")].status}') || return 1
    if [[ $complete == True ]]; then
      echo "max_sampled_active=$MAX_ACTIVE"
      [[ $MAX_ACTIVE == 1 ]] || { echo "Expected a peak of one active Job." >&2; return 1; }
      return 0
    fi
    sleep 5
  done
  echo "Timed out waiting for $FIRST_JOB to complete." >&2
  return 1
}
job_times() {
  k get job "$1" -o jsonpath='{.metadata.annotations.batch\.kubernetes\.io/cronjob-scheduled-timestamp}{" "}{.metadata.creationTimestamp}'
}
check_catch_up() {
  local times scheduled created
  times=$(job_times "$1") && read -r scheduled created <<<"$times" || return 1
  echo "$1 scheduled=$scheduled boundary=$2 created=$created"
  [[ -n $scheduled && -n $2 && -n $created && $scheduled < $2 && ! $created < $2 ]] ||
    { echo "Expected a missed start followed by creation at or after the boundary." >&2; return 1; }
  [[ -z ${3:-} || $scheduled == "$3" ]] ||
    { echo "Expected the missed minute $3, got $scheduled." >&2; return 1; }
  echo "catch_up=$1"
}
FIRST_JOB=$(wait_for_job no-overlap) &&
  sample_first_run &&
  FINISHED=$(k get job "$FIRST_JOB" -o jsonpath='{.status.completionTime}') &&
  echo "$FIRST_JOB completed=$FINISHED" &&
  SECOND_JOB=$(wait_for_job no-overlap "$FIRST_JOB") &&
  check_catch_up "$SECOND_JOB" "$FINISHED" &&
  k delete cronjob no-overlap
```

```bash
# Drill 7: Suspend, wait past a scheduled minute, then resume
# Predict first: after waiting past one minute while suspended and patching suspend=false, how soon does a Job appear?
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: CronJob
metadata:
  name: suspend-demo
spec:
  schedule: "* * * * *"
  timeZone: Etc/UTC
  suspend: true
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: worker
            image: busybox:1.36
            command: ["echo", "Resumed catch-up"]
          restartPolicy: Never
EOF

wait_past_minute() {
  local now
  [[ $1 == ????-??-??T??:??:??Z ]] || return 1
  for _ in {1..45}; do
    # The API server supplies the timestamp without storing a ConfigMap.
    now=$(k create configmap clock-probe --dry-run=server -o jsonpath='{.metadata.creationTimestamp}') || return 1
    [[ $now == ????-??-??T??:??:??Z ]] || return 1
    # Leave time to check for Jobs and resume before the following minute.
    if [[ ${now:0:16} > ${1:0:16} && ${now:17:2} > 04 && ${now:17:2} < 25 ]]; then
      echo "$now"
      return 0
    fi
    sleep 2
  done
  echo "Timed out waiting for the next cluster minute." >&2
  return 1
}
SUSPENDED_AT=$(k get cronjob suspend-demo -o jsonpath='{.metadata.creationTimestamp}') &&
  RESUME=$(wait_past_minute "$SUSPENDED_AT") &&
  MISSED=${RESUME:0:16}:00Z &&
  echo "suspended_at=$SUSPENDED_AT missed=$MISSED" &&
  SUSPENDED_JOBS=$(jobs_for suspend-demo) &&
  { [[ -z $SUSPENDED_JOBS ]] || { echo "Unexpected Jobs while suspended: $SUSPENDED_JOBS" >&2; false; }; } &&
  echo "jobs_while_suspended=0" &&
  k patch cronjob suspend-demo -p '{"spec":{"suspend":false}}' &&
  RESUMED_JOB=$(wait_for_job suspend-demo) &&
  check_catch_up "$RESUMED_JOB" "$RESUME" "$MISSED" &&
  k wait --for=condition=complete "job/$RESUMED_JOB" --timeout=60s &&
  k logs "job/$RESUMED_JOB" &&
  k delete cronjob suspend-demo --cascade=foreground --timeout=90s
```

<details><summary>Solution notes for Task 4</summary>

- **Drill 1 (`hello-job`)**: Completes once and prints `Hello from job`.
- **Drill 2 (`every-minute`)**: Creates a scheduled Job on the next minute tick; deleting the CronJob deletes its owned Job too.
- **Drill 3 (`retry-job`)**: With `backoffLimit: 3` and `restartPolicy: Never`, you see **4 failed Pods** (the initial attempt plus 3 retries after 10s, 20s, and 40s). In `.status.conditions`, `FailureTarget=True BackoffLimitExceeded` appears first. It signals that the controller has decided to fail the Job. Once all its Pods have terminated, the controller adds the final `Failed=True BackoffLimitExceeded` condition. Use the drill’s `jsonpath` query because `k describe job` omits the conditions.
- **Drill 4 (`restartPolicy: Always` vs `bad-image-job`)**: The API server rejects `restartPolicy: Always` at creation (`valid values: "OnFailure", "Never"`). By contrast, `bad-image-job` stays `Pending` with pull errors and `ImagePullBackOff` between retries. Expect empty `status.failed` and `active=1`—image pull failures do **not** consume `backoffLimit`.
- **Drill 5 (`parallel`)**: Targets up to two active Pods at a time until 5 completions succeed.
- **Drill 6 (`no-overlap`)**: Expect `max_sampled_active=1`. Five-second samples of `status.active` miss brief overlap and exclude terminating Pods. Compare the second Job’s scheduled time with the first Job’s completion and the second Job’s creation. With no deadline, the missed minute can run after completion.
- **Drill 7 (`suspend-demo`)**: Expect zero Jobs while suspended. The loop uses server-side dry runs to watch the API server’s clock. If the CronJob was created at 12:00:58 UTC and the server reports 12:01:06, the missed start was 12:01:00, whatever the workstation clock says. With no active Job or deadline, resuming can start that run. The Job’s `batch.kubernetes.io/cronjob-scheduled-timestamp` annotation must match `missed` exactly. A normal 12:02 run would fail this check.

Both drills compare UTC timestamps in this single-node lab. Look for `scheduled < boundary <= created`. The boundary is the first Job’s completion in Drill 6 and the server sample taken while still suspended in Drill 7. The empty Job list before the patch matters because creation timestamps alone cannot establish the order of separate API operations.

</details>

### Task 5: Build a Complete Backup CronJob

The final task combines a ConfigMap-provided script, a CronJob, `Forbid` concurrency, history limits (`3` successful, `1` failed), and `ttlSecondsAfterFinished: 3600` (one hour, long enough for three five-minute runs to remain before TTL expires; whichever limit triggers first deletes a finished Job). In a real cluster, you would also add service account permissions, resource requests, storage credentials from a safe Secret workflow, and monitoring.

Notice that the example still uses BusyBox and simulated output. That is deliberate because the learning target is Kubernetes controller behavior, not storage integration. In a real backup system, the script would need authenticated storage access, encryption decisions, restore validation, and alerting when the backup cannot be verified. The Kubernetes CronJob is the scheduler and execution envelope; it is not a complete backup product by itself.

```bash
# 1. Create configmap with backup script
k create configmap backup-script --from-literal=script.sh='#!/bin/sh
echo "Starting backup at $(date)"
echo "Compressing data..."
sleep 3
echo "Uploading to storage..."
sleep 2
echo "Backup complete at $(date)"
'

# 2. Create CronJob using the script
cat << 'EOF' | k create -f -
apiVersion: batch/v1
kind: CronJob
metadata:
  name: backup-system
spec:
  schedule: "*/5 * * * *"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      ttlSecondsAfterFinished: 3600
      template:
        spec:
          containers:
          - name: backup
            image: busybox:1.36
            command: ["sh", "/scripts/script.sh"]
            volumeMounts:
            - name: scripts
              mountPath: /scripts
          restartPolicy: OnFailure
          volumes:
          - name: scripts
            configMap:
              name: backup-script
EOF

# 3. Test with manual trigger
k create job test-backup --from=cronjob/backup-system

# 4. Check logs
k wait --for=condition=complete job/test-backup --timeout=60s
k logs job/test-backup

# 5. Verify concurrency, history limits and TTL
k get cronjob backup-system -o jsonpath='policy={.spec.concurrencyPolicy} successful={.spec.successfulJobsHistoryLimit} failed={.spec.failedJobsHistoryLimit} ttl={.spec.jobTemplate.spec.ttlSecondsAfterFinished}{"\n"}'

# Cleanup Task 5 objects
k delete job test-backup
k delete cronjob backup-system
k delete configmap backup-script
```

<details><summary>Solution notes for Task 5</summary>

The manual trigger should create `test-backup`, run the script from the ConfigMap, and print the backup steps. The CronJob should show `policy=Forbid`, `successful=3`, `failed=1`, and `ttl=3600`. Whichever retention threshold is reached first—history limits or TTL—removes a finished Job (whether `Complete` or `Failed`) and its Pods, leaving the CronJob itself intact.

</details>

### Cleanup

Run `cleanup_jobs_lab` twice. The first call checks the Docker daemon and node ID before deleting the private cluster, including its namespace and all remaining objects. The second reports that cleanup is already complete.

```bash
cleanup_jobs_lab
cleanup_jobs_lab
```

### Success Criteria

- [ ] You can create a one-time Job, wait for completion, and read its logs through the Job reference.
- [ ] You can create a CronJob and manually trigger a Job from its template for fast validation.
- [ ] You can explain how `completions` and `parallelism` interact in a fixed-size batch.
- [ ] You can diagnose a failing Job by checking Job status, labeled Pods, events, logs, and retry limits.
- [ ] You can configure a CronJob with a concurrency policy, history limits, and finished-Job cleanup.
- [ ] You can clean up every Job, CronJob, ConfigMap, and temporary cluster created during the exercise.

## Learner check

> **Indexed Jobs expose a completion index.**

When you use `JOB_COMPLETION_INDEX`, which Job spec field must be present, and what symptom would you expect if the Job ran in the default non-indexed mode?

<details><summary>Check your answer</summary>

`spec.completionMode: Indexed` must be set (together with a positive `spec.completions`). In the default `NonIndexed` mode, Kubernetes does not populate `JOB_COMPLETION_INDEX` (nor the `batch.kubernetes.io/job-completion-index` label or annotation), so `$JOB_COMPLETION_INDEX` expands to an empty string inside the container—causing your script either to fail or to process the same unpartitioned input across Pods.

</details>

## Sources

- [Kubernetes Documentation (v1.37): Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes API source (v1.37): ObjectMeta.creationTimestamp](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go#L203-L207) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): TTL Mechanism for Finished Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/ttlafterfinished/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Images](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Managing Resources for Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): Well-Known Labels, Annotations and Taints](https://v1-37.docs.kubernetes.io/docs/reference/labels-annotations-taints/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): kubectl create job](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Documentation (v1.37): kubectl create cronjob](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_cronjob/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes API Reference (v1.37): Job batch/v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/batch/job-v1/) <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 1.3: Multi-Container Pods](../module-1.3-multi-container-pods/) - Sidecar, init, and ambassador patterns help you design Pods where multiple containers cooperate instead of forcing every responsibility into one image.
