---
title: "Module 5.3: Control Plane Failures"
slug: k8s/cka/part5-troubleshooting/module-5.3-control-plane
sidebar:
  order: 4
revision_pending: false
lab:
  id: cka-5.3-control-plane
  url: https://killercoda.com/kubedojo/scenario/cka-5.3-control-plane
  duration: "50-60 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[COMPLEX]` - Critical infrastructure troubleshooting
>
> **Time to Complete**: 50-60 minutes
>
> **Prerequisites**: [Module 5.1 (Methodology)](../module-5.1-methodology/), [Module 1.1 (Control Plane Deep-Dive)](../../part1-cluster-architecture/module-1.1-control-plane/)

The CKA exam environment runs Kubernetes {{exam-version cka}}. This lesson's component facts were checked against Kubernetes 1.37 and its kubeadm defaults; its labs name their own environment, so a lab version is never implied by the exam version. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

This module combines control-plane inspection and recovery planning with one practical scheduler-restoration exercise. The guided work does not include certificate renewal or etcd restore. Use the inspection evidence to choose a next action and state what would disprove your diagnosis.

- **Diagnose API server and static pod failures** by cross-referencing manifests, container runtime state, and kubelet journal evidence.
- **Inspect certificate evidence and plan recovery** by identifying the affected certificate, its manager and consumer, and the validation required before and after a change.
- **Interpret etcd diagnostics and assess a recovery proposal** without treating snapshot metadata or endpoint health as proof of restored Kubernetes state.
- **Demonstrate scheduler restoration** in the owned Task 4 fixture using its API, runtime and Pod scheduling checks; do not extend that result to certificate, etcd or controller recovery.

## Why This Module Matters

Hypothetical scenario: your on-call rotation receives a cluster-wide page because `kubectl get nodes` hangs, new deployments are not rolling out, and the application team is asking whether they should restart every workload. A rushed operator might keep deleting pods, reboot worker nodes, or restart random system services because those actions feel active under pressure. A disciplined control plane responder first asks which component is failing, which dependencies still work, and which evidence will disappear if they restart the wrong thing.

The Kubernetes control plane is the management nervous system for the cluster. The API server is the front desk where every legitimate request is authenticated, authorized, validated, and recorded. The scheduler assigns newly created pods to nodes, the controller manager drives reconciliation loops, and etcd stores the durable truth that all of those components coordinate around. When one piece fails, the symptoms can look similar from a distance, so your first responsibility is to separate "the cluster cannot accept requests" from "the cluster accepts requests but cannot schedule" and from "the cluster accepts requests but cannot reconcile desired state."

This module teaches that separation through the same assets you will use during a real incident: static pod manifests under `/etc/kubernetes/manifests`, the kubelet journal, CRI-level inspection with `crictl`, kubeadm certificate tooling, API health endpoints, and native etcd commands. You will see why existing workloads often keep running even while control plane writes are frozen, why deleting a static pod usually does not fix a broken manifest, and why API server logs that say `etcd cluster is unavailable` point you toward storage rather than toward a bigger API server restart.

> **The Air Traffic Control Analogy**
>
> The control plane is exactly like air traffic control for your cluster. The API server is the central radio tower; if it goes down, communication between pilots and ground crew stops. The scheduler is the flight planner; without it, new flights cannot be assigned a runway and remain stranded at the gate. The controller manager is the automated monitoring system; it keeps aircraft following assigned routes and notices when expected movement has stopped. Finally, etcd is the authoritative flight record database; if it corrupts or loses quorum, the airport may still have aircraft on runways, but the tower no longer has a reliable operational record.

## Control Plane Dependency Map

Control plane troubleshooting starts with dependency order, not with the loudest error message. Kubernetes deliberately makes the API server the only supported gateway to etcd for normal clients and controllers, which means `kubectl`, kubelets, schedulers, controller managers, cloud controllers, and extension controllers all converge on the same API surface. That design gives Kubernetes a consistent authorization and admission path, but it also means a storage or certificate failure can appear as an API outage from the user side.

In kubeadm-style clusters, the core control plane components are static pods supervised by the local kubelet on each control plane node. That detail matters during outages because the API server does not need to be healthy for the kubelet to read files from disk and start containers. It also means the source of truth for many emergency fixes is the host filesystem, not an object returned by `kubectl edit`, and your recovery workflow must include local node access.

```mermaid
flowchart TD
    ETCD[(etcd\nStorage)]
    API[API Server\nGateway]
    SCHED[Scheduler]
    CM[Controller\nManager]
    CCM[Cloud\nController]
    KUBECTL[kubectl]
    KUBELET[kubelet]
    CONTROLLERS[External\nControllers]

    API -->|Reads/Writes| ETCD
    KUBECTL -->|REST calls| API
    KUBELET -->|Status updates| API
    CONTROLLERS -->|Reconciliation| API

    SCHED -.->|Watches/Binds| API
    CM -.->|Watches/Updates| API
    CCM -.->|Watches/Updates| API

    classDef critical fill:#f9f,color:#111,stroke:#333,stroke-width:2px;
    class ETCD,API critical;
```

The diagram shows why a simple "control plane is down" statement is too vague to be useful. If etcd is unhealthy, the API server cannot reliably read or write state, and every higher-level controller eventually feels the pain. If the API server is down while etcd is healthy, controllers and users cannot reach the gateway, but local runtime inspection can still tell you whether static pods are running. If the scheduler is down, existing pods continue running because kubelets already have their assignments, while new pods remain pending until scheduling resumes.

That distinction also explains why users can report contradictory symptoms during the same incident. One team may say their application is still serving traffic, another may say their rollout is frozen, and a platform engineer may see `kubectl` timing out from a laptop. Those reports are not mutually exclusive. Existing containers continue doing work because kubelets and container runtimes do not need a constant API connection for every CPU cycle, while new desired-state changes need the control plane to accept, store, schedule, and reconcile them.

When you interview the cluster during an outage, ask questions in dependency order. Can the API server answer a cheap health request? Can it read and write through etcd? Can the scheduler observe unscheduled pods and bind them? Can the controller manager create the secondary objects that desired state requires? Each answer narrows the search space, and each "no" tells you which commands still have value. A failed API query does not make scheduler events useful, while a healthy API with pending pods makes scheduler events extremely useful.

```text
┌──────────────────────────────────────────────────────────────┐
│                 CONTROL PLANE DEPENDENCIES                   │
│                                                              │
│                      ┌─────────────┐                         │
│                      │    etcd     │                         │
│                      │  (storage)  │                         │
│                      └──────┬──────┘                         │
│                             │                                │
│                             ▼                                │
│                      ┌─────────────┐                         │
│                      │ API Server  │◄──── kubectl            │
│                      │  (gateway)  │◄──── kubelet            │
│                      └──────┬──────┘◄──── controllers        │
│                             │                                │
│              ┌──────────────┼──────────────┐                 │
│              │              │              │                 │
│              ▼              ▼              ▼                 │
│       ┌───────────┐  ┌───────────┐  ┌───────────┐           │
│       │ Scheduler │  │ Controller│  │   Cloud   │           │
│       │           │  │  Manager  │  │ Controller│           │
│       └───────────┘  └───────────┘  └───────────┘           │
│                                                              │
│   If etcd fails     -> Everything that needs state fails     │
│   If API server     -> Nothing can communicate through API   │
│   If scheduler      -> New pods will not be scheduled        │
│   If controller-mgr -> Resources will not reconcile          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Static pod supervision is the practical bridge between architecture and recovery. The kubelet watches a configured directory (`staticPodPath` in its configuration file), reads pod manifests from disk, and asks the local container runtime to create the control plane containers. If a manifest is moved out of the directory, the kubelet stops the static pod; if a corrected manifest returns, the kubelet starts it again. That behavior is useful, but it is unforgiving: a YAML indentation error, wrong certificate path, or misspelled flag can keep the component in a crash loop until the file is corrected.

Static pods also create a useful mental boundary between "Kubernetes object" and "node-local instruction." The mirrored pod object shown by the API is a report from the kubelet, not the primary configuration: the static Pod documentation says these Pods are visible on the API server but cannot be controlled from there. If you delete that mirrored pod, the kubelet does not remove the static Pod, and the mirror reappears. If you edit the disk manifest, the kubelet changes the real instruction. That is why control plane repair usually involves SSH, root privileges, and disciplined file handling rather than only API operations.

The kubelet reads **every file in that directory whose name does not start with a dot**; it does not filter by extension. A copy such as `kube-apiserver.yaml.bak` left beside the original is loaded as a second Pod with the same name, and the static Pod documentation warns that the outdated backup's spec can silently take effect. Keep backups outside the watched directory, for example under `/etc/kubernetes/backup/`. In the kubelet 1.37 source the directory scan is the glob `[^.]*`, which is exactly this rule. <!-- exam-version-literal: example 1.37 -->

```text
# Static pod manifest location (kubeadm default staticPodPath)
/etc/kubernetes/manifests/
├── etcd.yaml
├── kube-apiserver.yaml
├── kube-controller-manager.yaml
└── kube-scheduler.yaml

