---
revision_pending: false
title: "Module 2.4: Jobs & CronJobs"
slug: k8s/cka/part2-workloads-scheduling/module-2.4-jobs-cronjobs
sidebar:
  order: 5
lab:
  id: cka-2.4-jobs-cronjobs
  url: https://killercoda.com/kubedojo/scenario/cka-2.4-jobs-cronjobs
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Long-form batch workload module with hands-on Job and CronJob practice
>
> **Time to Complete**: 35–45 minutes
>
> **Prerequisites**: [Module 2.1 (Pods)](../module-2.1-pods/)

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Implement** Jobs and CronJobs with appropriate completions, parallelism, restart policy, and retry settings.
- **Diagnose** failed Jobs by connecting Job status, pod events, container exit behavior, and logs.
- **Configure** CronJob scheduling, concurrency policy, history retention, suspension, and manual triggering for operational use.
- **Compare** Jobs, CronJobs, and Deployments so you can choose the right controller for batch or long-running work.

---

## Why This Module Matters

Hypothetical scenario: an application update needs a database migration before the new pods can serve traffic. A Deployment keeps its replicas running, so the migration can restart even after a successful exit. A Job gives the migration a completion target, a retry budget, and one object to inspect. A CronJob adds a schedule for work such as nightly reports or backups.

The CKA exam environment runs Kubernetes {{exam-version cka}}. Under the CNCF Workloads and Scheduling objective on robust, self-healing workloads, practice turning a requirement into a manifest and checking the resulting object. A client dry run gives you a starting manifest. Use `kubectl explain job.spec` or `kubectl explain cronjob.spec` to check where a field belongs.

## Jobs: Completion Is the Desired State

A Job manages a finite task. It creates pods, counts successful exits, and stops when the work completes or a failure rule ends it. The pod template requires `restartPolicy: Never` or `OnFailure`. With `Never` the container's failed exit leaves a failed pod and the Job controller can create a replacement. With `OnFailure` the kubelet can restart a failed container in the same pod, so check the restart count and use `kubectl logs --previous <pod-name>` when a previous container instance exists.

The Job associates pods through a label selector and controller owner references. The built-in controller adds the `batch.kubernetes.io/job-tracking` finalizer to its pods and removes it after accounting for them in Job status. That lets it count a terminated pod before the pod disappears.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: checksum
spec:
  backoffLimit: 4
  template:
    spec:
      containers:
      - name: checksum
        image: busybox:1.38.0
        command: ["sh", "-c", "printf '%s' sample | sha256sum"]
      restartPolicy: Never
```

This Job computes a checksum and exits. You can generate the same basic structure with `kubectl create job`, then add a retry limit or deadline before applying it.

```bash
kubectl create job checksum --image=busybox:1.38.0 --dry-run=client -o yaml -- \
  sh -c "printf '%s' sample | sha256sum"
```

Inspect the controller first, as you would with a Deployment. `kubectl logs job/checksum` selects a pod for you. List the actual pods when you need to distinguish failed attempts.

```bash
kubectl get job checksum
kubectl describe job checksum
kubectl get pods -l batch.kubernetes.io/job-name=checksum
kubectl logs job/checksum
```

**Pause and predict.** A Job runs a command that fails every time. What would change in the pod list if you switched its restart policy from `Never` to `OnFailure`?

<details>
<summary>Check your prediction</summary>

With `Never` you normally see separate failed pods as the Job retries. With `OnFailure` several attempts can happen inside the same pod. A small pod count can hide repeated failures, so also read container restart counts and previous logs.

</details>

## Completions, Parallelism, and Work Shape

For fixed work, `completions` is the required number of successes and `parallelism` is the target number of active pods. A Job can request two active pods and still need five successes. The controller replaces failures while its retry policy allows, and the scheduler needs enough capacity to place those pods.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: batch-job
spec:
  completions: 5
  parallelism: 2
  template:
    spec:
      containers:
      - name: worker
        image: busybox:1.38.0
        command: ["sh", "-c", "echo Processing item; sleep 5"]
      restartPolicy: Never
```

| Work shape | Completions | Parallelism | How it finishes |
|---|---|---|---|
| One pod | 1 | 1 | If both fields are omitted, both default to 1. |
| Fixed count | N | M | With the default completion mode, the Job counts N successful pods. |
| Work queue | Omitted | Set explicitly | Once a pod succeeds, the controller starts no more pods and waits for the others to finish. Workers must coordinate through the queue. |

```bash
kubectl patch job batch-job -p '{"spec":{"parallelism":3}}'
kubectl wait --for=condition=Complete job/batch-job --timeout=90s
kubectl get job batch-job
```

Changing `parallelism` on this Job adjusts how many workers the controller aims to run. The completion target stays fixed. An Indexed Job can change `completions` and `parallelism` together if the two values are equal after the update.

Set `completionMode: Indexed` when a worker needs a stable shard number. Each index from zero through `completions - 1` is available as `JOB_COMPLETION_INDEX` and under the key `batch.kubernetes.io/job-completion-index` in both the pod's annotations and labels. Retries reuse the index. More than one pod can attempt the same index, so make writing a shard's results safe to repeat.

**Pause and predict.** A Job requests ten completions and three workers. If the scheduler can place only two pods at a time, how many successes must the Job still count? Ten. Check pod events for the constraint before changing the work target.

## Failure Handling, Deadlines, and Debugging Evidence

The Job's `backoffLimit` defaults to six. With `Never` and no failure policy overriding the count, the controller fails the Job when failed pods exceed the limit. The pod replacement delay starts at 10 seconds, doubles on consecutive failures (20, 40, and so on), and caps at 10 minutes. With `OnFailure`, the controller also sums container restarts, including init-container restarts, in Pending and Running pods. That sum triggers failure when it reaches the limit, or on the first restart if the limit is zero. The kubelet controls the in-pod restart timing.

The Job-level `activeDeadlineSeconds` limits the total active duration from the Job's `status.startTime`, including pending and retry time. When the deadline is exceeded, the controller starts no further attempts even if the retry budget remains. When both thresholds are exceeded at the same reconciliation, the built-in controller checks the retry limit first and can report `BackoffLimitExceeded`. Specify the deadline under the Job's `spec`. A field with the same name under the pod spec limits each pod separately. Resuming a suspended Job resets its start time.

**Pause and predict.** A Job has a 60-second deadline and a backoff limit of ten. Its command takes 15 seconds per attempt and always fails. Which limit is likely to stop it first?

<details>
<summary>Check your prediction</summary>

Expect `DeadlineExceeded`. Retries spend active time on scheduling, startup and backoff as well as running the command, so the manifest alone cannot tell you the exact number of attempts. Read the reason on the Job's true `Failed` condition.

</details>

| Job failure reason | What to check |
|---|---|
| `BackoffLimitExceeded` | Pod failures or container restarts used the retry budget. |
| `DeadlineExceeded` | The Job exceeded its active deadline. Check what consumed the time, including pod events if containers never started. |
| `PodFailurePolicy` | A failed pod matched a `FailJob` rule. |
| `MaxFailedIndexesExceeded` | More indexes failed than `maxFailedIndexes` allows. |
| `FailedIndexes` | All indexes resolved, but some failed. Read `.status.failedIndexes` and `.status.completedIndexes`. |

A Job can show `FailureTarget` or `SuccessCriteriaMet` while its pods are still terminating. The built-in controller adds the terminal `Failed` or `Complete` condition after the remaining pods terminate and are accounted for. A terminal condition is the state to wait for when starting a replacement must not overlap with those pods.

Start with `kubectl describe job <name>`, then list attempts with `kubectl get pods -l batch.kubernetes.io/job-name=<name>`. Inspect the failed or Pending pod directly. Its events can explain a missing volume, scheduling constraint, or image pull error even when it has no container logs. Where appropriate, `podFailurePolicy` with `restartPolicy: Never` can fail the Job immediately on a known fatal exit code, or ignore a disruption that should not spend a retry.

Finished Jobs stay available unless another cleanup policy removes them. Set `ttlSecondsAfterFinished` to make a Job eligible for cascading cleanup that many seconds after it becomes `Complete` or `Failed`. Collect status and logs before cleanup if you need them for diagnosis.

## CronJobs: Scheduling Jobs Without Hiding the Job

A CronJob holds a schedule and a Job template. If the schedule did not fire, inspect the CronJob's status and events. If it created a Job and the work failed, follow that Job to its pods. A schedule is approximate. Prepare the command for duplicate executions and consider what should happen when a run is missed.

Read the five cron fields from left to right: minute, hour, day of month, month, day of week.

| Schedule | Runs |
|---|---|
| `* * * * *` | Every minute |
| `0 * * * *` | Every hour |
| `0 2 * * *` | Daily at 02:00 |
| `0 0 * * 0` | Sunday at midnight |
| `*/5 * * * *` | Every five minutes |
| `0 9-17 * * 1-5` | On the hour from 09:00 through 17:00, Monday through Friday |

Set `.spec.timeZone` to a named time zone such as `Etc/UTC`. When omitted, the controller-manager's local time zone applies. The API server rejects new schedules prefixed with `TZ` or `CRON_TZ` and tells you to use the `timeZone` field.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: backup
spec:
  schedule: "0 2 * * *"
  timeZone: Etc/UTC
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: busybox:1.38.0
            command: ["echo", "Backup placeholder"]
          restartPolicy: OnFailure
```

Schedule settings belong to `spec` of the CronJob. Job settings such as the active deadline belong to `spec.jobTemplate.spec`. The pod's restart policy belongs one level deeper, in `spec.jobTemplate.spec.template.spec`.

`startingDeadlineSeconds` sets how late the controller may create the Job for a scheduled time. It does not bound the new Job's execution. With a deadline, the controller limits its lookback to that window. When it counts more than 100 missed schedules, it records a `TooManyMissedTimes` warning and can still start a Job for the latest eligible time. Earlier missed times do not run as a backlog.

| `concurrencyPolicy` | Effect on Jobs scheduled by this CronJob |
|---|---|
| `Allow` (default) | Start a new Job even while a prior run is active. |
| `Forbid` | Skip the scheduled start while the controller sees a prior run as active. A missed run can still start later if eligible. Use an application-level lock if even rare overlap would corrupt data. |
| `Replace` | Delete the active Job and start a new one. Account for work interrupted mid-run and pods that are still terminating. |

The default history limits are three successful Jobs and one failed Job. Zero keeps none of that outcome. Job TTL and CronJob history are separate cleanup policies, so the Job may disappear sooner than a history count alone suggests.

`suspend: true` pauses future scheduled starts and leaves existing Jobs alone. The schedule times that pass during suspension count as missed. After resuming, the controller can start the most recent eligible missed run. Inspect `.status.lastScheduleTime` and the owned Jobs to see what happened.

```bash
if [[ -n ${backup_created:-} ]]; then
  echo 'This example already created backup. Run cleanup first.'