# The kubelet loads every file here whose name does not start with a dot.
# Adding, changing or removing a file creates, restarts or stops that Pod.
```

kubeadm also gives each control-plane static Pod its own health probes, which tell you what the kubelet itself is testing before it restarts a container. In the kubeadm 1.37 manifests, the API server is probed on `/livez` and `/readyz` (its bind port, 6443 by default), the scheduler on `/livez` and `/readyz` (port 10259), the controller manager on `/healthz` (port 10257), and local etcd on `/livez` and `/readyz` through its plain-HTTP metrics listener on `127.0.0.1:2381`. A probe failure in the kubelet journal names one of these paths, which narrows the failing component quickly. <!-- exam-version-literal: example 1.37 -->

Establish API health before choosing the local runtime route. [`/livez` and `/readyz`](https://kubernetes.io/docs/reference/using-api/health-checks/#api-endpoints-for-health) answer different questions: whether the API server should be restarted, and whether it is ready to accept traffic. HTTP 200 is success for the requested endpoint; a readiness failure can reflect initialization or an unavailable dependency such as etcd. `/healthz` has been deprecated since Kubernetes v1.16 in favour of these two. A connection, authentication or TLS error is not a returned failing health check, and API readiness does not prove scheduling or reconciliation. <!-- exam-version-literal: historical 1.16 -->

Run this Bash block from your diagnostic workstation with an explicitly identified disposable kubeconfig and context. Set `API_KUBECONFIG` to its absolute path and `API_CONTEXT` to that context; do not guess a host or switch global context. Verbose check details are for human interpretation, not a stable machine-parsing contract. The block asks both endpoints even when the first one fails, because a failing `/livez` and the `/readyz` answer are two separate observations; it lists Pods only when both answered with success. Record the actual result and error; stop rather than assuming API failure means the process is absent.

```bash
(
  : "${API_KUBECONFIG:?Set the known disposable kubeconfig path}"
  : "${API_CONTEXT:?Set its explicit context}"
  [[ "$API_KUBECONFIG" == /* && -r "$API_KUBECONFIG" ]] || exit 1
  api=(kubectl --kubeconfig "$API_KUBECONFIG" --context "$API_CONTEXT" --request-timeout=10s)
  failed=0
  for endpoint in livez readyz; do
    printf '\nAPI %s diagnostic:\n' "$endpoint"
    if ! "${api[@]}" get --raw="/$endpoint?verbose"; then
      printf 'API %s request failed (exit status above); record it.\n' "$endpoint" >&2
      failed=1
    fi
  done
  [[ "$failed" -eq 0 ]] || exit 1
  "${api[@]}" -n kube-system get pods -o wide
)
```

**Pause and predict:** if `kubectl -n kube-system get pods` hangs, but `crictl ps` on the control plane node shows the API server container repeatedly restarting, which layer are you actually observing?

<details>
<summary>Reveal the prediction</summary>

You are no longer testing workload scheduling or controller reconciliation; you are testing whether the local kubelet can keep a static pod alive from its manifest and dependencies.

</details>

Compare your prediction with the evidence sources that still answer during that outage, and note which ones merely repeat the symptom before you pick the next command.

## Diagnosing API Server and Certificate Failures

The API server is the public gateway for Kubernetes state. It authenticates clients, applies authorization, runs admission plugins, validates objects, and persists accepted changes to etcd. When it is unavailable, `kubectl` becomes a symptom generator rather than a complete diagnostic tool, because the client can only tell you that the gateway did not answer. The next useful evidence usually comes from the control plane node itself.

It helps to think of the API server as a strict clerk rather than as the warehouse. The clerk checks identity, validates forms, applies policy, and records approved transactions in the warehouse, but the clerk does not personally hold the durable inventory. If the clerk cannot reach the warehouse, customers experience a front-desk failure even though the root problem is behind the desk. This analogy keeps you from overfitting on the first command that fails and pushes you to test whether the API process, its certificates, and its storage client are each healthy.

```text
┌──────────────────────────────────────────────────────────────┐
│                API SERVER FAILURE SYMPTOMS                   │
│                                                              │
│   Symptom                        Indicates                   │
│   ─────────────────────────────────────────────────────────  │
│   kubectl hangs/times out        API server unreachable      │
│   "connection refused"           API server not listening    │
│   "unable to connect to server"  Network/firewall issue      │
│   "Unauthorized"                 Auth/cert issue             │
│   "etcd cluster is unavailable"  API can't reach etcd        │
│   Very slow responses            Overloaded or etcd slow     │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Treat API outage triage as a layer-by-layer reduction. First prove whether the process exists, then whether it is repeatedly crashing, then whether the kubelet rejects the manifest, then whether the process fails because of certificates, flags, ports, or etcd. This order protects time during an exam and protects evidence during an incident, because you inspect before you restart.

The most common mistake in this phase is treating all connection failures as equivalent. `connection refused` means something actively declined the TCP connection or nothing is listening where you expected. A TLS error means the process may be listening but trust failed. A timeout can mean routing, firewalling, overload, or a hung endpoint. Those differences change the next diagnostic step. Good responders read the exact error string aloud, then choose the command that tests the next smallest assumption.

### Select an API server container explicitly

The following route runs in a root Bash shell on the independently identified disposable Linux control-plane node, not on the workstation. Require `jq`, a crictl client from the cri-tools minor that matches the cluster (v1.37.x for a 1.37 node; the cri-tools project recommends using the same cri-tools and Kubernetes minor) and the known local CRI endpoint. Set `CRI_RUNTIME_ENDPOINT` from fixture provisioning; `unix:///run/containerd/containerd.sock` is a containerd example, not automatic discovery. `CRICTL_BIN` may name the version-matched executable; otherwise the block uses `crictl` on PATH. A known endpoint and client version are prerequisites, not proof that a connection will work. <!-- exam-version-literal: example 1.37 -->

The [CRI guide](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) supports listing containers and requesting a selected container's logs. This helper validates one component-specific listing and displays full IDs, state and raw creation timestamps. Select the relevant attempt using incident evidence; neither first nor last row is assumed newest. It conservatively accepts only nonempty IDs using letters, digits, `_`, `.`, `:` or `-`, and digit-string timestamps; these are this helper's validation rules, not a universal CRI format claim. It does not convert nanosecond strings to jq numbers.

```bash
(
  [[ $EUID == 0 ]] || { echo 'Use the identified disposable node root shell.' >&2; exit 1; }
  : "${CRI_RUNTIME_ENDPOINT:?Set the known local CRI endpoint}"
  [[ "$CRI_RUNTIME_ENDPOINT" == unix:///* ]] || { echo 'Expected a known Linux Unix-socket endpoint.' >&2; exit 1; }
  cri=${CRICTL_BIN:-crictl}
  command -v "$cri" >/dev/null && command -v jq >/dev/null || exit 1
  client_version=$("$cri" --version) || exit 1
  [[ "$client_version" =~ ^crictl\ version\ v?1\.37\.[0-9]+$ ]] || {
    echo 'This route requires a crictl client from cri-tools 1.37 for a 1.37 node.' >&2; exit 1;
  }
  containers=$("$cri" --runtime-endpoint "$CRI_RUNTIME_ENDPOINT" --timeout=10s ps -a --name kube-apiserver -o json) || exit 1
  jq -e -s '
    length == 1 and (.[0] |
    type == "object" and (.containers | type == "array") and
    (.containers | length > 0) and
    all(.containers[];
      type == "object" and
      (.id | type == "string" and test("^[A-Za-z0-9][A-Za-z0-9_.:-]*$")) and
      (.metadata.name == "kube-apiserver") and
      (.state | type == "string" and length > 0) and
      (.createdAt | type == "string" and test("^[0-9]+$"))))
  ' <<< "$containers" >/dev/null || {
    echo 'Empty, malformed or wrong-component container listing; stop.' >&2; exit 1;
  }
  printf 'ID\tSTATE\tCREATED_AT (raw)\n'
  jq -r '.containers[] | [.id, .state, .createdAt] | @tsv' <<< "$containers" || exit 1
  printf 'Select one full kube-apiserver container ID from this listing: '
  IFS= read -r selected_id || exit 1
  [[ "$selected_id" =~ ^[A-Za-z0-9][A-Za-z0-9_.:-]*$ ]] || {
    echo 'Empty or malformed selection; stop.' >&2; exit 1;
  }
  jq -e --arg id "$selected_id" '
    [.containers[] | select(.id == $id and .metadata.name == "kube-apiserver")] | length == 1
  ' <<< "$containers" >/dev/null || {
    echo 'Selected ID absent or ambiguous in the validated listing; stop.' >&2; exit 1;
  }
  "$cri" --runtime-endpoint "$CRI_RUNTIME_ENDPOINT" --timeout=10s logs --tail=100 "$selected_id" || {
    echo 'Log request failed; the container may have disappeared. Preserve the error.' >&2; exit 1;
  }
)
```

The log request does not follow a stream and returns at most the requested tail; a vanished container or runtime error must remain a failed observation. Multiple stopped attempts are evidence to correlate with the incident, not permission to restart manifests. Record the selected ID and compare the error with its component dependencies.

From the same identified node root shell, inspect the manifest and journal without changing them. This requires `journalctl` and a retained kubelet journal; no matching entries do not establish that the kubelet is healthy or that no error occurred.

```bash
ls -la /etc/kubernetes/manifests/kube-apiserver.yaml
journalctl --no-pager -u kubelet --since "20 minutes ago" -n 100 | grep -i apiserver
```

Certificates deserve special attention because kubeadm-managed non-CA control plane certificates have short enough lifetimes to create predictable maintenance incidents. Mutual TLS is not decorative in Kubernetes; it is how the API server trusts kubelets, clients, and peer components. An expired API server serving certificate, client certificate, or etcd client certificate can make a previously stable control plane fail without any workload deployment or manifest change.

Certificate failures often feel mysterious because they can appear suddenly after months of normal operation. Nothing changed in Git, no one edited a manifest, and the same automation that worked yesterday now fails with `x509` errors. That is exactly why expiration checks belong in routine maintenance rather than only in incident response. During an outage, the certificate dates help you decide whether the failure is time-driven or whether the TLS error is caused by wrong file paths, wrong certificate authorities, or a component presenting the wrong identity.

Three kubeadm facts explain the usual timing. Client certificates that kubeadm generates expire after one year by default, and CA certificates after ten; both periods are configurable through `certificateValidityPeriod` and `caCertificateValidityPeriod` in the kubeadm `ClusterConfiguration`. `kubeadm upgrade` renews all the certificates it manages, so a cluster upgraded at least once a year rarely meets expiry, while a cluster that skipped upgrades for a year is the classic candidate. And `kubeadm certs renew` only writes new files: the kubeadm documentation says to restart the control plane Pods afterwards, because dynamic certificate reload is not supported for every component and certificate, and that static Pods cannot be restarted with `kubectl`. Some consumers do reload: in the 1.37 source the API server watches its own serving pair (`--tls-cert-file`, `--tls-private-key-file`) and reloads it from disk. So after a renewal, verify what each consumer actually presents or uses rather than assuming either behaviour. <!-- exam-version-literal: example 1.37 -->

The API server also holds one certificate that is not under `/etc/kubernetes/pki`: a self-signed loopback **serving** certificate it generates in memory at startup, valid for about three years. The API server presents it when its own internal client connects to itself, and that client trusts it as its CA. Since Kubernetes v1.36 the liveness check `loopback-serving-certificate` fails once it expires ("loopback serving certificate is expired" in `/livez?verbose`), so the kubelet restarts the container and a fresh certificate is generated. A long-running API server that restarts on that named liveness check, with no file-based certificate near expiry, is the case this explains. <!-- exam-version-literal: historical 1.36 -->

Run these read-only inspections from an explicitly identified disposable kubeadm node's root shell with `openssl` and `kubeadm` installed. Do not infer that the current terminal is on that node or that the fixture has an expired certificate. Record tool failures and missing files as missing evidence.

```bash
# Inspect the API server certificate validity window.
openssl x509 -in /etc/kubernetes/pki/apiserver.crt -text -noout | grep -A 2 "Validity"

# Let kubeadm summarize certificate expiration for the cluster.
kubeadm certs check-expiration
```

### Certificate inspection and recovery decision

Use the preceding inspection commands only on the identified disposable kubeadm fixture. Record their actual output and the relevant TLS error; if inspection cannot run, record the missing evidence. Expiration output alone does not demonstrate an outage or its recovery.

Before opening the explanation, write a decision note:

- **Evidence:** which named certificate and consumer are implicated, what validity dates were observed, and whether kubeadm reports external management.
- **Competing hypothesis:** could the failure instead be an unreadable certificate path, wrong trust chain, or unreachable etcd endpoint?
- **Rejecting observation:** first match the certificate to the identity implicated in the error. A validity window covering the relevant time rejects expiry of that certificate; it does not rule out another expired certificate or an unrelated dependency failure. Record the observation rather than inventing it.
- **Proposed validation:** specify baseline function, changed certificate identity, consumer reload evidence and recovered function. Renewal alone would not prove recovery from expiry.

<details>
<summary>Compare your certificate recovery decision</summary>

[Certificate Management with kubeadm](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal) distinguishes kubeadm-managed and externally managed certificates (the `EXTERNALLY MANAGED` column of `kubeadm certs check-expiration`). Identify the manager before proposing a renewal. A consuming control-plane Pod must reload renewed files; deleting its API mirror Pod is not the static Pod restart mechanism. The documented restart is to move the manifest out of `/etc/kubernetes/manifests/`, wait for the kubelet's `fileCheckFrequency` (20 seconds by default) until the Pod stops, then move it back. A separate execution contract must preserve original credentials and manifests, identify the one certificate and consumer, and handle interruptions before any renewal or reload is attempted. This exercise does not supply or execute those mutations.

Earlier owned disposable-fixture work for that contract, recorded on 2026-09-12 in issue [#2478](https://github.com/kube-dojo/kube-dojo.github.io/issues/2478) on a kind Kubernetes `v1.35.0` fixture, validated **apiserver serving-certificate only**. It was not repeated on a 1.37 fixture for this renewal. The evidence covered: private backup custody, stop consumer → renew → return unchanged manifest, rollback to baseline fingerprint, and labelled interrupt → continue to verified rollback. Accept recovery claims only when public evidence shows a new (or restored) fingerprint, a returned kube-apiserver consumer, trusted served TLS, and an authenticated existing marker read/write — not because a renew command exited zero. <!-- exam-version-literal: example 1.37 -->

</details>

### Manifest evidence before a proposed change

Manifest damage is another hypothesis: compare the observed component error with its configured flags and paths. Do not edit the watched directory as a diagnostic test. Run the read-only inspection below from the identified disposable node's root shell. It shows selected endpoint and certificate flags, not the complete manifest, and neither creates a backup nor applies a repair.

```bash
grep -E -- '--(etcd-servers|client-ca-file|tls-cert-file|tls-private-key-file)=' /etc/kubernetes/manifests/kube-apiserver.yaml
```

Record the suspect flag or path, a competing dependency failure, and the observation that distinguishes them. Propose how an owned recovery fixture would preserve the original manifest, refuse destination collisions, restore it after interruption, and verify component function. The schematic YAML below is an inspection aid, not a replacement manifest to apply; kubeadm tags the control-plane images with the cluster version, so a 1.37 cluster shows a `v1.37.x` tag. <!-- exam-version-literal: example 1.37 -->

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: kube-apiserver
  namespace: kube-system
spec:
  containers:
  - command:
    - kube-apiserver
    - --advertise-address=10.0.0.10
    - --etcd-servers=https://127.0.0.1:2379
    image: registry.k8s.io/kube-apiserver:v1.37.0
```

The manifest says what the kubelet was asked to run; it does not prove which flags the running process started with, for example after someone edited the file and the Pod has not been recreated yet. When the API answers, the `/flagz` endpoint shows the command-line flags the running API server was started with, and `/statusz` shows its binary version and start time. Both endpoints are beta and enabled by default since Kubernetes v1.36 (feature gates `ComponentFlagz` and `ComponentStatusz`), and they need a credential allowed to read non-resource URLs, such as the sandbox administrator's. Their plain-text output is for human reading only: in the 1.37 source the `/flagz` text format even picks its name-value separator at random (`:`, `: `, `=` or a space), so a `grep` for `name=` can silently match nothing. Read the whole output, or request the structured `config.k8s.io/v1beta1` form with the `Accept` header the z-pages documentation gives. In an HA control plane the request reaches whichever API server replica answers, so compare flags, start time and manifest on the same replica. A start time older than your manifest edit means the edit has not taken effect. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->

```bash
# Run from the diagnostic workstation with the sandbox kubeconfig and context set earlier.
# Read both outputs in full; do not filter the text format by a separator.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get --raw /statusz
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get --raw /flagz
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Certificate expired | `x509: certificate has expired` | Inspect expiration and ownership; plan renewal and consumer reload under a separate recovery contract |
| etcd unreachable | `etcd cluster is unavailable` | Check etcd health directly before changing API server flags |
| Wrong etcd endpoints | Startup failure or repeated backend errors | Check `--etcd-servers` in the API server manifest |
| Port conflict | `bind: address already in use` | Identify the process holding TCP 6443 before restarting services |
| Out of memory | OOMKilled or very slow responses | Preserve logs, check node pressure, then increase resources or reduce load |
| Incorrect flags | Component exits immediately | Compare manifest flags with the `kube-apiserver` reference for the cluster's minor; once the API answers, compare `/flagz` with the manifest |
| Backup copy in the manifest directory | Old flags keep coming back after a fix | Move every copy out of `/etc/kubernetes/manifests/`; the kubelet loads all non-dot files there |

Before proposing renewal or manifest editing, state what evidence would reject your hypothesis. A valid certificate window with an etcd connection error points toward dependency inspection; it does not justify blanket certificate renewal.

## Restoring Scheduling and Reconciliation

The scheduler and controller manager are easier to confuse than they should be because both failures often show up as application teams saying, "Kubernetes is not doing anything." The difference is precise. The scheduler assigns a node to newly created pods, while the controller manager creates and updates objects so actual state converges on desired state. If pods are created but never assigned, think scheduler; if expected pods or endpoints are not created at all, think controller manager.

```text
┌──────────────────────────────────────────────────────────────┐
│               SCHEDULER FAILURE SYMPTOMS                     │
│                                                              │
│   Symptom                           Check                    │
│   ─────────────────────────────────────────────────────────  │
│   New pods Pending, no nodeName     Scheduler not running    │
│   "no nodes available to schedule"  All nodes unschedulable  │
│   Pods not being distributed        Scheduler misconfigured  │
│   Very slow scheduling              Scheduler overloaded     │
│                                                              │
│   Remember: Existing pods keep running when scheduler fails! │
│   Only NEW pods are affected.                                │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Scheduler investigation should start with pending pods and events because the scheduler is usually explicit about why it rejected nodes. Taints, node selectors, topology spread constraints, insufficient CPU, and unschedulable nodes are ordinary placement failures, not scheduler outages. A true scheduler outage is more likely when all new pods remain pending even though resources are available and scheduler logs or static pod status show a crash, authentication failure, or leader election problem.

The word Pending is therefore not a diagnosis. The Pending phase covers time before scheduling and time after it: a Pod is still Pending while its assigned node pulls images or sets it up. Check `spec.nodeName` or the `PodScheduled` condition first; only a Pod with no node is a scheduling question. Such a Pod can be unassigned because the scheduler never saw it, because the scheduler saw it and rejected every node, because the pod references an unavailable volume, or because admission allowed a spec that cannot be satisfied by current nodes. Your job is to distinguish "no scheduling decision happened" from "a scheduling decision failed for known reasons." Events are the cheapest way to make that distinction when the API is available, and scheduler logs are the next layer when events stop updating or look inconsistent.

The API-side commands in this module name the sandbox kubeconfig and context on every line, using the `API_KUBECONFIG` and `API_CONTEXT` values from the API health block, so none of them depends on which context happens to be current. Three more values stand in for names you read from the cluster: `CP_NODE_NAME` is the control-plane Node object name (static Pod mirrors are named `<component>-<node name>`), and `POD_NS` and `POD` name the Pod you are investigating. Each command stops with a short message if a value it needs is unset. In the exam, each task tells you which context to use; the habit is the same.

```bash
# Check scheduler pod status.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pod -l component=kube-scheduler

# Check scheduler logs; CP_NODE_NAME is the control-plane Node object name.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "kube-scheduler-${CP_NODE_NAME:?}"

# Check for scheduling events.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" get events -A --field-selector reason=FailedScheduling

# Describe a pending pod for the specific scheduling reason.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n "${POD_NS:?}" describe pod "${POD:?}" | grep -A 10 Events
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Scheduler not running | All new pods Pending with no `nodeName` | Check `/etc/kubernetes/manifests/kube-scheduler.yaml` and kubelet logs |
| Cannot connect to API | Scheduler logs show connection refused or TLS errors | Check `scheduler.conf`, client certificates, and API health |
| Leader election failed | Scheduler running but not active | Check Lease access, clocks, and `--leader-elect` settings |
| No nodes available | FailedScheduling events list constraints | Fix taints, selectors, resources, or node readiness rather than the scheduler |

The scheduler static pod has fewer moving parts than the API server, but a wrong kubeconfig path or broken YAML file is enough to stop it. Use the manifest and kubeconfig as your source of truth, then validate with logs and a small test workload. Avoid treating every pending pod as a scheduler crash; the event stream tells you whether Kubernetes made a placement decision and rejected all nodes for understandable reasons.

Leader election adds one more wrinkle in highly available control planes. Multiple scheduler instances may run, but only the active leader should bind pods. If leader election fails, you may see a healthy-looking container that is not actually doing useful scheduling work. Check whether the scheduler can read and update its Lease object, whether clocks are sane, and whether API connectivity is stable enough for lease renewal. A process can be alive and still fail its responsibility.

The scheduler and the controller manager each keep their leader election state in a Lease in `kube-system`, named after the component. `holderIdentity` names the current leader and `renewTime` shows when it last renewed; a renew time that stops moving while the container still runs is the "alive but not leading" signature.

```bash
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get lease kube-scheduler kube-controller-manager \
  -o custom-columns=NAME:.metadata.name,HOLDER:.spec.holderIdentity,RENEWED:.spec.renewTime
```

On the control-plane node itself, check the scheduler's manifest and kubeconfig without relying on the API:

```bash
# Check manifest exists.
sudo cat /etc/kubernetes/manifests/kube-scheduler.yaml

# Check for obvious YAML and command issues without relying on API availability.
sudo grep -n -- "--kubeconfig\\|--leader-elect" /etc/kubernetes/manifests/kube-scheduler.yaml

# Common flags to verify:
# --kubeconfig=/etc/kubernetes/scheduler.conf
# --leader-elect=true

# Verify kubeconfig exists.
sudo ls -la /etc/kubernetes/scheduler.conf
```

Hypothetical scenario: the scheduler pod is crash-looping during a lab, and one critical pod already exists in the API but has no `nodeName`. You cannot fix that by patching `spec.nodeName` on the existing Pod: Pod update validation allows only a short list of spec changes (container images, `activeDeadlineSeconds`, added tolerations and a few others), and the API server rejects the patch with `pod updates may not change fields other than ...`. The scheduler itself binds through the Pod's `binding` subresource. In a lab, the manual equivalent is to recreate the Pod with `spec.nodeName` already set. That only helps a bare Pod; deleting a controller-owned Pod just makes its controller create another unscheduled one. It bypasses filtering and scoring, so you must be certain the target node can run the pod and that you are not hiding the real scheduler failure. It is an exercise that shows what the scheduler normally writes, not a routine production fix.

The block below is destructive: `kubectl replace --force` deletes the Pod before it creates the replacement. It therefore checks first that the Pod is bare and unassigned and that `TARGET_NODE` exists, writes the original and the prepared spec to a new private directory, sets `nodeName` with `jq` instead of a hand edit, and finally confirms the new Pod's assignment. If the create step fails after the delete, the original spec is still in that directory.

```bash
# Controlled lab only. POD_NS and POD name a bare, unassigned Pod;
# TARGET_NODE is a node you have checked can run it.
(
  set -euo pipefail
  k=(kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" --request-timeout=10s)
  : "${POD_NS:?}" "${POD:?}" "${TARGET_NODE:?}"
  "${k[@]}" get node "$TARGET_NODE" >/dev/null
  pod_json="$("${k[@]}" -n "$POD_NS" get pod "$POD" -o json)"
  jq -e '((.metadata.ownerReferences // []) | length) == 0 and ((.spec.nodeName // "") == "")' <<<"$pod_json" >/dev/null ||
    { echo 'The Pod is controller-owned or already assigned; stop.' >&2; exit 1; }
  work="$(mktemp -d)"
  printf '%s\n' "$pod_json" > "$work/original.json"
  jq --arg node "$TARGET_NODE" '.spec.nodeName = $node
    | del(.status, .metadata.resourceVersion, .metadata.uid, .metadata.creationTimestamp, .metadata.managedFields)' \
    <<<"$pod_json" > "$work/assigned.json"
  echo "Original Pod spec saved in $work/original.json"
  "${k[@]}" replace --force -f "$work/assigned.json"
  [[ "$("${k[@]}" -n "$POD_NS" get pod "$POD" -o jsonpath='{.spec.nodeName}')" == "$TARGET_NODE" ]] ||
    { echo "The new Pod is not assigned to $TARGET_NODE; inspect it and $work." >&2; exit 1; }
)
```

Controller manager failures have a different signature. The API may accept a Deployment object, but the ReplicaSet or Pods may not appear. A Node may remain NotReady without normal eviction behavior. A Service may lack EndpointSlices even though matching ready pods exist; EndpointSlices are what kube-proxy and most consumers read, and the older Endpoints API has been deprecated since Kubernetes v1.33. <!-- exam-version-literal: historical 1.33 --> These symptoms mean the watchers and reconciliation loops that continuously repair the cluster have stopped making progress.

The controller manager is easy to underestimate because it is a single pod name hiding many separate controllers. ReplicaSets, Jobs, Nodes, endpoints, service accounts, certificates, garbage collection, and other cluster behaviors depend on loops inside that binary. A failure may be broad, where the whole component cannot authenticate to the API, or narrow, where one controller lacks a key file or permission it needs. Broad failures usually produce many stale resources at once; narrow failures require matching a symptom to the specific controller responsible for that resource family.

```text
┌──────────────────────────────────────────────────────────────┐
│            CONTROLLER MANAGER FAILURE SYMPTOMS               │
│                                                              │
│   Symptom                           Affected Controller      │
│   ─────────────────────────────────────────────────────────  │
│   Deployment has no ReplicaSet      Deployment controller    │
│   ReplicaSet creates no Pods        ReplicaSet controller    │
│   Deleted pods not replaced         ReplicaSet controller    │
│   PVCs stay Pending                 PV controller            │
│   Services have no endpoints        EndpointSlice controller │
│   Nodes stay NotReady forever       Node controller          │
│   Jobs don't complete               Job controller           │
│   No automatic cleanup              GC controller            │
│                                                              │
│   The cluster freezes in current state: no reconciliation.   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Diagnosing the controller manager starts with confirming the static pod and then proving at least one reconciliation loop works. A tiny test Deployment is useful only when the API server and scheduler are already healthy enough to support it; otherwise, the test will mix several failure domains. In a real outage, read the controller manager logs first, then run the smallest functional probe that answers your specific question.

For example, if Deployments create ReplicaSets but Services do not receive endpoints, you do not need to test every controller. You need to inspect the endpoint-related path, matching labels, pod readiness, and controller logs for that family. If no secondary resources appear from any desired object, the controller manager's API access or process health becomes more likely. This habit of choosing a probe that matches one controller keeps the incident from turning into a random walk through cluster features.

```bash
# Check controller manager pod.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pod -l component=kube-controller-manager

# Check logs; CP_NODE_NAME is the control-plane Node object name.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "kube-controller-manager-${CP_NODE_NAME:?}"

# Check for specific controller issues.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "kube-controller-manager-${CP_NODE_NAME:?}" | grep -i error

# Verify a reconciliation loop after API and scheduler health are known,
# in a uniquely named namespace that only this probe creates and removes.
PROBE_NS="cm-probe-$(date -u +%Y%m%d%H%M%S)-$$"
k=(kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" --request-timeout=10s)
if "${k[@]}" create namespace "$PROBE_NS"; then
  if "${k[@]}" -n "$PROBE_NS" create deployment test --image=registry.k8s.io/pause:3.10.2; then
    rs_seen=0
    for _ in {1..30}; do
      if rs=$("${k[@]}" -n "$PROBE_NS" get rs -l app=test -o name) && [[ -n "$rs" ]]; then rs_seen=1; break; fi
      sleep 2
    done
    if [[ "$rs_seen" -eq 1 ]]; then
      echo 'The Deployment controller created a ReplicaSet.'
    else
      echo 'No ReplicaSet within 60 seconds: reconciliation evidence is missing, not passed.' >&2
    fi
  else
    echo 'Deployment creation failed; this probe produced no reconciliation evidence.' >&2
  fi
  # Namespace deletion itself needs the namespace controller in the controller manager,
  # so do not wait for it here.
  "${k[@]}" delete namespace "$PROBE_NS" --wait=false
  echo "If $PROBE_NS stays Terminating, delete it again after the controller manager recovers."
fi
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Not running | No reconciliation progresses | Check static pod manifest and kubelet logs |
| Service account key missing | Controllers cannot create or authenticate work | Verify `--service-account-private-key-file` and mounted files |
| Cannot connect to API | Most controllers fail together | Check `controller-manager.conf`, API health, and TLS errors |
| Cluster signing cert missing | CSRs are not approved or signed | Check `--cluster-signing-cert-file` and related CA paths |

The controller manager carries several certificate and key paths because different controllers need to sign, identify, and trust different pieces of cluster state. A typo in a volume mount can break broad automation while leaving the API server responsive, which is why "kubectl works" is not proof that reconciliation works. Compare the manifest flags with the files on disk, and remember that static pod manifest changes restart the component automatically through the kubelet.

```bash
# Check manifest.
sudo cat /etc/kubernetes/manifests/kube-controller-manager.yaml

# Key flags to verify:
# --kubeconfig=/etc/kubernetes/controller-manager.conf
# --service-account-private-key-file=/etc/kubernetes/pki/sa.key
# --cluster-signing-cert-file=/etc/kubernetes/pki/ca.crt
# --root-ca-file=/etc/kubernetes/pki/ca.crt

# Verify files exist.
sudo ls -la /etc/kubernetes/pki/
```

Which approach would you choose here and why: testing reconciliation by creating a Deployment, or reading controller manager logs first? If you do not yet know whether the API and scheduler are healthy, logs are the cleaner first step because a failed test Deployment could be caused by several layers at once.

## Evaluating etcd and Static Pod Recovery

etcd is the durable backing store for Kubernetes, so it deserves a slower and more respectful workflow than stateless components. Restarting the API server may clear a stale connection, but it cannot repair lost etcd quorum, disk exhaustion, data directory corruption, bad member peer configuration, or TLS failure between API server and etcd. When the API server reports storage errors, treat it as a witness pointing toward the database, not as the prime suspect.

```mermaid
flowchart TD
    ETCD[etcd DOWN]
    W[No writes]
    R[No reads]
    A[API errors]

    C1[Can't create\nresources]
    C2[Can't list\nresources]
    C3["etcd cluster\nis unavailable"]

    ETCD --> W
    ETCD --> R
    ETCD --> A

    W --> C1
    R --> C2
    A --> C3

    style ETCD fill:#ffcccc,color:#111,stroke:#ff0000
```

```text
┌──────────────────────────────────────────────────────────────┐
│                   ETCD FAILURE IMPACT                        │
│                                                              │
│   ┌─────────────────────────────────────────────────────┐    │
│   │                    etcd DOWN                        │    │
│   └────────────────────────┬────────────────────────────┘    │
│                            │                                  │
│              ┌─────────────┼─────────────┐                   │
│              ▼             ▼             ▼                   │
│         No writes      No reads     API errors               │
│              │             │             │                   │
│              ▼             ▼             ▼                   │
│         Can't create   Can't list  "etcd cluster             │
│         resources      resources    is unavailable"          │
│                                                              │
│   Note: Existing pods keep running because kubelet is local.  │
│   New cluster changes cannot be made until storage recovers. │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

etcd health checks require the same TLS seriousness as the rest of the control plane. In a default kubeadm cluster with stacked (local) etcd on IPv4, the etcd static pod exposes a secure client endpoint on `127.0.0.1:2379`, and `etcdctl` needs the etcd CA plus a client certificate and key that etcd trusts. kubeadm issues a dedicated pair for exactly this, `etcd/healthcheck-client.crt` and `.key`, and the commands below use it. The API server uses a different pair, `apiserver-etcd-client.crt` and `.key` (its `--etcd-certfile` and `--etcd-keyfile` flags), so a healthy diagnostic with the health-check pair does not prove the API server's own etcd identity works: when API server logs show TLS errors towards etcd, check that pair's row in `kubeadm certs check-expiration` and the flags in its manifest. If you omit the TLS flags, a failure may only prove that your diagnostic command is incomplete, not that etcd is down. kubeadm does not install `etcdctl` on the node (the kind `v1.35.0` node image used for this course's earlier etcd fixture had none on its PATH), so the tool must come from your fixture's provisioning.

Quorum is the core concept behind etcd recovery decisions. In a multi-member cluster, etcd must have enough healthy members to agree on state changes before it can safely accept writes. Losing one member in an appropriately sized cluster may be survivable, while losing too many members turns the database into a system that cannot make progress. That is why member removal, snapshot restore, and data directory replacement must be planned carefully; the wrong action can turn a degraded cluster into a cluster with no agreed history.

```bash
# Check etcd pod status through the API if the API is reachable.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pod -l component=etcd

# Check etcd logs through the API if available.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "etcd-${CP_NODE_NAME:?}"

# Check etcd health with etcdctl from the control plane node.
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  endpoint health

# Check etcd member list.
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  member list
```

The endpoint health command is worth drilling because it bypasses the API and asks etcd directly. In the etcd 3.7 source, `endpoint health` reads a key named `health` through the normal client path, which goes through consensus, and then reports the endpoint unhealthy if any alarm such as `NOSPACE` or `CORRUPT` is active. The command also counts a `permission denied` answer to that read as healthy, because such an answer still came back through consensus, and it reports unhealthy if the alarm list itself cannot be read. A healthy answer therefore says that this endpoint answered a read through consensus and returned an alarm list with no active alarm; it does not prove that your identity may read keys, and it says nothing about whether the data is the data you expect. In multi-member clusters, pair it with endpoint status and member list so you can distinguish a local endpoint issue from a quorum problem.

kubeadm's own liveness and readiness probes for local etcd use a different, unauthenticated route: `/livez` and `/readyz` on the metrics listener at `http://127.0.0.1:2381` (`::1` on an IPv6 control plane), reachable only from the control-plane node. That cheap check is useful when you suspect etcd but have not yet confirmed the certificate paths. The authenticated command remains the practical CKA-grade tool because it exercises TLS with an identity etcd's CA issued.

```bash
# On the control-plane node: the same endpoint the kubelet probes for local etcd.
# --fail-with-body keeps the response text and exits non-zero on an HTTP error.
curl -sS --fail-with-body --max-time 5 http://127.0.0.1:2381/readyz
```

A healthy response from one local endpoint is encouraging, but it is not the whole story in a distributed etcd topology. You still need to know whether the member list matches the intended cluster, whether peer URLs are reachable, and whether any alarms indicate backend quota or corruption risk. During practice, run health, status, and member list together so you build the habit of seeing both liveness and membership. During production response, record the exact endpoint set you queried so other responders do not confuse a local check with a full quorum assessment.

```bash
sudo etcdctl endpoint health \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key
```

Environment variables can make repeated etcd commands less noisy during a controlled practice session, but avoid hiding the TLS context from yourself while learning. In incident notes and runbooks, the fully expanded command is easier for another engineer to audit. If you use a shell variable wrapper interactively, write down exactly which endpoint and certificates it includes before taking recovery actions. Older guides also set `ETCDCTL_API=3`; leave it out. The v3 API has been the `etcdctl` default since etcd 3.4, and the etcd 3.7 `etcdctl` that kubeadm 1.37 deploys has no other API, so it does not read the variable and only logs it as an unrecognized environment variable. <!-- exam-version-literal: example 1.37 -->

```bash
export ETCDCTL_ENDPOINTS=https://127.0.0.1:2379
export ETCDCTL_CACERT=/etc/kubernetes/pki/etcd/ca.crt
export ETCDCTL_CERT=/etc/kubernetes/pki/etcd/healthcheck-client.crt
export ETCDCTL_KEY=/etc/kubernetes/pki/etcd/healthcheck-client.key

sudo --preserve-env=ETCDCTL_ENDPOINTS,ETCDCTL_CACERT,ETCDCTL_CERT,ETCDCTL_KEY etcdctl endpoint health
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Data directory corrupt | etcd will not start or panics on backend data | Stop writers and restore from a verified snapshot |
| Certificate expired | TLS errors from API server or etcdctl | Check etcd certificates and renew the verified expired chain |
| Disk full | Writes fail or backend quota alarms appear | Free disk, compact or defragment when appropriate, and clear alarms carefully |
| Member not reachable | Cluster unhealthy or no quorum | Check peer networking, member list, and node health before removing members |
| Clock skew | Raft instability and election churn | Fix time synchronization before blaming Kubernetes components |

Snapshots are the boundary between inconvenience and disaster. A consistent etcd snapshot gives you a point-in-time copy of cluster state, including Secrets, ConfigMaps, workload specs, RBAC, and topology metadata. The snapshot does not save container logs or node-local runtime state, so it is not a complete incident archive, but it is the artifact that lets you rebuild the Kubernetes state store when the data directory is no longer trustworthy.

Snapshot discipline includes verification, storage, and rehearsal. A backup file that no one has restored is only a hopeful artifact. You should know where snapshots are stored, how they are protected, which encryption and access controls apply, and which Kubernetes version and etcd version produced them. Because Secrets live in etcd, snapshot handling is also credential handling. Treat the file as sensitive data, and avoid moving it through casual channels just because the extension looks like an ordinary database dump.

### Inspect a supplied snapshot; assess a recovery plan

Do not create or restore a snapshot in this exercise. Use only a snapshot supplied by the disposable fixture owner with recorded provenance, expected contents and compatible tool version. kubeadm 1.37 deploys etcd 3.7.0 by default, and the tool split matters: etcd 3.6 removed `etcdctl snapshot status` and `etcdctl snapshot restore`, so with current etcd `etcdctl snapshot save` takes a snapshot from a live member while `etcdutl snapshot status` and `etcdutl snapshot restore` work on the file. Older guides that restore with `etcdctl` no longer match the tools. [The etcd 3.7 recovery guide](https://etcd.io/docs/v3.7/op-guide/recovery/) documents that split; it does not establish which etcd version or tool is installed on your node. <!-- exam-version-literal: example 1.37 -->

Use owner-supplied metadata evidence with recorded provenance and tool version; do not generate a snapshot or assume etcd tools are installed on the node. If no compatible metadata inspection evidence exists, mark that part of the plan unverified. Do not copy production state to fill the gap.

Metadata inspection is not a restore rehearsal. Distinguish a snapshot created with an integrity hash from a copied backend file; describe how integrity will be checked rather than assuming that a successful status command accepts the artifact.

Before opening the explanation, prepare an etcd recovery decision:

- **Evidence:** record actual endpoint/member diagnostics, the suspected loss or corruption, and the supplied snapshot's provenance and metadata. Mark unavailable observations as unknown.
- **Competing hypothesis:** consider disk pressure, TLS failure or peer connectivity before deciding that data replacement is necessary.
- **Rejecting observation:** specify what would reject the data-loss hypothesis and support repairing that dependency instead. A failed API request alone is insufficient.
- **Proposed validation:** define a marker object and expected restored contents, a post-snapshot change, and fresh API/controller operations that distinguish correct recovery from an endpoint merely answering.

<details>
<summary>Compare your etcd recovery decision</summary>

Restore creates a new logical etcd cluster. A safe execution plan must name the topology and compatible tools, coordinate writers, preserve the original data, refuse existing restore destinations, and define interruption and rollback behavior. For Kubernetes, revisions moving backward can leave controller caches inconsistent; the etcd guide's `etcdutl snapshot restore --bump-revision` and `--mark-compacted` options therefore belong in the plan, because marking the revisions compacted terminates existing watches so controllers re-list instead of trusting stale caches. Do not invent values without the fixture's revision history and contract.

A successful endpoint health response does not prove the intended Kubernetes contents were recovered. Require the expected marker state and subsequent API/controller behavior in a separate owned restore experiment. This module's scheduler fixture proves neither snapshot integrity nor certificate/etcd recovery.

Earlier owned disposable-fixture work for that contract, recorded on 2026-09-13 in issue [#2479](https://github.com/kube-dojo/kube-dojo.github.io/issues/2479) on a kind Kubernetes `v1.35.0` fixture with etcd 3.6.6 (`docs/pins/etcd.yaml`), validated **offline etcd snapshot restore only**. It was not repeated on a 1.37 fixture with etcd 3.7 for this renewal. The evidence covered: authenticated baseline with a marker key in etcd, snapshot hash retained across a post-snapshot live mutation, stop static etcd → offline restore into a clean data directory → return the manifest, and labelled interrupt → continue to verified restore. Accept recovery claims only when the snapshot-era marker value is readable again through the API after return — not because `endpoint health` succeeded or a restore command exited zero. <!-- exam-version-literal: example 1.37 -->

</details>

The diagrams below explain static Pod lifecycle mechanics, not an approved restore sequence. Changes in the watched directory affect running components; a separate recovery contract must protect those changes and their reversal.

```mermaid
sequenceDiagram
    participant DIR as /etc/kubernetes/manifests
    participant KUB as kubelet
    participant CRI as Container Runtime

    KUB->>DIR: Watches directory
    DIR-->>KUB: File changed/created
    KUB->>CRI: Create Pod from manifest
    DIR-->>KUB: File deleted
    KUB->>CRI: Terminate Pod
```

```text
┌──────────────────────────────────────────────────────────────┐
│                    STATIC POD LIFECYCLE                      │
│                                                              │
│   /etc/kubernetes/manifests/           kubelet               │
│   ┌───────────────────────┐           ┌──────────────────┐  │
│   │ kube-apiserver.yaml   │◄─ watch ──│                  │  │
│   │ kube-scheduler.yaml   │           │  Creates pods    │  │
│   │ controller-manager... │──────────▶│  from manifests  │  │
│   │ etcd.yaml             │           │                  │  │
│   └───────────────────────┘           └──────────────────┘  │
│                                              │               │
│   File changed/created ─────────────────────▶│               │
│   File deleted ─────────────────────────────▶│               │
│                                              ▼               │
│                                     Pod created/deleted      │
│                                                              │
│   Naming: <name>-<node-name>, such as kube-apiserver-master  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

**Pause and predict:** if you edit a mirrored static pod through `kubectl edit pod kube-apiserver-master -n kube-system`, what happens after the node restarts?

<details>
<summary>Reveal the prediction</summary>

The edit never controlled the running Pod: the static Pod documentation says mirror Pods are visible on the API server but cannot be controlled from there, and most spec fields of any Pod cannot be updated at all. After the restart the kubelet starts the Pod from the file on disk, so whatever the API object said is gone; the manifest, not the mirrored object, is the durable source of truth.

</details>

Keep that prediction in mind for the related puzzle below, where a change that looks correct produces no visible effect on the running component.

If a manifest sits in the watch directory and nothing changes, inspect the kubelet itself. The kubelet may be watching a different `staticPodPath`, rejecting the YAML before it reaches the runtime, reading a second copy of the same Pod from a backup file in the directory, lacking permission to read a mounted host path, or failing because the container runtime is unhealthy. This is why control plane recovery crosses Kubernetes, Linux service management, and container runtime inspection rather than staying inside `kubectl`.

Kubelet logs are especially useful because they connect the file world to the runtime world. They can tell you that the kubelet noticed a manifest update, rejected a pod spec, failed to mount a host path, or asked the runtime to start a container that then exited. That sequence matters. If kubelet never notices the file, check configuration and file naming. If kubelet notices the file but the runtime cannot start the container, read container logs and runtime status. If the container starts and the process exits, inspect component arguments and dependencies.

```bash
# Check kubelet is configured to watch the expected manifests directory.
sudo grep staticPodPath /var/lib/kubelet/config.yaml

# List every file the kubelet will load: all names not starting with a dot.
sudo ls -la /etc/kubernetes/manifests/

# Inspect the first lines of the API server manifest for obvious damage.
sudo head -20 /etc/kubernetes/manifests/kube-apiserver.yaml

# Common issues:
# - YAML syntax errors, especially tabs instead of spaces.
# - A backup such as kube-apiserver.yaml.bak left in the directory: the kubelet
#   loads it too (there is no extension filter), so an old spec can win.
# - Wrong file permissions, because kubelet must read the file.
# - Missing required pod fields or broken hostPath mounts.
```

Use the reusable API-server container-selection block above for local runtime logs, preserving its endpoint, client-version and ID checks. The journal route below provides kubelet evidence when API access is unavailable; it does not infer which container is newest.

```bash
# In the identified disposable node root shell, inspect a bounded journal window.
journalctl --no-pager -u kubelet --since "20 minutes ago" -n 100 | grep -i "kube-apiserver\\|error\\|failed"
```

## Patterns & Anti-Patterns

Good control plane troubleshooting feels conservative because the blast radius is high. The winning pattern is to narrow the failing layer before mutating it, prefer read-only evidence first, and use static pod mechanics intentionally instead of fighting them. A strong responder can explain not only which command they will run, but what result would make them stop and change hypotheses.

This discipline is useful beyond the CKA exam because real incidents involve coordination costs. Every restart, file move, certificate renewal, or snapshot restore affects the next responder's evidence. If your team uses an incident channel, post concise observations such as "API server container crash-looping on cp-1; latest crictl log shows missing `/etc/kubernetes/pki/apiserver-etcd-client.crt`; no manifest edit yet." That style gives others enough context to challenge or confirm your next action without slowing recovery.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Node-level first response | API calls hang, timeout, or return connection refused | `crictl` and `journalctl` bypass the API server and inspect the actual static pod lifecycle | In HA clusters, repeat on each control plane node before assuming one node represents the whole plane |
| Dependency-ordered triage | Multiple components report failures at once | Checking etcd, API, scheduler, and controller manager in dependency order avoids fixing downstream symptoms | Document the order in runbooks so several responders do not restart different layers at once |
| Evidence before restart | A component is crash-looping or unreachable | Logs, manifests, certificate dates, and runtime state may disappear or rotate after restarts | Capture timestamps and commands in the incident channel so recovery remains auditable |
| Small functional probes | API is responsive but behavior is suspicious | A tiny Deployment or Pending pod can prove whether reconciliation or scheduling is working | Clean up probes and avoid noisy tests during production pressure |

Anti-patterns usually come from treating the control plane like an ordinary application Deployment. Static pods do not behave like ReplicaSets, etcd is not stateless, and the API server is often a messenger for dependency failures. The safer alternative is to identify whether you are changing a process, a manifest, a certificate, or durable state, then pick the recovery action that matches that layer.

Another anti-pattern is skipping cleanup after a successful recovery. Temporary manifest moves, copied certificate files, test pods, and exported etcd environment variables can confuse later work if they remain undocumented. After the cluster is healthy, close the loop by restoring file names, removing test workloads, preserving the incident artifacts in the expected location, and writing the root cause in terms of the failed dependency rather than the first symptom. Recovery is not complete until the next engineer can understand what changed.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Deleting mirrored static pods repeatedly | Only the mirror object is deleted and recreated; the static Pod keeps running with the same broken spec, so nothing changes | Fix the manifest or dependency that the kubelet is using |
| Restarting API server for every storage error | Stateless restart does not repair lost quorum, disk exhaustion, or corrupt etcd data | Run authenticated `etcdctl endpoint health` and inspect etcd logs |
| Editing live pod objects for static pod fixes | Mirror Pods cannot control the static Pod, and the kubelet runs what the local file says | Edit `/etc/kubernetes/manifests/*.yaml` after copying the original to a backup directory outside the watched directory |
| Backing up a manifest beside the original | The kubelet loads `kube-scheduler.yaml.bak` too, and the old spec can take effect | Keep backups outside `/etc/kubernetes/manifests/`, for example in `/etc/kubernetes/backup/` |
| Hiding critical command context behind aliases | Runbooks become hard to audit and copy-paste behavior differs across shells | Use explicit `kubectl`, `etcdctl`, certificates, endpoints, and file paths |

## Decision Framework

Use this framework when the symptoms are broad and the pressure is high. The first useful decision is whether the API is trustworthy enough for cluster-level queries. If it is not, shift to the control plane node. If it is, use Kubernetes objects and events to separate scheduling, reconciliation, and storage symptoms before changing anything.

| Observation | First Diagnostic Path | Likely Layer | Avoid |
|-------------|----------------------|--------------|-------|
| `kubectl` connection refused or times out | SSH to control plane, run `crictl ps -a`, read kubelet logs | API server static pod, kubelet, runtime, certificates, or etcd dependency | Waiting on repeated `kubectl` commands |
| API works, all new pods stay unassigned (Pending, no `nodeName`) | Inspect FailedScheduling events and scheduler logs | Scheduler, node constraints, taints, resources, or leader election | Restarting controller manager first |
| API works, desired objects do not appear | Inspect controller manager logs and run a tiny reconciliation probe | Controller manager, credentials, or controller-specific failure | Assuming scheduler is responsible for object creation |
| API reports `etcd cluster is unavailable` | Run authenticated etcd health and member checks | etcd quorum, TLS, disk, member network, or backend state | Restarting API server before checking storage |
| Static pod manifests changed recently | Compare backups, kubelet logs, and component flags | Human manifest error or bad file path | Editing mirrored pods through the API |

```text
START
  |
  v
Can kubectl reach the API?
  |-- no --> SSH to control plane node
  |          |
  |          v
  |       crictl + journalctl + manifests
  |
  |-- yes --> Are new pods unassigned (no nodeName)?
             |-- yes --> events + scheduler logs
             |
             |-- no --> Are desired objects reconciling?
                        |-- no --> controller manager logs
                        |
                        |-- yes --> Check etcd warnings, latency, and certificates
```

The framework is intentionally boring because boring is recoverable. It helps you avoid action bias, where the need to do something becomes stronger than the evidence for doing the right thing. In an exam, this saves time; in production, it prevents a partial outage from becoming a data-loss event.

Use the framework as a loop, not a one-time checklist. After each action, retest the smallest observable behavior that should have changed. If you renew certificates, check certificate dates and component logs before declaring victory. If you restore the scheduler manifest, create or observe one pending pod until it binds. If you repair etcd health, verify API reads and writes before allowing broader deployment work to resume. This feedback loop keeps recovery tied to evidence instead of optimism.

## Did You Know?

- **Exam Version:** The CKA exam environment runs Kubernetes {{exam-version cka}}, so prefer the current health endpoints (`/livez`, `/readyz`) over deprecated signals such as `/healthz` and `kubectl get componentstatuses`.
- **Certificate Default Lifespans:** Client certificates generated by `kubeadm` expire after one year by default, while kubeadm-generated CA certificates default to ten years; `certificateValidityPeriod` and `caCertificateValidityPeriod` change both.
- **Port Allocations:** The `kube-apiserver` listens on TCP port 6443 by default, etcd uses TCP 2379 for client traffic and 2380 for peer traffic, `kube-scheduler` serves on 10259 and `kube-controller-manager` on 10257.
- **API Deprecations:** The `v1 ComponentStatus` API was deprecated in Kubernetes v1.19, so `kubectl get componentstatuses` should be treated as a legacy clue rather than a modern health strategy. <!-- exam-version-literal: historical 1.19 -->
- **etcd Tool Split:** kubeadm 1.37 deploys etcd 3.7.0 by default, and since etcd 3.6 snapshot status and restore live only in `etcdutl`; `etcdctl` keeps `snapshot save`. **Kubernetes 1.38 difference:** kubeadm 1.38 deploys etcd 3.7.3 by default, with the same tool split ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L779)). <!-- exam-version-literal: example 1.37 1.38 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Editing mirrored pods instead of manifests | The pod appears in the API, so it looks like a normal object | Edit `/etc/kubernetes/manifests/` files and let kubelet recreate the static pod |
| Using `kubectl` when the API is down | Habit makes the familiar tool feel like the only diagnostic surface | SSH to the control plane node and use `crictl`, `journalctl`, and local files |
| Restarting before diagnosing | Pressure rewards visible action, even when evidence is still available | Capture runtime state, logs, certificate dates, and manifest backups before mutation |
| Treating every Pending pod as a scheduler crash | Placement failures, scheduler outages and image pulls on an assigned node all surface as Pending pods | Check `spec.nodeName`, then read FailedScheduling events before changing scheduler manifests |
| Ignoring etcd until the end | API server errors can distract responders from the storage dependency | Check authenticated etcd health when API logs mention storage or writes fail broadly |
| Forgetting certificate dependencies | TLS failures look like generic connectivity or authorization failures | Run `kubeadm certs check-expiration` and inspect component-specific certificate paths |
| Assuming the API server stores state | The API server is prominent, so it feels like the database | Back up and restore etcd for cluster state; treat the API server as stateless gateway logic |
| Leaving `kube-apiserver.yaml.bak` in the manifest directory | A backup beside the file feels safe, and an extension looks like it would hide it | Store backups outside `/etc/kubernetes/manifests/`; the kubelet loads every file whose name does not start with a dot |
| Patching `spec.nodeName` on a pending Pod | It looks like what the scheduler writes | Pod updates cannot change `nodeName`; recreate a bare Pod with `nodeName` set, or fix the scheduler |

## Quiz

Evaluate each scenario by naming the failing layer, the next diagnostic command or file, and the reason that action is safer than a broad restart.

<details>
<summary>Question 1: Diagnose API server failure when <code>kubectl get nodes</code> returns connection refused. What do you check first from the control plane node?</summary>

Start by checking whether the API server static pod container exists through the local runtime: `sudo crictl ps -a | grep kube-apiserver`. This directly tests whether kubelet and the runtime are creating the component, while `kubectl` cannot help if the gateway itself is unavailable. If the container is crash-looping, read `sudo crictl logs <container-id>` and `sudo journalctl -u kubelet` before restarting anything, because those logs point to bad manifests, missing certificates, port conflicts, or etcd dependency errors.
</details>

<details>
<summary>Question 2: Plan certificate recovery after kubeadm reports expired API server certificates. What evidence and safeguards are required before mutation?</summary>

Record expiration output, the affected certificate and consumer, and the actual TLS error. Check whether kubeadm or an external process manages that certificate, and test competing path, trust or dependency explanations. A separate execution contract must preserve originals and handle interruption, then prove changed certificate identity, consumer reload and recovered function. This answer plans recovery; it does not demonstrate renewal or recovery from expiry.
</details>

<details>
<summary>Question 3: Evaluate etcd quorum when API server logs say <code>etcd cluster is unavailable</code>. Why is restarting the API server not the first fix?</summary>

The API server is reporting that its storage dependency is unhealthy, so a stateless restart may only remove useful logs while leaving the database failure intact. Use authenticated etcd diagnostics such as `sudo etcdctl endpoint health --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt --key=/etc/kubernetes/pki/etcd/healthcheck-client.key`. If health or member checks fail, investigate quorum, disk, TLS, peer networking, and recent data-directory changes before modifying the API server.
</details>

<details>
<summary>Question 4: Design recovery workflows for a scheduler outage where existing pods run but new pods stay Pending with no node assigned. What evidence separates scheduler failure from normal placement rejection?</summary>

First confirm the Pods really are unassigned (`spec.nodeName` empty, `PodScheduled` not true); a Pending Pod that already has a node is pulling images or starting, not waiting for the scheduler. Then read FailedScheduling events and scheduler logs before touching the static pod manifest. If events list taints, insufficient resources, or node selectors, the scheduler is working and rejecting nodes for policy reasons. If all new pods stay unassigned while scheduler logs show crash loops, API connection failures, or leader election errors, then inspect `/etc/kubernetes/manifests/kube-scheduler.yaml`, `scheduler.conf`, and the kubelet journal on the control plane node.
</details>

<details>
<summary>Question 5: A Deployment shows desired replicas, but deleted pods are not replaced while the API server responds normally. Which component do you diagnose, and why?</summary>

Diagnose the controller manager because the API is accepting and reporting desired state, but reconciliation is not turning that desired state into actual pods. The ReplicaSet controller that replaces deleted pods runs inside `kube-controller-manager`, not inside the scheduler. Check the controller manager static pod, its logs, kubeconfig, service account key path, and certificate mounts before testing with a small Deployment.
</details>

<details>
<summary>Question 6: Someone runs <code>kubectl delete pod -n kube-system kube-scheduler-master</code> to fix leader election errors. Why is this ineffective for static pods?</summary>

Deleting the mirrored pod object does not change the local file that kubelet watches under `/etc/kubernetes/manifests`, and it does not stop or restart the scheduler: the static Pod keeps running under the kubelet's local management, and the kubelet recreates only the mirror object in the API. The scheduler is still running with the same broken flags or kubeconfig path. The effective fix is to inspect leader election errors, validate the scheduler manifest and kubeconfig, and correct the source file or dependency that kubelet uses.
</details>

<details>
<summary>Question 7: You need to design recovery workflows after suspected etcd data corruption. What must happen before restoring a snapshot?</summary>

Establish that data replacement is warranted rather than a TLS, disk-pressure or connectivity repair. The plan must identify topology, compatible tools, snapshot provenance and integrity, preserved original data, unused destinations, writer coordination, revision/compaction handling and interruption recovery. Define the expected restored marker and subsequent API/controller checks; endpoint health alone does not prove correct Kubernetes state.
</details>

<details>
<summary>Question 8: You saved <code>kube-scheduler.yaml.bak</code> next to <code>kube-scheduler.yaml</code> in <code>/etc/kubernetes/manifests/</code>, fixed a flag in the original, and the scheduler still behaves as before. What is going on, and what do you do?</summary>

The kubelet loads every file in the static Pod directory whose name does not start with a dot; there is no filtering by extension. It is reading both files, which define a Pod with the same name, and the static Pod documentation warns that the outdated backup's spec can silently take effect. Move the backup out of the directory (for example to `/etc/kubernetes/backup/`), then confirm with `crictl` that a new scheduler container started and that its logs no longer show the old problem.
</details>

<details>
<summary>Question 9: A runbook says to restore etcd with <code>etcdctl snapshot restore</code>, and on a kubeadm 1.37 node <code>etcdctl</code> does not accept that subcommand. Is the node broken?</summary> <!-- exam-version-literal: example 1.37 -->

No. kubeadm 1.37 deploys etcd 3.7.0 by default, and etcd 3.6 removed `etcdctl snapshot status` and `etcdctl snapshot restore`. `etcdctl snapshot save` still takes a snapshot from a live member; `etcdutl snapshot status` and `etcdutl snapshot restore` work on the file. Update the runbook to the current tool, and keep the rest of the restore plan (provenance, preserved data, unused destination, revision bump and compaction, marker checks) unchanged. **Kubernetes 1.38 difference:** kubeadm 1.38 deploys etcd 3.7.3 by default ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L779)), and the answer is the same. <!-- exam-version-literal: example 1.37 1.38 -->
</details>

## Hands-On Exercise: Control Plane Troubleshooting

Tasks 1–3 cover inspection, health diagnostics and recovery planning for an identified kubeadm sandbox; they do not renew certificates or restore etcd. Run inspection only on the appropriate disposable fixture and record failures as missing evidence; follow its change policy for any etcd health action. Task 4 is a separate, optional, explicitly destructive local Docker/kind fixture: it does not run in the hosted Killercoda scenario and it does not touch a host scheduler manifest. Do not run the destructive portions of either path on a shared or production cluster.

### Setup

Tasks 1–3 need a disposable kubeadm cluster that you own, created with `kubernetesVersion: v1.37.x` (any 1.37 patch) in its kubeadm `ClusterConfiguration` (`kubeadm.k8s.io/v1beta4`; kubeadm 1.37 removed the older `v1beta3` config API), in kubeadm's default topology: stacked (local) etcd as a static Pod, an IPv4 control plane, and the default certificate directory. Task 3 also needs an `etcdctl` from etcd 3.7 on the control-plane node, which kubeadm does not install; on an external-etcd or IPv6 cluster, read the endpoint and certificate paths from your own manifests instead of using the ones below. You also need a kubectl client within one minor of it (1.36 to 1.38, per the [version-skew policy](https://kubernetes.io/releases/version-skew-policy/#kubectl)). Record three values when you provision it: the sandbox kubeconfig path and context (`API_KUBECONFIG` and `API_CONTEXT`, as in the API health block) and the control-plane node's SSH name (`CP_NODE`). Every `kubectl` command below names that kubeconfig and context. Tasks 1–3 only read, so they create nothing and leave nothing to clean up. If the manifest directory does not exist, stop and adapt the exercise to your distribution's control plane management model rather than inventing paths. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

<details>
<summary>View Setup Instructions</summary>

```bash
# On the diagnostic workstation: name the sandbox and confirm both versions.
: "${API_KUBECONFIG:?Set the sandbox kubeconfig path}" "${API_CONTEXT:?Set the sandbox context}" "${CP_NODE:?Set the control-plane node SSH name}"
kubectl --kubeconfig "$API_KUBECONFIG" --context "$API_CONTEXT" version -o json \
  | jq -r '"client \(.clientVersion.gitVersion)  server \(.serverVersion.gitVersion)"'
# Continue only with a v1.37.x server and a v1.36.x-v1.38.x client.

# Then open a root-capable shell on the control-plane node and confirm the kubeadm layout.
ssh "$CP_NODE"
sudo kubeadm version -o short
sudo ls /etc/kubernetes/manifests/
```
</details>

### Task 1: Diagnose API server and static pod files

Examine the physical files on disk that dictate the control plane's existence and configuration, then compare those files with the mirrored pods reported through the API. Check that the directory holds exactly one manifest per component and no backup copies.

<details>
<summary>View Solution</summary>

```bash
# On the control-plane node: list every file the kubelet will load.
sudo ls -la /etc/kubernetes/manifests/

# On the control-plane node: view the API server command line.
sudo grep -A 5 "command:" /etc/kubernetes/manifests/kube-apiserver.yaml

# On the workstation: compare with the mirror Pods the API reports.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pods | grep -E 'etcd|api|scheduler|controller'
```
</details>

### Task 2: Implement certificate inspection

From the identified disposable node's root shell, record the observed expiration dates and management status, then complete the certificate decision note above. Name a competing cause, an observation that would reject it, and the proposed recovery validation. Valid dates or successful inspection do not demonstrate renewal, consumer reload or expiry recovery.

<details>
<summary>View Solution</summary>

```bash
# On the control-plane node: use kubeadm to check all certificates.
sudo kubeadm certs check-expiration

# Manually check a specific certificate.
sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -text -noout | grep -A 2 Validity
```
</details>

### Task 3: Evaluate etcd health

On the identified fixture, record the actual authenticated health, membership and status results, or why they are unavailable. Complete the etcd decision note above using those observations. These diagnostics do not establish snapshot integrity, recovered contents or successful restore.

<details>
<summary>View Solution</summary>

```bash
# Use etcdctl to check health with explicit authentication.
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  endpoint health

# Check member list.
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  member list

# Check cluster status.
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  endpoint status --write-out=table
```
</details>

### Task 4: Design recovery workflows in an owned local kind fixture

The hosted Killercoda lab does not execute this local experiment. Use it only when Docker, kind, kubectl, and jq are installed, a Docker daemon is available, and the kubectl client is 1.36 to 1.38 ([version-skew policy](https://kubernetes.io/releases/version-skew-policy/#kubectl)). The fixture's node image is the Kubernetes 1.37 kind image from `docs/pins/kubernetes.yaml`, pinned by tag and digest: `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`. That digest is the one the [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) publish for this image, so use kind v0.33.0, and pull the image once beforehand with `docker pull kindest/node@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`; the script refuses to start without it and checks that the new cluster's server is 1.37. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The fixture pins the Docker provider and that image, creates a uniquely named cluster with a private kubeconfig and a private `kubectl` cache directory beside it (passed with `--cache-dir` on every `kubectl` call, so discovery and HTTP caches never land in `~/.kube/cache`), names that cluster's context (`kind-<cluster>`) on every `kubectl` call, and changes a scheduler manifest only inside that fixture's verified control-plane container. It never changes the user's kubeconfig or a host path, and its cleanup removes only the namespace, cluster, kubeconfig and cache directory it created. Before it creates anything, it records the ID of the Docker daemon that answered and prints it with the cluster name (the `CLUSTER=...` and `DOCKER_ID=...` lines), so its cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon; keep those lines. Run the complete Bash block as one script so its interruption trap remains active. Moving the manifest out of the watched directory and back is the static Pod restart method the kubeadm documentation describes. The Pod checks test scheduling: `PodScheduled` and `spec.nodeName` are the signals. The Pod need not become `Ready`: its `pause` image (`registry.k8s.io/pause:3.10.2`, the kubeadm 1.37 default) is configured not to pull, and if the node image does not hold that tag the container reports an image error while the Pod stays scheduled. <!-- exam-version-literal: example 1.37 -->

<details>
<summary>View Solution</summary>

```bash
set -Eeuo pipefail
RUN_ID="$(date -u +%Y%m%d%H%M%S)-$$"
CLUSTER="cka53-scheduler-${RUN_ID}"
KUBE_CONTEXT="kind-${CLUSTER}"
NODE_IMAGE="kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5"
NODE_IMAGE_DIGEST="${NODE_IMAGE#*@}"
NAMESPACE="cka53-${RUN_ID}"
KUBECONFIG_PATH="$PWD/.cka53-${RUN_ID}.kubeconfig"
KUBE_CACHE_DIR="$PWD/.cka53-${RUN_ID}.kube-cache"
CONTROL_PLANE=""
DOCKER_ID=""
MANIFEST=/etc/kubernetes/manifests/kube-scheduler.yaml
HOLD_DIR="/tmp/cka53-scheduler-${RUN_ID}"
HOLD="$HOLD_DIR/kube-scheduler.yaml"
BASE_POD="baseline-${RUN_ID}"
BLOCKED_POD="blocked-${RUN_ID}"
CLUSTER_ATTEMPTED=0
CONFIG_OWNED=0
NAMESPACE_ATTEMPTED=0
MANIFEST_MOVE_ATTEMPTED=0
die() { printf 'STOP: %s\n' "$*" >&2; exit 1; }
file_state() {
  local state
  if ! state="$(docker exec "$CONTROL_PLANE" sh -c '
    manifest=$1; hold=$2
    if [ -f "$manifest" ] && [ ! -e "$hold" ]; then printf present
    elif [ -f "$hold" ] && [ ! -e "$manifest" ]; then printf held
    elif [ -e "$manifest" ] || [ -e "$hold" ]; then printf ambiguous
    else printf missing
    fi
  ' sh "$MANIFEST" "$HOLD")"; then
    return 1
  fi
  case "$state" in present|held) printf '%s' "$state";; *) return 1;; esac
}
restore_manifest() {
  local state after
  if ! state="$(file_state)"; then return 1; fi
  case "$state" in
    present) return 0 ;;
    held)
      if ! docker exec "$CONTROL_PLANE" sh -c 'manifest=$1; hold=$2; test -f "$hold" && test ! -e "$manifest" && mv "$hold" "$manifest"' sh "$MANIFEST" "$HOLD"; then
        return 1
      fi
      if ! after="$(file_state)"; then return 1; fi
      [[ "$after" == present ]]
      ;;
    *) return 1 ;;
  esac
}
scheduler_json() {
  if ! SCHEDULER_JSON="$(docker exec "$CONTROL_PLANE" crictl ps --name kube-scheduler -o json 2>/dev/null)"; then
    return 1
  fi
  jq -e '(type == "object") and ((.containers | type) == "array")' <<<"$SCHEDULER_JSON" >/dev/null
}
scheduler_absent() {
  scheduler_json && jq -e '(.containers | length) == 0' <<<"$SCHEDULER_JSON" >/dev/null
}
scheduler_present() {
  scheduler_json && jq -e '(.containers | length) > 0' <<<"$SCHEDULER_JSON" >/dev/null
}
wait_scheduler() {
  local wanted=$1
  for _ in {1..60}; do
    if [[ "$wanted" == absent ]] && scheduler_absent; then return 0; fi
    if [[ "$wanted" == present ]] && scheduler_present; then return 0; fi
    sleep 1
  done
  return 1
}
api_ready() { kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s get --raw=/readyz >/dev/null; }
create_probe_pod() {
  local name=$1
  kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s create -f - >/dev/null <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: $name
  namespace: $NAMESPACE
spec:
  restartPolicy: Never
  containers:
  - name: probe
    image: registry.k8s.io/pause:3.10.2
    imagePullPolicy: Never
EOF
}
cleanup() {
  local rc=$? cleanup_rc=0 clusters daemon cluster_deleted=0 namespace_cleanup_ok=1
  trap - EXIT
  trap '' INT TERM
  set +e
  if [[ "$MANIFEST_MOVE_ATTEMPTED" -eq 1 ]] && ! restore_manifest; then
    printf 'Recovery unknown: use docker exec %s to inspect manifest=%s and hold=%s; retain cluster and private kubeconfig=%s until restored.\n' "$CONTROL_PLANE" "$MANIFEST" "$HOLD" "$KUBECONFIG_PATH" >&2
    exit 1
  fi
  if [[ "$NAMESPACE_ATTEMPTED" -eq 1 ]]; then
    if ! kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s delete namespace "$NAMESPACE" --wait=true --timeout=30s >/dev/null; then
      printf 'Cleanup failed for owned namespace %s; preserving the named cluster/config boundary.\n' "$NAMESPACE" >&2
      cleanup_rc=1
      namespace_cleanup_ok=0
    fi
  fi
  if [[ "$CLUSTER_ATTEMPTED" -eq 1 && "$namespace_cleanup_ok" -eq 1 ]]; then
    if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$DOCKER_ID" ]]; then
      printf 'Docker is not answering from the daemon the script used (%s); preserving owned cluster %s and %s. Point Docker back at it and finish the cleanup by hand.\n' "$DOCKER_ID" "$CLUSTER" "$KUBECONFIG_PATH" >&2
      cleanup_rc=1
    elif ! clusters="$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null)"; then
      printf 'Cannot determine whether owned cluster %s exists; preserving it and %s.\n' "$CLUSTER" "$KUBECONFIG_PATH" >&2
      cleanup_rc=1
    elif printf '%s\n' "$clusters" | grep -Fxq "$CLUSTER"; then
      if KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CLUSTER" --kubeconfig "$KUBECONFIG_PATH" >/dev/null; then
        if ! clusters="$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null)"; then
          printf 'Cannot confirm deletion of owned cluster %s; preserving %s.\n' "$CLUSTER" "$KUBECONFIG_PATH" >&2
          cleanup_rc=1
        elif printf '%s\n' "$clusters" | grep -Fxq "$CLUSTER"; then
          printf 'Owned cluster %s still exists after delete; preserving it and %s.\n' "$CLUSTER" "$KUBECONFIG_PATH" >&2
          cleanup_rc=1
        else
          cluster_deleted=1
        fi
      else
        printf 'Cleanup failed for owned kind cluster %s; preserving %s.\n' "$CLUSTER" "$KUBECONFIG_PATH" >&2
        cleanup_rc=1
      fi
    else
      cluster_deleted=1
    fi
  fi
  if [[ "$CONFIG_OWNED" -eq 1 && "$cluster_deleted" -eq 1 && -e "$KUBECONFIG_PATH" ]]; then
    rm -f -- "$KUBECONFIG_PATH" || cleanup_rc=1
  fi
  if [[ "$CONFIG_OWNED" -eq 1 && "$cluster_deleted" -eq 1 && -e "$KUBE_CACHE_DIR" ]]; then
    rm -rf -- "$KUBE_CACHE_DIR" || cleanup_rc=1
  fi
  if [[ "$cleanup_rc" -ne 0 ]]; then exit 1; fi
  exit "$rc"
}
trap 'exit 130' INT TERM
trap cleanup EXIT
for tool in kind docker kubectl jq; do command -v "$tool" >/dev/null || die "missing required command: $tool"; done
kubectl version --client=true -o json | jq -e '(.clientVersion.major == "1") and ((.clientVersion.minor | sub("[^0-9].*";"") | tonumber) >= 36) and ((.clientVersion.minor | sub("[^0-9].*";"") | tonumber) <= 38)' >/dev/null || die 'kubectl client 1.36-1.38 required for the v1.37 fixture'
docker info >/dev/null || die 'Docker daemon is unavailable'
DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n "$DOCKER_ID" ]] || die 'Docker reported no daemon ID; this lab needs it so cleanup can refuse another daemon.'
printf 'CLUSTER=%s\nDOCKER_ID=%s\n' "$CLUSTER" "$DOCKER_ID"
docker image inspect "kindest/node@${NODE_IMAGE_DIGEST}" >/dev/null || die "pinned node image kindest/node@${NODE_IMAGE_DIGEST} is not available locally"
[[ ! -e "$KUBECONFIG_PATH" ]] || die "refusing existing kubeconfig path: $KUBECONFIG_PATH"
[[ ! -e "$KUBE_CACHE_DIR" ]] || die "refusing existing kubectl cache path: $KUBE_CACHE_DIR"
if ! existing_clusters="$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null)"; then die 'cannot inspect existing kind clusters'; fi
if printf '%s\n' "$existing_clusters" | grep -Fxq "$CLUSTER"; then die "refusing existing cluster: $CLUSTER"; fi
CONFIG_OWNED=1
CLUSTER_ATTEMPTED=1
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CLUSTER" --image "$NODE_IMAGE" --kubeconfig "$KUBECONFIG_PATH" --wait 120s >/dev/null
nodes="$(docker ps --filter "label=io.x-k8s.kind.cluster=$CLUSTER" --format '{{.Names}}')"
[[ "$(printf '%s\n' "$nodes" | sed '/^$/d' | wc -l | tr -d '[:space:]')" == 1 ]] || die 'expected exactly one running owned control-plane container'
CONTROL_PLANE="$(printf '%s\n' "$nodes" | sed -n '1p')"
[[ "$(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}' "$CONTROL_PLANE")" == "$CLUSTER" ]] || die 'control-plane cluster label mismatch'
[[ "$(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$CONTROL_PLANE")" == control-plane ]] || die 'control-plane role label mismatch'
kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" config current-context | grep -Fxq "$KUBE_CONTEXT" || die 'private kubeconfig context mismatch'
kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s version -o json | jq -e '.serverVersion.major == "1" and .serverVersion.minor == "37"' >/dev/null || die 'fixture server is not Kubernetes 1.37'
docker exec "$CONTROL_PLANE" sh -c 'command -v crictl >/dev/null && test -f /etc/kubernetes/manifests/kube-scheduler.yaml' || die 'fixture lacks crictl or scheduler manifest'
docker exec "$CONTROL_PLANE" sh -c 'mkdir -p "$1" && test ! -e "$2"' sh "$HOLD_DIR" "$HOLD" || die 'owned hold path is not clean'
[[ "$(file_state)" == present ]] || die 'scheduler manifest state is not unambiguous'
scheduler_present || die 'scheduler presence is unknown before the experiment'
NAMESPACE_ATTEMPTED=1; kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s create namespace "$NAMESPACE" >/dev/null
create_probe_pod "$BASE_POD"
api_ready || die 'API readiness failed before scheduler test'
kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s wait -n "$NAMESPACE" --for=condition=PodScheduled "pod/$BASE_POD" --timeout=30s >/dev/null
MANIFEST_MOVE_ATTEMPTED=1; docker exec "$CONTROL_PLANE" sh -c 'manifest=$1; hold=$2; test -f "$manifest" && test ! -e "$hold" && mv "$manifest" "$hold"' sh "$MANIFEST" "$HOLD"
wait_scheduler absent || die 'scheduler absence was not proven by valid empty crictl JSON'
create_probe_pod "$BLOCKED_POD"
api_pending=0
for _ in {1..30}; do
  phase="$(kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s get pod "$BLOCKED_POD" -n "$NAMESPACE" -o jsonpath='{.status.phase}')" || die 'could not read blocked Pod'
  node="$(kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s get pod "$BLOCKED_POD" -n "$NAMESPACE" -o jsonpath='{.spec.nodeName}')" || die 'could not read Pod assignment'
  if api_ready && [[ "$phase" == Pending && -z "$node" ]]; then api_pending=1; break; fi
  sleep 1
done
[[ "$api_pending" -eq 1 ]] || die 'blocked Pod did not demonstrate an API-ready unassigned Pending state'
kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s describe pod "$BLOCKED_POD" -n "$NAMESPACE"
restore_manifest || die 'scheduler manifest restoration failed'
wait_scheduler present || die 'scheduler recovery was not proven by valid crictl JSON'
kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s wait -n "$NAMESPACE" --for=condition=PodScheduled "pod/$BLOCKED_POD" --timeout=60s >/dev/null
node="$(kubectl --kubeconfig "$KUBECONFIG_PATH" --cache-dir "$KUBE_CACHE_DIR" --context "$KUBE_CONTEXT" --request-timeout=10s get pod "$BLOCKED_POD" -n "$NAMESPACE" -o jsonpath='{.spec.nodeName}')" || die 'could not verify recovered Pod assignment'
[[ -n "$node" ]] || die 'scheduler recovered without a node assignment'
printf 'Scheduler failure/recovery observation complete in owned cluster %s; cleanup follows on exit.\n' "$CLUSTER"
```
</details>

### Cleanup

The script owns its namespace, kind cluster, private kubeconfig, private `kubectl` cache directory, and in-container hold path. Its exit and interrupt traps restore the scheduler manifest before deleting those resources. If restoration or ownership cannot be confirmed, it preserves the named resources and prints a recovery boundary; it never deletes a host scheduler path or the user's kubeconfig. It also keeps the cluster and its kubeconfig unless Docker still answers from the daemon the script recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. When it keeps the cluster, fix what its message names (for example, start Docker again, restore the manifest, or switch your Docker context or `DOCKER_HOST` back to the daemon the script used), then finish by hand from the directory you ran the script in, using the run ID in the printed names (`cka53-scheduler-<run id>`, `cka53-<run id>`). First check that `docker info --format '{{.ID}}'` prints the `DOCKER_ID` the script printed at its start; if it does not, point Docker back at that daemon before you go on. Then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`; if that command fails, it lists nothing and proves nothing: keep everything and run it again once Docker answers. If it lists `cka53-scheduler-<run id>`, delete that cluster, and the namespace with it, through the private kubeconfig: `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name cka53-scheduler-<run id> --kubeconfig .cka53-<run id>.kubeconfig`. If kind reports `failed to update kubeconfig`, it could not read or lock that file, for example after a creation whose kubeconfig export failed part-way: remove the file and its lock with `rm -f .cka53-<run id>.kubeconfig .cka53-<run id>.kubeconfig.lock` and run the delete again, because kind reads a missing kubeconfig as empty. Once `kind get clusters` succeeds and no longer lists the name, remove the kubeconfig and the cache directory beside it with `rm -rf .cka53-<run id>.kubeconfig .cka53-<run id>.kube-cache`. `crictl` errors, malformed JSON, missing `containers`, or a non-array `containers` field are unknown states, not proof of scheduler absence.

<details>
<summary>View Solution</summary>

The final success line is evidence only after the block has shown API readiness, a valid empty running-scheduler array, an unassigned `Pending` Pod, a restored manifest, a valid non-empty running-scheduler array, and a recovered `PodScheduled` condition. The block does not claim that the Pod became `Ready` or that an application image was pulled.

</details>

### Practice Drills: Rapid Incident Response

Use these drills to build command fluency after you finish the main exercise. They are intentionally short because incident response depends on reliable muscle memory, but each drill should still be tied to a hypothesis rather than run blindly.

<details>
<summary>Drill 1: Control Plane Pod Status, 30 sec</summary>

```bash
# Task: Show all control plane pods status.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system get pods | grep -E 'etcd|api|scheduler|controller'
```
</details>

<details>
<summary>Drill 2: Check Component Logs, 1 min</summary>

```bash
# Task: View last 50 lines of API server logs.
kubectl --kubeconfig "${API_KUBECONFIG:?}" --context "${API_CONTEXT:?}" -n kube-system logs "kube-apiserver-${CP_NODE_NAME:?}" --tail=50
```
</details>

<details>
<summary>Drill 3: Static Pod Manifest Check, 30 sec</summary>

```bash
# Task: View scheduler configuration.
sudo cat /etc/kubernetes/manifests/kube-scheduler.yaml
```
</details>

<details>
<summary>Drill 4: Deep etcd Health Verification, 1 min</summary>

```bash
# Task: Check etcd endpoint health.
sudo etcdctl endpoint health \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key
```
</details>

<details>
<summary>Drill 5: Preventative Certificate Maintenance, 30 sec</summary>

```bash
# Task: Check all certificate expiration dates.
sudo kubeadm certs check-expiration
```
</details>

<details>
<summary>Drill 6: The Kubelet Engine Logs, 1 min</summary>

```bash
# Task: Check kubelet logs for control plane errors.
sudo journalctl -u kubelet --since "10 minutes ago" | grep -i "error\\|failed"
```
</details>

<details>
<summary>Drill 7: Container Runtime Forensics, 30 sec</summary>

Use the reusable API-server container-selection block above. Explain why empty results, malformed JSON or an ID outside the validated component listing must stop the log request. This drill does not broaden that block to every control-plane component.
</details>

<details>
<summary>Drill 8: API Server Network Test, 30 sec</summary>

Use the explicit-kubeconfig/context API baseline above. Record liveness and readiness separately, and distinguish an HTTP health response from inability to reach or authenticate to the API. Do not replace certificate verification with an insecure loopback request.
</details>

### Card A — A hanging kubectl get pods while the API server container restarts means the scheduler is the failing layer.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** a hanging request plus a restarting API server container points at the API server static pod and its dependencies, such as flags, certificates, or etcd reachability. The scheduler only becomes a suspect once the API answers and new pods stay `Pending`. **Next action:** from the control plane node's root shell, list the kube-apiserver containers with `crictl`, read the selected attempt's logs, and check the kubelet journal before changing anything.

</details>

### Card B — kubectl edit on a static-pod mirror survives a node restart because the API object is the source of truth.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** the mirror pod is the kubelet's report of a node-local manifest, not the configuration itself. After a restart the kubelet recreates the pod from the file under `/etc/kubernetes/manifests`, so an API-side edit does not persist. **Next action:** treat the node-local manifest as the durable source, and do not edit it until a separate recovery contract covers protection and reversal. Confirm any later recreation with `crictl` and the updated mirror through the API.

</details>

### Card C — A healthy etcd endpoint after restore is enough to accept recovery.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** endpoint health shows that the queried endpoint answered. It does not show that the intended Kubernetes contents came back, that membership matches the intended topology, or that controllers behave correctly after the revision change. **Next action:** confirm the snapshot-era marker is readable again through the API, run member list and endpoint status across the full endpoint set, and verify that a fresh controller operation reconciles.

</details>

### Card D — The scheduler exercise proves certificate renewal and etcd restore.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** Task 4 moves only the scheduler manifest inside an owned kind fixture. It checks API readiness, runtime presence, and `PodScheduled`, and never touches certificates or etcd data. **Next action:** treat certificate and etcd recovery as separate owned experiments. One must prove a changed certificate identity plus consumer reload; the other must prove a restored marker is readable through the API.

</details>

**Success Criteria**: Confirm the static-pod manifest, the mirrored API server, the certificate evidence you actually inspected, and why a healthy etcd endpoint is not a restored cluster.

- [ ] Diagnose API server and static pod state by listing manifests and comparing mirrored control plane pods.
- [ ] Record actual certificate inspection results or missing evidence, and justify a recovery plan without claiming renewal or expiry recovery.
- [ ] Interpret observed etcd diagnostics and supplied snapshot metadata; document competing causes, rejecting observations and proposed restored-state verification.
- [ ] Complete the owned scheduler fixture's scheduling-restoration checks without extending that evidence to certificate, etcd or controller recovery.

## Learner check

A proposed etcd restore makes its endpoint healthy, but the expected marker object is absent and no fresh controller operation has been checked. Can you accept recovery? Explain which evidence is missing, why endpoint health is insufficient, and why the separate scheduler exercise cannot fill that gap. For a certificate proposal, name the equivalent distinction between inspecting validity dates and proving consumer reload plus recovered function.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked against Kubernetes 1.37 sources on 2026-11-29: the current kubernetes.io pages (which document 1.37), the v1.37.0 source tag, and the 1.36 and 1.37 changelogs. The marked 1.38 differences were checked on 2026-12-22 against the v1.38.0 source tag and the 1.38 changelog. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/) — the local Docker/kind fixture's provider, image, unique name, wait, and kubeconfig options.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest pinned in Task 4 (also recorded in the repository's `docs/pins/kubernetes.yaml`).
- [Kubernetes version skew policy, kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor of the API server, so 1.36 to 1.38 for a 1.37 cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/) — `staticPodPath`; the kubelet processes all files not starting with a dot, with no extension filter, and a backup beside the original can take effect; mirror Pods are visible but cannot be controlled from the API.
- [kubelet file source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go) — `extractFromDir` globs `[^.]*` in the static Pod directory. <!-- exam-version-literal: example 1.37 -->
- [kubeadm control-plane manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), [kubeadm local etcd manifest, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go) and [kubeadm static Pod utilities, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/util/staticpod/utils.go) — probe paths and ports for each component, and etcd probes on the plain-HTTP metrics listener. <!-- exam-version-literal: example 1.37 -->
- [kubeadm constants, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go) — default etcd `3.7.0-0`, pause `3.10.2`, ports 6443, 10257, 10259, 2379, 2380, 2381, and the one-year and ten-year certificate periods. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — "Updated the default etcd version to `v3.7.0`" (#140333); kubeadm removed the `v1beta3` config API. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L779) — "Updated the default etcd version to `v3.7.3`" (#143641). The snapshot commands in [`etcdctl`](https://github.com/etcd-io/etcd/blob/v3.7.3/etcdctl/ctlv3/command/snapshot_command.go) and [`etcdutl`](https://github.com/etcd-io/etcd/blob/v3.7.3/etcdutl/etcdutl/snapshot_command.go) are the same in v3.7.0 and v3.7.3. <!-- exam-version-literal: historical 1.38 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `ComponentStatusz` and `ComponentFlagz` graduated to beta (#137384, #137386); kube-apiserver liveness fails when the loopback client certificate expires (#136477). <!-- exam-version-literal: example 1.36 -->
- [API server loopback serving options, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/options/serving_with_loopback.go) — the in-memory self-signed loopback certificate and its roughly three-year validity. <!-- exam-version-literal: example 1.37 -->
- [z-pages flagz text serializer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/flagz/textserializer.go) — the plain-text `/flagz` format picks its separator at random from `:`, `: `, `=` and a space. <!-- exam-version-literal: example 1.37 -->
- [API server serving options, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/options/serving.go) — the serving pair is loaded as dynamic content from its files, so the API server reloads it from disk. <!-- exam-version-literal: example 1.37 -->
- [kubeadm certificate list, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/certs/certlist.go) — the `etcd-healthcheck-client` and `apiserver-etcd-client` certificates. <!-- exam-version-literal: example 1.37 -->
- [Pod lifecycle, Pod phase](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) — Pending includes time before scheduling and time spent downloading images.
- [Pod validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — `updatablePodSpecFields`, which does not include `nodeName`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes API health endpoints](https://kubernetes.io/docs/reference/using-api/health-checks/) — `/livez`, `/readyz`, `verbose`, individual checks, and `/healthz` deprecated since v1.16. <!-- exam-version-literal: historical 1.16 -->
- [Kubernetes z-pages](https://kubernetes.io/docs/reference/instrumentation/zpages/) — `/statusz` and `/flagz`, beta and for human inspection only.
- [Certificate Management with kubeadm](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/) — default lifetimes, `certificateValidityPeriod`, renewal during upgrade, `check-expiration`, restarting static Pods after manual renewal.
- [Leases](https://kubernetes.io/docs/concepts/architecture/leases/) — leader election Leases for `kube-scheduler` and `kube-controller-manager`.
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the Endpoints API is deprecated since v1.33 and kube-proxy watches EndpointSlices. <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes ports and protocols](https://kubernetes.io/docs/reference/networking/ports-and-protocols/) — control-plane ports.
- [ComponentStatus v1 API reference](https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/component-status-v1/) and [Kubernetes API deprecation policy](https://kubernetes.io/docs/reference/using-api/deprecation-policy/) — the deprecated ComponentStatus signal.
- [Cloud controller manager architecture](https://kubernetes.io/docs/concepts/architecture/cloud-controller/) — the cloud controller in the dependency map.
- [kubeadm implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) — the kubeadm static Pod layout.
- [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) and the [cri-tools README](https://github.com/kubernetes-sigs/cri-tools#compatibility-matrix-cri-tools--kubernetes) — `crictl ps` and `crictl logs`, and the recommendation to use the same cri-tools and Kubernetes minor.
- [kube-scheduler command reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler) — scheduler flags such as `--kubeconfig` and `--leader-elect`.
- [Operating etcd clusters for Kubernetes](https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/) — authenticated `etcdctl` access from the control plane.
- [etcdctl endpoint health, etcd v3.7.0](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/ctlv3/command/ep_command.go) — reads the key `health`, then marks the endpoint unhealthy on active `NOSPACE` or `CORRUPT` alarms.
- [etcd v3.4 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md) — "Make `ETCDCTL_API=3 etcdctl` default". In etcd v3.7.0, [`etcdctl/ctlv3/command/global.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/ctlv3/command/global.go) reads `ETCDCTL_` variables only for existing flags, and [`pkg/flags/flag.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/pkg/flags/flag.go) logs any other one as "unrecognized environment variable".
- [etcd v3.6 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.6.md) — removed `etcdctl snapshot status` and `etcdctl snapshot restore`.
- [etcd 3.7 disaster recovery](https://etcd.io/docs/v3.7/op-guide/recovery/) — `etcdctl snapshot save`, `etcdutl snapshot status` and `restore`, `--bump-revision` and `--mark-compacted`.
- [Debug clusters](https://kubernetes.io/docs/tasks/debug/debug-cluster/) — the general cluster troubleshooting entry point.

## Next Module

Now that you can resurrect a damaged control plane, continue to [Module 5.4: Worker Node Failures](../module-5.4-worker-nodes/) to diagnose node evictions, container runtime crashes, and kubelet communication failures from the other side of the cluster architecture.