elif kubectl create cronjob backup --image=busybox:1.38.0 --schedule="0 2 * * *" \
  -- echo "Backup placeholder"; then
  backup_created=yes
  kubectl describe cronjob backup
  if kubectl create job backup-manual --from=cronjob/backup; then
    backup_job=yes
  fi
else
  echo 'CronJob creation failed. Skipping the manual Job.' >&2
fi
```

```bash
# Cleanup in the same shell.
if [[ ${backup_job:-} == yes ]]; then
  kubectl delete job backup-manual --ignore-not-found && unset backup_job
fi
if [[ ${backup_created:-} == yes && -z ${backup_job:-} ]]; then
  kubectl delete cronjob backup --cascade=foreground --ignore-not-found && unset backup_created
fi
if [[ -z ${backup_created:-} && -z ${backup_job:-} ]]; then
  echo 'No example CronJob or manual Job left to remove.'
fi
```

The manual command copies the CronJob's Job template and sets a controller owner reference to that CronJob's UID. It leaves the schedule and last scheduled time unchanged. The command can create a Job even while the CronJob is suspended or `Forbid` would skip a scheduled start. Check for active work before triggering it. Deleting the CronJob can garbage-collect the manual Job as well as scheduled Jobs it owns.

## Patterns & Anti-Patterns

A retry or duplicate attempt should leave the same result as one successful attempt. An import can use a unique key per record and a migration can record which schema revision it has already applied. For parallel work, give each worker its own shard or have workers claim queue items atomically.

| Anti-pattern | Consequence | Better choice |
|---|---|---|
| A Deployment for a migration | A successful process exit can lead to another migration attempt. | Use a Job with an explicit completion target. |
| High parallelism before making writes safe to repeat | Workers can collide or duplicate output. | Make retries safe before increasing concurrency. |
| CronJob `Allow` for conflicting writes | Scheduled runs can compete for locks or overwrite results. | Evaluate `Forbid` or a longer schedule interval. |
| Zero history before shipping logs | Completed Jobs and their pods can disappear before diagnosis. | Keep useful history or collect status and logs elsewhere first. |

Hypothetical scenario: a nightly cleanup deletes expired records while another worker sometimes scans the same range. Decide whether repeating a deletion is harmless, and check whether concurrent workers can contend for the same locks. Use a single worker or partition the range. If overlapping scheduled runs would cause problems, configure `Forbid` and monitor skipped runs.

## Decision Framework

Choose the controller by the state you want Kubernetes to maintain.

| Need | Use | What to decide |
|---|---|---|
| Run a command once | Job | How many retries are useful and when should the Job time out? |
| Process independent shards | Indexed Job | How will each shard tolerate retries? How many workers can the backing system support? |
| Run on a calendar | CronJob | Which time zone, late-start deadline, and history policy fit the task? |
| Keep a service running | Deployment | How should replicas roll out and how do you check readiness? |

Hypothetical scenario: analysts need a weekday report and an immediate rerun after correcting an input file. Keep the report definition under the CronJob's Job template. Check for active work before triggering a manual Job, then give the rerun its own name so you can inspect both executions.

## Did You Know?

CronJobs graduated to the stable `batch/v1` API in Kubernetes 1.21. <!-- exam-version-literal: historical 1.21 -->

**Release and lab snapshot, checked 2026-12-03.** Check these gates and artifacts again when the target release changes.

| Field or artifact | Verified state |
|---|---|
| `podFailurePolicy` | Stable. Its former `JobPodFailurePolicy` gate is absent from the pinned source. |
| `backoffLimitPerIndex` and `maxFailedIndexes` | Stable for Indexed Jobs using `Never`. Setting a per-index budget changes the default global `backoffLimit` to 2,147,483,647. The former `JobBackoffLimitPerIndex` gate is absent. |
| `successPolicy` | Stable for Indexed Jobs. A rule can declare success after a subset of indexes succeeds. Failure policies can end the Job first. The former `JobSuccessPolicy` gate is absent. |
| `podReplacementPolicy` | Stable. `TerminatingOrFailed` is the default unless `podFailurePolicy` is set, in which case `Failed` is required and is the default. The former `JobPodReplacementPolicy` gate is absent. |
| `managedBy` | Stable. `JobManagedBy` is locked on (`LockToDefault: true`). A non-default controller name delegates reconciliation. |
| Scheduling directives for suspended Jobs | The original never-started case is stable. `MutableSchedulingDirectivesForSuspendedJobs` is beta, on by default and unlocked. It also permits changes on a previously started Job once it is suspended with the `Suspended` condition true and no active pods. |
| Pod resource requests and limits for suspended Jobs | `MutablePodResourcesForSuspendedJobs` is beta, on by default and unlocked. The same suspension and active-pod checks apply. |
| CronJob `timeZone` | Stable. The former `CronJobTimeZone` gate is absent. |
| Kubernetes node and kind | The lab runs Kubernetes 1.37.0 using the node image and index digest published with kind `v0.33.0`. <!-- exam-version-literal: example 1.37 --> |
| kubectl | The supported client window for this lab is 1.36 through 1.38. The Linux Foundation publishes the exam's cluster minor. The lab checks the local client against upstream skew policy. <!-- exam-version-literal: example 1.36 1.38 --> |
| Workload image | `busybox:1.38.0` is a Docker Official Image tag. The lab pins its registry index digest. |

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `restartPolicy: Always` | The learner copies a Deployment-style pod template into a Job | Use `Never` or `OnFailure`, then decide where failed attempts should be visible |
| Forgetting `backoffLimit` | The task looks simple, so retry behavior is left implicit | Set a retry budget that matches whether failure is transient or deterministic |
| Treating `parallelism` as a success target | The name sounds like "number of tasks" | Use `completions` for required successes and `parallelism` for concurrent workers |
| Using CronJob `Allow` for backups | The default is accepted without considering runtime length | Use `Forbid` when overlap can corrupt output or overload shared systems |
| Checking only `kubectl logs job/name` | The shortcut hides which pod supplied the logs | List pods by `batch.kubernetes.io/job-name`, then inspect the specific failed pod and its events |
| Putting CronJob fields inside `jobTemplate.spec.template` | The nested Job and pod templates are easy to confuse | Keep schedule, suspension, concurrency, and history on the CronJob spec |
| Deleting failed Jobs before reading evidence | Cleanup feels like progress during an incident | Describe the Job, list pods, capture logs, and review events before deletion |

## Quiz

<details>
<summary>Question 1: A developer creates a Job with <code>restartPolicy: Always</code>, and the API rejects it. They say retrying should mean restarting forever. How do you explain the rejection, and which restart policy would you choose for easy failure inspection?</summary>

`restartPolicy: Always` is invalid for a Job because a Job needs pod termination to represent progress toward completion or failure. A container that always restarts can never clearly say "this task finished successfully." For easy failure inspection, choose `Never` because each failed attempt normally leaves a separate failed pod with its own status and logs. `OnFailure` can still be valid, but it restarts the container in the same pod, so you may need restart counts and previous logs to understand repeated failures.

</details>

<details>
<summary>Question 2: Hypothetical scenario: a data pipeline needs to process one hundred independent objects. Each takes about thirty seconds, and the backing API can handle six workers. You want to finish in under ten minutes. What <code>completions</code> and <code>parallelism</code> would you start with, and what happens if one pod fails?</summary>

Start with `completions: 100`, `completionMode: Indexed`, and `parallelism: 6`. Map each index to one object. Seventeen ideal waves of thirty seconds take eight and a half minutes, so scheduling, startup and retries need to fit in the remaining time. If a pod fails, the controller can retry the same index while its failure policy allows. Make writes for that index safe to repeat.

</details>

<details>
<summary>Question 3: Hypothetical scenario: it is early morning and a backup CronJob with schedule <code>0 2 * * *</code> shows <code>LAST SCHEDULE: &lt;none&gt;</code>. How do you investigate the schedule problem, and how do you run the backup immediately while you continue debugging?</summary>

First inspect the CronJob rather than the pod layer, because no scheduled Job appears to have been created. Check whether `spec.suspend` is true, verify the cron expression, confirm the expected time zone, and read `kubectl describe cronjob backup` for controller events. To run the backup immediately, create a Job from the CronJob template with `kubectl create job --from=cronjob/backup backup-manual`. That manual Job gives you normal Job status and logs while preserving the scheduled template for the root-cause fix.

</details>

<details>
<summary>Question 4: Hypothetical scenario: a metrics aggregation CronJob runs every five minutes, but some runs take seven minutes. With <code>Allow</code>, you see duplicate data. You switch to <code>Forbid</code>, and now some schedules are skipped. How do you evaluate <code>Forbid</code> versus <code>Replace</code>?</summary>

`Forbid` skips a scheduled start when the controller sees a prior Job active. Use it if each started run must finish and skipped starts are acceptable. `Replace` deletes the active Job and starts a new one, so it fits work where the newest run matters most and interruption is safe. For this aggregation, start by checking whether the previous run covers the skipped interval. Shorten the job or lengthen the interval if every period must be covered.

</details>

<details>
<summary>Question 5: Hypothetical scenario: a Job is marked failed, and <code>kubectl logs job/import</code> shows only a short error from one pod. The team wants to delete and recreate it. What should you inspect before deletion, and why?</summary>

List the pods with `kubectl get pods -l batch.kubernetes.io/job-name=import` so you can see every attempt, not just the pod selected by the logs shortcut. Describe the Job to read conditions, retry counts, and controller events, then describe failed pods for image, scheduling, volume, and command details. If containers restarted in place, check previous logs on the pod as well. Deleting the Job removes dependent pods, so capturing evidence first prevents you from erasing the information needed to fix the manifest or command.

</details>

<details>
<summary>Question 6: Hypothetical scenario: a cleanup task currently runs as a Deployment with one replica. The container deletes old records and exits zero, then Kubernetes starts it again. Compare the controller choices and propose a safer design.</summary>

A Deployment is wrong because its desired state is a continuously running replica, and the kubelet restarts the container after a clean exit. A Job is the right controller if the cleanup should run once on demand, because success is represented by completed pod exits. A CronJob is the right controller if the cleanup should run on a schedule, because it creates Jobs from a template and lets you configure overlap and history. The safer design is a CronJob with an idempotent cleanup command, an intentional retry budget, and `Forbid` if overlapping deletes could compete for locks.

</details>

## Hands-On Exercise

**NOT EXECUTED.** The expected results below come from the cited Kubernetes release, controller and client sources. Run the tasks in order in the same Bash session, then run Cleanup even if a task fails. Allow up to 90 seconds to observe the first scheduled Job and up to 95 more seconds to observe the skipped run.

### Setup

Use Bash and Docker on a cgroup v2 host. Install the kind release and a kubectl client from the window listed in the [release and lab snapshot](#did-you-know). The node image fixes the Kubernetes version under test. BusyBox supplies the shell, `echo` and `sleep` for the batch commands.

Setup checks the client version and Docker daemon before creating anything. It refuses to run over a run already recorded in this shell. It creates a private directory for this run's kubeconfig and cache and prints the directory so you can recover it if the shell closes. The `joblab` wrapper names only this run's context and the `jobs-lab` namespace.

```bash
joblab() {
  command kubectl --kubeconfig "${JOBLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$JOBLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${JOBLAB_CLUSTER:?run the Setup block first}" --namespace jobs-lab "$@"
}
joblab_must_fail() {  # usage: joblab_must_fail '<text the error must contain>' <joblab arguments...>
  local out
  if out=$(joblab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
if [[ -n ${JOBLAB_CREATED:-} || -n ${JOBLAB_DIR:-} ]]; then
  echo 'This shell already records a lab run. Run Cleanup first.' >&2
  false
elif ! joblab_client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $joblab_client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client with minor 36, 37 or 38 before running Setup.' >&2
  false
elif ! joblab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $joblab_cgroup != 2 ]]; then
  echo 'This lab needs a running Docker daemon on a cgroup v2 host.' >&2
  false
elif ! JOBLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $JOBLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID. Setup needs it so Cleanup can refuse another daemon.' >&2
  unset JOBLAB_DOCKER_ID
  false
else
  JOBLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
  JOBLAB_DIR=$(mktemp -d /tmp/cka-joblab.XXXXXXXX) &&
    JOBLAB_CLUSTER=cka-joblab-$(printf %s "${JOBLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$JOBLAB_DOCKER_ID" > "$JOBLAB_DIR/docker-id" &&
    printf 'JOBLAB_DIR=%s\nJOBLAB_CLUSTER=%s\nJOBLAB_DOCKER_ID=%s\n' "$JOBLAB_DIR" "$JOBLAB_CLUSTER" "$JOBLAB_DOCKER_ID" &&
    if KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$JOBLAB_CLUSTER" \
        --kubeconfig "$JOBLAB_DIR/kubeconfig" --wait 180s \
        --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
        > "$JOBLAB_DIR/kind-create.log" 2>&1; then
      JOBLAB_CREATED=true
      cat "$JOBLAB_DIR/kind-create.log" &&
        joblab create namespace jobs-lab &&
        joblab_server=$(joblab version) &&
        if [[ $joblab_server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
          printf 'PASS: jobs-lab is on the pinned server.\n'
        else
          printf 'FAIL: expected the pinned server, got:\n%s\n' "$joblab_server" >&2
          false
        fi
    else
      if ! joblab_create_error=$(<"$JOBLAB_DIR/kind-create.log"); then
        echo 'Cannot read the kind result. Kept the run directory for Cleanup.' >&2
      else
        printf '%s\n' "$joblab_create_error" >&2
        if [[ $joblab_create_error == *'node(s) already exist for a cluster with the name'* ]]; then
          echo 'Name clash. Cleanup will leave the existing cluster alone.' >&2
        elif ! joblab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $joblab_daemon != "$JOBLAB_DOCKER_ID" ]]; then
          echo 'Switch back to the original Docker daemon, then run Cleanup.' >&2
        elif ! joblab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
          echo 'Cannot list kind clusters. Kept this run for Cleanup once Docker answers.' >&2
        elif grep -qx -- "$JOBLAB_CLUSTER" <<<"$joblab_clusters"; then
          JOBLAB_CREATED=true
          echo "kind still lists this run's cluster. Run Cleanup to delete it." >&2
        else
          echo 'kind does not list this run. Run Cleanup to remove its local files.' >&2
        fi
      fi
      false
    fi
fi
```

Continue after `namespace/jobs-lab created` and `PASS: jobs-lab is on the pinned server.` If Setup fails, run Cleanup before trying another run. kind can leave nodes behind after a failed create. The saved create output lets Cleanup distinguish a name clash from a cluster that this run started.

Each task chains its steps with `&&` so a failing command stops the block. The matched-refusal helper passes only when the command fails and its error contains the specified API message. Logs are diagnostic hints. The tasks use Kubernetes object state to establish success and failure.

### Task 1: Create a Job and inspect its completed pod

Wait for the Job's `Complete` condition. Find the finished pod and read its exit code before reading its logs.

```bash
joblab create job hello --image="$JOBLAB_BUSYBOX" -- echo "Hello from job" &&
  joblab wait --for=condition=Complete job/hello --timeout=90s &&
  joblab_pod=$(joblab get pods -l batch.kubernetes.io/job-name=hello \
    --field-selector=status.phase=Succeeded -o name) &&
  if [[ $joblab_pod == pod/* && $joblab_pod != *$'\n'* ]]; then
    joblab_exit=$(joblab get "$joblab_pod" -o jsonpath='{.status.containerStatuses[0].state.terminated.exitCode}') &&
      if [[ $joblab_exit == 0 ]]; then
        joblab logs "$joblab_pod" &&
          printf 'PASS: Job complete, pod exit code 0.\n'
      else
        printf 'FAIL: expected exit code 0, got %s.\n' "$joblab_exit" >&2
        false
      fi
  else
    printf 'FAIL: expected one succeeded pod, got %s.\n' "$joblab_pod" >&2
    false
  fi
```

Expect `Hello from job` from the finished pod. The successful wait and exit code establish that the work succeeded.

### Task 2: Run three indexed completions with two workers

The pod command checks that it received a valid index. The sleep leaves time to observe two active pods before the first completions.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: Job
metadata:
  name: shards
spec:
  completionMode: Indexed
  completions: 3
  parallelism: 2
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sh", "-c", 'test "\$JOB_COMPLETION_INDEX" -ge 0 && test "\$JOB_COMPLETION_INDEX" -lt 3 && sleep 15']
EOF
  if joblab wait --for=jsonpath='{.status.active}'=2 job/shards --timeout=90s; then
    joblab wait --for=condition=Complete job/shards --timeout=120s &&
      joblab_shards=$(joblab get job shards -o jsonpath='{.spec.parallelism} {.status.succeeded}') &&
      joblab_indexes=$(joblab get pods -l batch.kubernetes.io/job-name=shards \
        --field-selector=status.phase=Succeeded \
        --sort-by='{.metadata.labels.batch\.kubernetes\.io/job-completion-index}' \
        -o jsonpath='{range .items[*]}{.metadata.labels.batch\.kubernetes\.io/job-completion-index}{" "}{end}') &&
      if [[ $joblab_shards == '2 3' && $joblab_indexes == '0 1 2 ' ]]; then
        printf 'PASS: two active workers observed and indexes 0, 1, 2 succeeded.\n'
      else
        printf 'FAIL: expected parallelism/succeeded "2 3" and indexes "0 1 2", got "%s" and "%s".\n' \
          "$joblab_shards" "$joblab_indexes" >&2
        false
      fi
  else
    printf 'FAIL: did not observe two active pods within the wait.\n' >&2
    false
  fi
```

Expect two active pods during the run, then three successful completions with distinct index labels. The active count includes pods that the Job has created and that can still be Pending.

### Task 3: Distinguish a failed attempt from a deadline

Create two Jobs. One exits nonzero with no retries. The other sleeps longer than its deadline and still has retries available. Read the true `Failed` condition's reason for each.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: Job
metadata:
  name: bad-command
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sh", "-c", "exit 1"]
---
apiVersion: batch/v1
kind: Job
metadata:
  name: over-deadline
spec:
  backoffLimit: 4
  activeDeadlineSeconds: 25
  template:
    spec:
      restartPolicy: Never
      terminationGracePeriodSeconds: 1
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sleep", "120"]
EOF
  joblab wait --for=condition=Failed job/bad-command job/over-deadline --timeout=100s &&
  joblab_failure=$(joblab get job bad-command \
    -o jsonpath='{.status.conditions[?(@.type=="Failed")].reason}') &&
  joblab_deadline=$(joblab get job over-deadline \
    -o jsonpath='{.status.conditions[?(@.type=="Failed")].reason}') &&
  if [[ $joblab_failure == BackoffLimitExceeded && $joblab_deadline == DeadlineExceeded ]]; then
    printf 'PASS: bad-command hit the retry limit and over-deadline hit the deadline.\n'
  else
    printf 'FAIL: unexpected terminal reasons "%s" and "%s".\n' "$joblab_failure" "$joblab_deadline" >&2
    false
  fi
```

Expect `BackoffLimitExceeded` for `bad-command` and `DeadlineExceeded` for `over-deadline`. If a Job never reaches `Failed` within the wait, describe its pods to see if the command started.

### Task 4: Trigger a suspended CronJob and test schedule validation

Create a suspended CronJob with a one-minute schedule. Trigger its template manually and read the controller owner reference. Delete the manual Job before you enable the schedule in Task 5. Try putting a time-zone prefix in the schedule using a server dry run.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: CronJob
metadata:
  name: tick
spec:
  schedule: "* * * * *"
  timeZone: Etc/UTC
  suspend: true
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 30
  jobTemplate:
    metadata:
      labels:
        app: joblab-tick
    spec:
      template:
        spec:
          restartPolicy: Never
          terminationGracePeriodSeconds: 1
          containers:
          - name: worker
            image: $JOBLAB_BUSYBOX
            command: ["sleep", "240"]
EOF
  joblab_uid=$(joblab get cronjob tick -o jsonpath='{.metadata.uid}') &&
  joblab create job tick-manual --from=cronjob/tick &&
  joblab_owner=$(joblab get job tick-manual \
    -o jsonpath='{range .metadata.ownerReferences[*]}{.apiVersion} {.kind} {.name} {.uid} {.controller}{end}') &&
  if [[ -n $joblab_uid && $joblab_owner == "batch/v1 CronJob tick $joblab_uid true" ]]; then
    joblab delete job tick-manual --cascade=foreground --timeout=45s &&
      joblab_must_fail 'cannot use TZ or CRON_TZ in schedule, use timeZone field instead' \
        patch cronjob tick --dry-run=server -p '{"spec":{"schedule":"CRON_TZ=Etc/UTC * * * * *"}}' &&
      printf 'PASS: manual Job was owned by tick, and the API rejected the time-zone prefix.\n'
  else
    printf 'FAIL: expected a controller owner reference to tick (%s), got "%s".\n' \
      "$joblab_uid" "$joblab_owner" >&2
    false
  fi
```

Expect the manual Job's owner reference to point to `tick` by name and UID, and the patch to fail with the specified message. A refusal for a different reason stops the block.

### Task 5: Observe a scheduled run and verify a skipped overlap

Resume the CronJob. Minute boundaries determine when an eligible Job can appear, so wait up to 90 seconds for `lastScheduleTime`. The Job sleeps for four minutes so it is still active at the next boundary. Look for the controller's `JobAlreadyActive` event for this CronJob, then verify the controller still lists the first Job as active and there is only one matching Job. The event accounts for the skipped tick. The Job objects let you check whether work was actually created.

```bash
joblab patch cronjob tick -p '{"spec":{"suspend":false}}' &&
  joblab wait --for=jsonpath='{.status.lastScheduleTime}' cronjob/tick --timeout=90s &&
  joblab_scheduled=$(joblab get cronjob tick -o jsonpath='{.status.active[0].name}') &&
  joblab_before=$(joblab get job "$joblab_scheduled" \
    -o jsonpath='{.metadata.ownerReferences[0].uid} {.metadata.annotations.batch\.kubernetes\.io/cronjob-scheduled-timestamp}') &&
  if [[ $joblab_scheduled == tick-* && $joblab_before == "$joblab_uid "* && $joblab_before != "$joblab_uid " ]]; then
    joblab_until=$((SECONDS + 95))
    joblab_skipped=''
    while (( SECONDS < joblab_until )); do
      if ! joblab_skipped=$(joblab get events \
          --field-selector="involvedObject.uid=$joblab_uid,reason=JobAlreadyActive" -o name); then
        printf 'FAIL: could not read events for CronJob tick.\n' >&2
        joblab_skipped=''
        break
      fi
      [[ -n $joblab_skipped ]] && break
      sleep 2
    done
    if [[ -n $joblab_skipped ]]; then
      joblab_active=$(joblab get cronjob tick -o jsonpath='{range .status.active[*]}{.name}{" "}{end}') &&
        joblab_jobs=$(joblab get jobs -l app=joblab-tick -o name) &&
        if [[ $joblab_active == "$joblab_scheduled " && $joblab_jobs == "job.batch/$joblab_scheduled" ]]; then
          printf 'PASS: the next tick was skipped and %s is the only Job from tick.\n' "$joblab_scheduled"
        else
          printf 'FAIL: expected only %s active, got "%s" and Jobs "%s".\n' \
            "$joblab_scheduled" "$joblab_active" "$joblab_jobs" >&2
          false
        fi
    else
      printf 'FAIL: did not observe the overlap event within the wait.\n' >&2
      false
    fi
  else
    printf 'FAIL: expected a Job owned and scheduled by tick, got "%s" and "%s".\n' \
      "$joblab_scheduled" "$joblab_before" >&2
    false
  fi
```

Expect one active Job named `tick-<suffix>`, with the CronJob's owner UID and a scheduled timestamp. An event for the next tick accompanies that same active Job and no second Job. If the event wait fails, inspect the CronJob and its Jobs, then run Cleanup. The time limit on the event loop prevents waiting indefinitely, and each API request has its own timeout.

### Cleanup

Run this block after the last task or after any Setup or task failure. It derives the cluster name from the private run directory, checks the daemon against Setup's record, and confirms the cluster is absent before removing its kubeconfig and cache. A recorded name clash leaves the existing cluster alone. Cleanup stops with the run directory intact when it cannot check ownership or list clusters.

```bash
joblab_cleanup() {
  local clusters cluster daemon recorded create_result extra removed_dir
  [[ ${JOBLAB_DIR:-} =~ ^/tmp/cka-joblab\.[A-Za-z0-9]{8}$ && -d $JOBLAB_DIR && -n ${JOBLAB_DOCKER_ID:-} ]] || {
    echo 'Expected the private run directory and recorded daemon ID. Nothing removed.' >&2; return 1;
  }
  cluster=cka-joblab-$(printf %s "${JOBLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -L $JOBLAB_DIR || ! -O $JOBLAB_DIR ]]; then
    echo 'The lab directory must belong to this user and must not be a symlink.' >&2; return 1
  fi
  if [[ -n ${JOBLAB_CLUSTER:-} && $JOBLAB_CLUSTER != "$cluster" ]]; then
    echo "JOBLAB_CLUSTER '$JOBLAB_CLUSTER' does not belong to $JOBLAB_DIR (expected '$cluster')." >&2; return 1
  fi
  if ! recorded=$(<"$JOBLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$JOBLAB_DOCKER_ID" ]]; then
    echo 'The daemon record is missing or differs from JOBLAB_DOCKER_ID. Nothing removed.' >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded). Switch back to it." >&2; return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $JOBLAB_DIR." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters" && [[ -e $JOBLAB_DIR/kind-create.log ]]; then
    if ! create_result=$(<"$JOBLAB_DIR/kind-create.log"); then
      echo 'Cannot read the kind create result. Kept the run directory.' >&2; return 1
    fi
    if [[ $create_result == *'node(s) already exist for a cluster with the name'* ]]; then
      printf 'Left the existing cluster %s alone.\n' "$cluster"
    else
      KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$JOBLAB_DIR/kubeconfig" || return
      if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm deletion. Kept $JOBLAB_DIR." >&2; return 1
      fi
      if grep -qx -- "$cluster" <<<"$clusters"; then
        echo "kind still lists $cluster. Kept $JOBLAB_DIR." >&2; return 1
      fi
    fi
  elif grep -qx -- "$cluster" <<<"$clusters"; then
    echo 'The cluster is listed but the run has no kind create record. Nothing removed.' >&2; return 1
  fi
  if ! extra=$(find "$JOBLAB_DIR" -mindepth 1 -maxdepth 1 \
      ! -name docker-id ! -name kind-create.log ! -name cache ! -name kubeconfig ! -name kubeconfig.lock -print -quit) ||
     [[ -n $extra ]]; then
    echo "The run directory has unexpected files (${extra:-unreadable}). Move your files out and retry." >&2; return 1
  fi
  rm -rf -- "$JOBLAB_DIR/cache" &&
    rm -f -- "$JOBLAB_DIR/kubeconfig" "$JOBLAB_DIR/kubeconfig.lock" || return
  # Keep the create result until the other files are gone, including on the name-clash path.
  if [[ -e $JOBLAB_DIR/kind-create.log ]]; then
    create_result=$(<"$JOBLAB_DIR/kind-create.log") || return
  fi
  removed_dir=$JOBLAB_DIR
  rm -f -- "$JOBLAB_DIR/kind-create.log" &&
    rm -f -- "$JOBLAB_DIR/docker-id" && rmdir -- "$JOBLAB_DIR" &&
    unset JOBLAB_CREATED JOBLAB_CLUSTER JOBLAB_DOCKER_ID && unset JOBLAB_DIR ||
    { mkdir -p -- "$JOBLAB_DIR" && printf '%s\n' "$recorded" > "$JOBLAB_DIR/docker-id" &&
      if [[ ${create_result+x} ]]; then printf '%s\n' "$create_result" > "$JOBLAB_DIR/kind-create.log"; fi
      return 1; }
  unset JOBLAB_BUSYBOX joblab_client joblab_cgroup joblab_server joblab_create_error joblab_daemon joblab_clusters \
    joblab_pod joblab_exit joblab_shards joblab_indexes joblab_failure joblab_deadline joblab_uid joblab_owner \
    joblab_scheduled joblab_before joblab_until joblab_skipped joblab_active joblab_jobs
  unset -f joblab joblab_must_fail
  printf 'Removed the lab files in %s.\n' "$removed_dir"
}
if ! joblab_cleanup; then
  echo 'Fix the cause above and run the Cleanup block again.' >&2
  false
fi
```

On a normal run, kind reports deleting `cka-joblab-<suffix>` and Cleanup prints `Removed the lab files in /tmp/cka-joblab.<suffix>.` If kind reports `failed to update kubeconfig`, remove the run's kubeconfig and its lock with `rm -f -- "$JOBLAB_DIR/kubeconfig" "$JOBLAB_DIR/kubeconfig.lock"` and run Cleanup again. If Docker reports a different daemon, switch back to the daemon whose ID Setup printed. If Cleanup stops for any other reason, fix the cause it reports and run the block again. Leave the run directory in place for recovery.

If you lose the Bash session, take the `JOBLAB_DIR=...` value from Setup. If necessary, `ls -d /tmp/cka-joblab.*` lists candidate directories. Leave it alone if it has no `docker-id` record. Recover the ID with `JOBLAB_DOCKER_ID=$(<"$JOBLAB_DIR/docker-id")`, leave `JOBLAB_CLUSTER` unset, and run Cleanup. It derives the cluster name and, if deletion is needed, uses `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$JOBLAB_DIR/kubeconfig"`. It can finish a run whose cluster is already gone. Do this only for a run directory you know this exercise created.

## Sources

Checked 2026-12-03.

- [Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) and [CKA certification page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) confirm the exam environment. The [CNCF CKA curriculum](https://github.com/cncf/curriculum/blob/master/CKA_Curriculum_v1.37.pdf) defines the Workloads and Scheduling objectives.
- [Jobs](https://kubernetes.io/docs/concepts/workloads/controllers/job/), the [Job API](https://kubernetes.io/docs/reference/kubernetes-api/batch/job-v1/) and [TTL-after-finished](https://kubernetes.io/docs/concepts/workloads/controllers/ttlafterfinished/) cover supported fields, completion modes, conditions and retention.
- The tagged [Job controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/job_controller.go), [backoff implementation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/backoff_utils.go) and [Indexed Job implementation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/indexed_job_utils.go) define condition reasons, counting thresholds, delay, finalizer behavior and index injection. [Batch API defaulting](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/batch/v1/defaults.go) supplies Job and CronJob defaults.
- [CronJobs](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) and the [CronJob API](https://kubernetes.io/docs/reference/kubernetes-api/batch/cron-job-v1/) explain schedule fields, concurrency, suspension and retention. The tagged [CronJob controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/cronjob/cronjob_controllerv2.go), [schedule calculation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/cronjob/utils.go) and [batch validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/batch/validation/validation.go) establish the skip event, catch-up behavior and time-zone refusal.
- [kubectl create job](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/), [create cronjob](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_cronjob/), [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) and [logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) document the CLI forms used here. The tagged [manual Job implementation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_job.go) gives the controller owner reference. The [version-skew policy](https://kubernetes.io/releases/version-skew-policy/#kubectl) defines the supported client window.
- [Feature gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), [removed gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/), the tagged [feature registry](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and [Job update strategy](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/batch/job/strategy.go) establish maturity, gate defaults, lock status and conditions for changing a suspended Job. The [1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) trace changes in that release window. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [kind release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) publish the node image digest. The [kind create implementation](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) documents the name-clash check and best-effort cleanup after failed creation. [Docker Hub's BusyBox tag](https://hub.docker.com/layers/library/busybox/1.38.0/images/sha256-a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4) identifies the workload image.

## Next Module

[Module 2.5: Resource Management](../module-2.5-resource-management/) teaches how requests, limits, and QoS classes shape scheduling and runtime behavior for the pods created by controllers like Jobs, CronJobs, and Deployments.
