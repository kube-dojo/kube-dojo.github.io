---
title: "Module 2.3: DaemonSets & StatefulSets"
slug: k8s/cka/part2-workloads-scheduling/module-2.3-daemonsets-statefulsets
revision_pending: false
sidebar:
  order: 4
---
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::


> **Complexity**: `[MEDIUM]` - Specialized workload patterns
>
> **Time to Complete**: 40-50 minutes for the reading; allow about 60 minutes more for the hands-on exercise. Both are unmeasured planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 2.1 (Pods), Module 2.2 (Deployments)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-03; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Deploy** DaemonSets for node-level services and StatefulSets for stateful applications, and prove from object status that each controller did what it promises.
- **Compare** DaemonSet, Deployment, and StatefulSet behavior when identity, storage, update order, or node coverage affects application correctness.
- **Configure** DaemonSet tolerations, selectors, and update strategies, and StatefulSet headless Services, partitions, and claim retention, so workloads land on the intended nodes and expose stable DNS names.
- **Diagnose** StatefulSet failures involving PVC retention, ordered rollout stalls, headless Service DNS records, partitioned updates, and refused changes to immutable fields.
- **Design** workload-controller choices that match production requirements for logging agents, monitoring agents, databases, distributed systems, and stateless services.

## Why This Module Matters

Hypothetical scenario: your cluster autoscaler adds three worker nodes during a traffic spike, but the new nodes do not receive the log collector that forwards container logs to your incident-response system. The web application is healthy, the Deployment has enough replicas, and the node capacity looks fine, yet the exact nodes handling the busiest traffic are invisible to observability. A Deployment can spread replicas, but it cannot express the operational rule "one copy must run on every eligible node, including future nodes." That rule belongs to a DaemonSet, and the difference becomes visible at the worst possible moment.

Hypothetical scenario: a team tries to run a database cluster as a normal Deployment because the YAML feels familiar and the pods start successfully during a quiet test. Later, one replica moves to another node, receives a new pod name, and loses the stable DNS identity that the replication configuration expected. Kubernetes did what a Deployment promises: it kept the desired number of interchangeable pods running. The application needed a stronger promise: stable ordinal identity, predictable network names, and storage that stays paired with each replica.

This module teaches the two workload controllers you reach for when Deployments are too generic. DaemonSets solve node-local coverage problems such as logging, monitoring, networking, storage, and security agents. StatefulSets solve identity and storage problems for systems that treat individual replicas as named members rather than anonymous copies. The skill is not memorizing that "databases use StatefulSets" or "agents use DaemonSets"; the skill is recognizing the guarantee your workload needs and choosing the controller whose reconciliation loop naturally maintains that guarantee.

A hospital analogy separates interchangeable service capacity from specialized placement. Deployments are like general practitioners: you can have more or fewer, and most patients do not care which one answers. DaemonSets are like security guards posted at entrances: every eligible entrance needs coverage, and a new entrance needs a guard automatically. StatefulSets are like surgeons with named rooms and dedicated tools: the identity matters, the equipment matters, and replacement must preserve the relationship between the person, room, and instruments.

## DaemonSets: Node-Level Coverage as a Contract

A DaemonSet ensures that all, or a selected subset, of nodes run a copy of a pod. When a matching node joins the cluster, the DaemonSet controller creates a pod for that node. When a node is removed, the garbage collector removes the pods bound to it. The controller is therefore not asking, "How many replicas should exist?" in the way a Deployment does. It is asking, "Which nodes are eligible, and does each eligible node have its local copy?"

That distinction is why DaemonSets fit infrastructure components more naturally than ordinary applications. Log collectors need access to node-local log paths, network plugins need a presence on each node participating in the pod network, and security scanners often need visibility from the node boundary. A Deployment with anti-affinity can try to spread pods, but it cannot automatically track the node set as the cluster grows and shrinks. A DaemonSet turns node coverage into the desired state, so autoscaling events and node replacement events are part of normal reconciliation rather than special operational procedures.

```mermaid
flowchart TD
    subgraph Cluster Architecture
        subgraph Node 1
            DS1[DS Pod<br/>fluentd]
            App1[App Pods]
        end
        subgraph Node 2
            DS2[DS Pod<br/>fluentd]
            App2[App Pods]
        end
        subgraph Node 3
            DS3[DS Pod<br/>fluentd]
            App3[App Pods]
        end
        Node4[Node 4 Joins] -.-> |Auto-creates pod| DS4[DS Pod<br/>fluentd]
    end
    style DS1 fill:#f9f,color:#111,stroke:#333,stroke-width:2px
    style DS2 fill:#f9f,color:#111,stroke:#333,stroke-width:2px
    style DS3 fill:#f9f,color:#111,stroke:#333,stroke-width:2px
    style DS4 fill:#f9f,color:#111,stroke:#333,stroke-width:2px,stroke-dasharray: 5 5
```

The diagram shows the important mental model: the fourth pod is not a scaling decision made by a human after the new node appears. It is the natural result of the DaemonSet controller noticing that the new node matches the DaemonSet's placement rules. If a node does not match those rules because of its name, labels, node affinity, or taints that the pod does not tolerate, the absence of a pod is also expected behavior. Troubleshooting DaemonSets therefore starts by asking whether the node is eligible, not by asking whether the replica count is wrong.

| Use Case | Example |
|----------|---------|
| Log collection | Fluent Bit, Fluentd, Filebeat |
| Node monitoring | Prometheus node exporter, vendor monitoring agents |
| Network plugins | The CNI plugin's node agent, kube-proxy |
| Storage daemons | CSI node plugins, Ceph daemons |
| Security agents | Falco, runtime security agents |

Those use cases share one property: each pod does useful work because of where it runs, not just because it exists somewhere in the cluster. A node exporter without a pod on a node cannot export that node's metrics. A log collector on one node cannot read arbitrary host paths from another node. A storage daemon that expects local disks must land on the machines with those disks. This placement-coupled value is the clearest signal that a DaemonSet may be the correct controller.

Creating a DaemonSet looks much like creating a Deployment because both controllers manage pods from a pod template. The defining differences are `kind: DaemonSet` and the absence of a `replicas` field. Replica count belongs to controllers that count interchangeable copies. A DaemonSet calculates its desired pod count from the set of eligible nodes, so setting an independent replica number would conflict with the controller's purpose.

```yaml
# fluentd-daemonset.yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: fluentd
  labels:
    app: fluentd
spec:
  selector:
    matchLabels:
      app: fluentd
  template:
    metadata:
      labels:
        app: fluentd
    spec:
      containers:
      - name: fluentd
        image: fluent/fluentd:v1.20.1-debian-1.3
        resources:
          limits:
            memory: 200Mi
          requests:
            cpu: 100m
            memory: 200Mi
        volumeMounts:
        - name: varlog
          mountPath: /var/log
      volumes:
      - name: varlog
        hostPath:
          path: /var/log
```

The `hostPath` volume in this example is not decorative; it explains why a DaemonSet is useful for this workload. The pod needs the `/var/log` directory from the node where it is running, and each node has its own local view of that path. A Deployment could accidentally concentrate replicas on a smaller set of nodes and leave other nodes uncollected. The DaemonSet makes the local-node relationship explicit. The image tag `fluent/fluentd:v1.20.1-debian-1.3` was the current Fluentd Debian release on Docker Hub when this lesson was checked; it is a Fluentd version, not a Kubernetes version.

This preview creates no DaemonSet. The queries below require an existing one.

```bash
kubectl create --dry-run=client -f fluentd-daemonset.yaml -o name
```

```bash
# List DaemonSets
kubectl get daemonsets
kubectl get ds
```

```bash
# Describe DaemonSet
kubectl describe ds fluentd
```

```bash
# Check pods created by DaemonSet
kubectl get pods -l app=fluentd -o wide
```

```bash
# Delete DaemonSet
# kubectl delete ds YOUR_DAEMONSET
```

The `-o wide` view matters more for DaemonSets than it does for many stateless Deployments because the node column tells you whether coverage matches expectation. If the DaemonSet's DESIRED count is lower than the cluster node count, that is not automatically a bug. It means some nodes are not eligible: a `nodeSelector` or node affinity excludes them, or they carry a taint the pod does not tolerate. A good DaemonSet diagnosis reads the controller status together with node labels, taints, and pod scheduling events.

**Pause and predict:** A five-node cluster runs this fluentd DaemonSet, and a sixth node joins with labels and taints compatible with its pod template. How many fluentd pods should you expect, and would you edit a replica field? Compare that outcome with a Deployment configured for five replicas when the same node joins.

<details>
<summary>Check your prediction</summary>

The DaemonSet adds a fluentd pod on the eligible sixth node, taking its pod count from five to six without a replica-field edit. The Deployment remains at five replicas because adding a node does not change its desired replica count; the new node only offers another possible placement for those replicas.

| Aspect | DaemonSet | Deployment |
|--------|-----------|------------|
| Pod count | One per eligible node (automatic) | Specified replicas |
| Scheduling | The controller picks the nodes; the default scheduler binds each Pod to its node (unless the template sets `nodeName`) | The scheduler picks any feasible node |
| Node addition | Auto-creates pod | No automatic action |
| Use case | Node-level services | Application workloads |

</details>

The next section is a closer look at scheduling constraints and which controller should own the workload, so name the observation you would check on a live node before you read further. If the workload provides service capacity to users and any healthy pod can handle any request, a Deployment is usually simpler and more flexible. If the workload provides node-level functionality and missing a single eligible node is a correctness problem, a DaemonSet is the safer expression. If the workload requires stable identity or per-replica storage, a controller aimed only at request capacity or only at a node-local agent is not a complete fit, and you move toward StatefulSet reasoning.

There is one more subtle difference that matters during maintenance windows. A Deployment can move capacity away from an unhealthy node if the scheduler finds a better place for a replacement pod, which is exactly what you want for stateless services. A DaemonSet does not try to move node responsibility elsewhere because the local work cannot be delegated cleanly. If the node is unhealthy, the node-local agent may also be unhealthy, and that absence is a signal about that node rather than a capacity problem elsewhere in the cluster.

When you review a DaemonSet manifest, read it from the bottom up as well as from the top down. The volumes and mounts usually reveal why the pod must run locally, the resource requests reveal the per-node tax it imposes, and the tolerations reveal which node boundaries it crosses. Then return to the selector and labels to confirm the controller can own the pods it creates. This habit catches many mistakes before you even run `kubectl apply`, especially mismatched labels and overly broad tolerations.

## DaemonSet Scheduling, Taints, and Updates

DaemonSets do not mean "ignore scheduling rules." They mean "create one pod for each node that the pod template can legally run on." That distinction prevents a common misconception: teams expect a DaemonSet to appear everywhere, then discover that control plane nodes, GPU nodes, or isolated storage nodes do not receive pods. The DaemonSet expresses desired coverage, while the node's name, labels and taints decide eligibility.

### How the DaemonSet Controller Places Pods

The DaemonSet controller decides eligibility itself, node by node. A node is eligible when the pod template's `nodeName` (if set) names it, its labels satisfy the template's `nodeSelector` and required node affinity, and it has no `NoSchedule` or `NoExecute` taint that the pod does not tolerate. `desiredNumberScheduled` in the DaemonSet status is the count of eligible nodes. For each eligible node without a pod, the controller creates one whose required node affinity is a single term, `matchFields` on `metadata.name`, that names exactly that node; on the created pod it replaces the template's required node affinity terms, which the controller has already evaluated. The default scheduler then binds the Pod to that node. The exception is a template that sets `nodeName` itself: the pod is created already bound to that node, the scheduler never sees it, and the kubelet on that node decides whether it can run it.

Two consequences follow. First, resources do not change eligibility: if a node lacks the CPU or memory the pod requests, the pod is created and, for a template without `nodeName`, stays `Pending` with a `FailedScheduling` event, and the default scheduler may preempt lower-priority pods to make room. The desired count does not drop. Second, a pod already running on a node that later gains an untolerated `NoSchedule` taint keeps running: the node stops being eligible, so the desired count drops and the status counts that pod in `numberMisscheduled`, but only an untolerated `NoExecute` taint, or a label change that breaks the node selector or affinity, makes the controller delete it.

You often restrict a DaemonSet intentionally. A disk health monitor for SSD hosts should not consume CPU on standard nodes. A GPU telemetry agent should not run on nodes without GPUs. A host-level storage agent may be meaningful only on a labeled pool. The right question is not "How do I make the DaemonSet run everywhere?" but "What is the precise set of nodes whose local state this agent must observe or manage?"

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: ssd-monitor
spec:
  selector:
    matchLabels:
      app: ssd-monitor
  template:
    metadata:
      labels:
        app: ssd-monitor
    spec:
      nodeSelector:
        disk: ssd            # Only nodes with this label
      containers:
      - name: monitor
        image: busybox:1.38.0
        command: ["sleep", "infinity"]
```

The selector above is deliberately simple because `nodeSelector` is easy to reason about during the CKA exam. In larger clusters, node affinity can express more complex placement, but the operational idea is identical: label the infrastructure meaningfully, then let the workload controller target labels instead of hard-coding node names. Labels survive node replacement patterns better than manual node lists, and they let platform teams document placement intent directly in the API.

```bash
# Label a node
# kubectl label node YOUR_WORKER disk=ssd
```

```bash
# DaemonSet only runs on labeled nodes
kubectl get pods -l app=ssd-monitor -o wide
```

Removing the label reverses the decision: the node stops matching the selector, the desired count drops, and the controller deletes that node's pod.

### Taints and Tolerations for Node Agents

Taints are the other half of the placement story. A taint says that a node repels pods unless those pods declare a matching toleration. kubeadm taints control plane nodes with `node-role.kubernetes.io/control-plane:NoSchedule` because arbitrary application pods should not compete with the components that run the cluster. Some dedicated nodes use taints to reserve hardware or isolate sensitive workloads. A DaemonSet that truly must cover those nodes needs tolerations in its pod template.

The DaemonSet controller already adds some tolerations to every pod it creates, so that node agents survive the node conditions they often exist to report:

| Toleration key the controller adds | Effect | Why |
|------------------------------------|--------|-----|
| `node.kubernetes.io/not-ready` | `NoExecute` | Not evicted when the node turns not ready |
| `node.kubernetes.io/unreachable` | `NoExecute` | Not evicted when the node controller loses the node |
| `node.kubernetes.io/disk-pressure` | `NoSchedule` | Still placed on a node with disk pressure |
| `node.kubernetes.io/memory-pressure` | `NoSchedule` | Still placed on a node with memory pressure |
| `node.kubernetes.io/pid-pressure` | `NoSchedule` | Still placed on a node with PID pressure |
| `node.kubernetes.io/unschedulable` | `NoSchedule` | Still placed on a cordoned node |
| `node.kubernetes.io/network-unavailable` | `NoSchedule` | Added only for pods with `hostNetwork: true` |

The control-plane taint is not in that list, which is why a DaemonSet without its own toleration has no pod on a kubeadm control plane node. Do not confuse these controller-added tolerations with the `PodTolerationRestriction` admission plugin, which adds namespace default tolerations only on clusters that enable it; it is not in the API server's default plugin set.

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-monitor
spec:
  selector:
    matchLabels:
      app: node-monitor
  template:
    metadata:
      labels:
        app: node-monitor
    spec:
      tolerations:
      # Tolerate the control-plane taint only
      - key: node-role.kubernetes.io/control-plane
        operator: Exists
        effect: NoSchedule
      # Alternative: tolerate every taint (run everywhere)
      # - operator: Exists
      containers:
      - name: monitor
        image: prom/node-exporter:v1.13.1
```

The commented broad `- operator: Exists` toleration is powerful and should be treated as an intentional design choice rather than a default. It says the pod may tolerate any taint, which can be appropriate for core node agents but risky for ordinary software. If you use it for a security agent, document why every node class must be covered. If you use it because a pod was pending and you did not investigate the taint, you may accidentally defeat isolation that another team depends on. The image tag `prom/node-exporter:v1.13.1` was the current node exporter release when this lesson was checked.

Because of the `unschedulable` toleration, cordoning a node does not remove or block its DaemonSet pod, and `kubectl drain` refuses to continue while DaemonSet-managed pods are on the node: it reports `cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore)`. `--ignore-daemonsets` removes only that objection: drain then skips the DaemonSet pods, leaving the node agents running, and handles the other pods under its remaining checks, which still refuse, for example, a pod no controller manages (without `--force`) or a pod with `emptyDir` data (without `--delete-emptydir-data`), and evictions still respect PodDisruptionBudgets.

### DaemonSet Rolling Updates

DaemonSet updates deserve respect because node-level agents sit close to the health of the cluster. Updating all log collectors, network agents, or monitoring agents at the same instant can create blind spots or local disruption. A DaemonSet without an `updateStrategy` gets `type: RollingUpdate` with `maxUnavailable: 1` and `maxSurge: 0`, so by default the controller deletes the old pod on one node, waits for the new pod there to become available, and moves on. `maxSurge` (a number or a percentage, and only when `maxUnavailable` is `0`) starts the new pod on a node while the old one keeps running and deletes the old pod only once the new one is available, so a healthy agent is never stopped before its replacement works; at most `maxSurge` nodes run such a pair at once. An old pod that is already unavailable is replaced at once, outside that limit, because its node has no working agent to protect. `minReadySeconds` (default `0`) makes the controller treat a new pod as available only after it has been ready that long. `OnDelete` shifts control to the operator: the controller records the new template, but individual pods update only when someone deletes the old pods.

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: fluentd
spec:
  updateStrategy:
    type: RollingUpdate        # Default
    rollingUpdate:
      maxUnavailable: 1        # Default: one node's pod down at a time
      maxSurge: 0              # Default: no overlap on a node
  minReadySeconds: 10          # Default 0
  selector:
    matchLabels:
      app: fluentd
  template:
    # ...
```

| Strategy | Behavior |
|----------|----------|
| [`RollingUpdate`](https://kubernetes.io/docs/tasks/manage-daemon/update-daemon-set/) (default) | Replaces pods node by node: with `maxUnavailable`, old pod first; with `maxSurge`, new pod first on up to that many healthy nodes at a time |
| `OnDelete` | Replaces a pod only when you delete it |

Before running this in a real cluster, what output would convince you that the update is progressing safely? `kubectl rollout status ds/fluentd` reads the same status fields and finishes with `daemon set "fluentd" successfully rolled out` once `updatedNumberScheduled` and `numberAvailable` both reach `desiredNumberScheduled`. If updated pods stall or ready pods drop sharply, inspect pod events, image pulls, resource pressure, and any node-specific failures before forcing the next step.

A useful DaemonSet troubleshooting loop has three layers. First, inspect the DaemonSet status to see what the controller believes should exist. Second, inspect the nodes that did not receive pods, including labels and taints. Third, inspect pending or failed pods for events that mention resource pressure, image pulls, host path access, or admission policies. Moving in that order keeps you from editing YAML randomly when the real issue is node eligibility.

Be careful with resource requests on DaemonSets because the cost scales with node count rather than replica count. A request that looks tiny on a three-node lab cluster may become meaningful across many worker nodes, and a memory-heavy agent can reduce allocatable capacity everywhere. This does not mean node agents should omit requests; it means requests must represent the real minimum needed for stable operation. Under-requested agents can be evicted or throttled precisely when the cluster is already under pressure.

The CKA often frames DaemonSet questions as "why is the pod missing from this node?" In those scenarios, resist the urge to recreate the controller first. Check whether the node has a taint the DaemonSet pod does not tolerate and whether a `nodeSelector` or affinity rule excludes it; both lower the desired count. If the desired count already includes the node, look for a `Pending` pod there and read its events for insufficient CPU or memory, an image pull failure, or an admission rejection. Recreating the controller with the same template rarely changes the answer because the same rules are applied again.

## StatefulSets: Identity, Storage, and Ordered Change

StatefulSets manage applications whose replicas are not interchangeable. The controller gives each pod a stable ordinal name such as `web-0`, `web-1`, and `web-2`, and labels each pod with `statefulset.kubernetes.io/pod-name` (its name) and `apps.kubernetes.io/pod-index` (its ordinal), so a Service or a metric query can target one member. It pairs those identities with stable network records through a headless Service and, when configured, stable PersistentVolumeClaims through `volumeClaimTemplates`. These guarantees matter when application members form a cluster, elect leaders, replicate data, shard workloads, or store local state that must reconnect to the same logical member after a restart.

Ordinals start at `0` by default. `.spec.ordinals.start` moves the first ordinal: with `start: 5` and three replicas the pods are `web-5`, `web-6`, and `web-7`, which helps when members are migrated between StatefulSets or clusters without renaming them. On a running StatefulSet, raising the start also removes the pods below it, and with `whenScaled: Delete` their claims too (see PersistentVolumeClaim Retention below).

Deployments intentionally hide pod identity because that is ideal for stateless services. A frontend replica that dies can be replaced by another pod with a different generated name, and a Service can load-balance traffic without clients knowing the difference. Stateful systems often have the opposite requirement. A peer may need to contact `web-0` specifically, a database replica may need its own disk, and a rolling update proceeds from the highest ordinal downward so the lowest ordinals, often the founding members, are disturbed last.

```mermaid
flowchart TD
    subgraph StatefulSet Architecture
        subgraph pod-0 [web-0]
            direction TB
            DNS0[DNS: web-0...]
            PVC0[(PVC: data-web-0)]
        end
        subgraph pod-1 [web-1]
            direction TB
            DNS1[DNS: web-1...]
            PVC1[(PVC: data-web-1)]
        end
        subgraph pod-2 [web-2]
            direction TB
            DNS2[DNS: web-2...]
            PVC2[(PVC: data-web-2)]
        end
    end

    Crash[web-1 Crashes] -.-> |Recreated as| pod-1
    style PVC0 fill:#f96,color:#111,stroke:#333,stroke-width:2px
    style PVC1 fill:#f96,color:#111,stroke:#333,stroke-width:2px
    style PVC2 fill:#f96,color:#111,stroke:#333,stroke-width:2px
```

The crash arrow is the key detail. If `web-1` disappears, Kubernetes does not create `web-3` as a replacement. The StatefulSet controller recreates `web-1`, preserving the identity that other members may reference. If the StatefulSet has a volume claim template, the replacement pod reuses the claim associated with that identity. That pairing is why StatefulSet troubleshooting usually includes three resources at once: the StatefulSet, the individual pod, and the PVC named for that pod.

| Use Case | Example |
|----------|---------|
| Databases | PostgreSQL, MySQL, MongoDB |
| Distributed systems | Kafka, ZooKeeper, etcd |
| Search engines | Elasticsearch, OpenSearch |
| Message queues | RabbitMQ |

The examples in the table are not a license to put every database into Kubernetes without thinking. Some stateful systems are better consumed as managed services, and some teams lack the operational maturity to run storage-heavy systems inside the cluster. The StatefulSet is a tool for expressing identity and storage semantics, not a promise that backup, failover, performance tuning, schema migration, and disaster recovery are solved. On the CKA, you need the controller mechanics; in production, you also need the application-specific runbook.

The StatefulSet's `serviceName` names its governing Service, which shapes the pods' stable DNS records: the controller sets each pod's `hostname` to the pod name and its `subdomain` to `serviceName`. The API accepts a StatefulSet without `serviceName`, but then its pods get no per-pod DNS names. The controller does not create the Service; you must, and it must be headless (`clusterIP: None`) so that DNS returns endpoint records rather than hiding all pods behind a single virtual IP. The Service selector must match the StatefulSet pod labels, and the Service name must equal `serviceName`. If those fields do not line up, pods may exist and look healthy while DNS-based peer discovery fails.

```yaml
# Headless Service (create it yourself)
apiVersion: v1
kind: Service
metadata:
  name: nginx
  labels:
    app: nginx
spec:
  ports:
  - port: 80
    name: web
  clusterIP: None          # This makes it headless
  selector:
    app: nginx
```

The Service above has no ClusterIP, so it is not a normal load-balancing front door. It is a DNS and endpoint-discovery tool. For a stateless web application, you often want a stable Service name that spreads requests across any ready replica. For a stateful member set, you often want the option to address a specific ordinal pod because client libraries, cluster members, or replication configuration may need stable peer names.

```yaml
# StatefulSet
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: web
spec:
  serviceName: nginx       # The governing headless Service
  replicas: 3
  podManagementPolicy: OrderedReady   # Default - sequential
  # podManagementPolicy: Parallel     # Create and delete without waiting
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      partition: 2          # Only update pods with ordinal >= ordinals.start + 2 (start defaults to 0)
      maxUnavailable: 1     # Default
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.8
        ports:
        - containerPort: 80
        volumeMounts:
        - name: data
          mountPath: /usr/share/nginx/html
  volumeClaimTemplates:    # Creates one PVC for each pod
  - metadata:
      name: data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 1Gi
```

The volume claim template creates one PVC per pod ordinal, not one shared claim for the whole StatefulSet. That is why a three-replica StatefulSet with a template named `data` produces claims such as `data-web-0`, `data-web-1`, and `data-web-2`. Each claim has its own lifecycle and binding status. If `web-1` is pending because its claim cannot bind, scaling or restarting the StatefulSet will not fix the root cause; you need to inspect storage classes, capacity, access modes, and events on the PVC. Without a `storageClassName`, the claims use the cluster's default StorageClass.

```bash
# Pod DNS names follow pattern:
# <pod-name>.<service-name>.<namespace>.svc.cluster.local
```

```bash
# For StatefulSet "web" with headless service "nginx" in namespace "default":
web-0.nginx.default.svc.cluster.local
web-1.nginx.default.svc.cluster.local
web-2.nginx.default.svc.cluster.local
```

```bash
# Other pods in the same namespace can reach specific instances:
curl web-0.nginx
curl web-1.nginx
```

**Pause and predict:** If you delete StatefulSet pod `web-1` from the example above, what name should its replacement have, and which PVC should it mount? Derive both names from the controller and volume claim template instead of assuming that the pod is an interchangeable Deployment replica.

<details>
<summary>Check your prediction</summary>

The replacement pod is named `web-1` and mounts `data-web-1`: the claim name is the volumeClaimTemplate name, the StatefulSet name and the ordinal, joined with hyphens. The StatefulSet restores that ordinal and its existing claim rather than creating a Deployment-style interchangeable pod, a new ordinal, or an empty claim.

```bash
# Each pod gets its own PVC named:
# <volumeClaimTemplates.name>-<statefulset name>-<ordinal>
data-web-0
data-web-1
data-web-2
```

```bash
# When the pod is recreated, it reattaches its own PVC
# Data on that volume persists across pod replacement
```

The storage pairing also changes how you think about node failure. If `web-1` moves to a different node, the important question is not whether the new pod has the same IP address; it usually will not. The important question is whether the logical member `web-1` can reattach the correct claim and rejoin peers under the same DNS identity. StatefulSet identity is therefore logical identity, not physical node identity. The pod may move, but the member name and storage relationship remain stable. A volume that exists on one node only, such as a local volume, pins the pod back to that node.

</details>

### PersistentVolumeClaim Retention

PVC retention is intentionally conservative because accidental data deletion is harder to recover from than an extra cleanup step. `.spec.persistentVolumeClaimRetentionPolicy` has two fields, each `Retain` or `Delete`, and both default to `Retain`. `whenDeleted` applies when the StatefulSet itself is deleted; `whenScaled` applies to the claims of the ordinals removed by a scale-down or by a changed `.spec.ordinals.start`: with `Delete`, raising the start from `0` to `5` deletes the claims of `web-0`, `web-1`, and `web-2` in a three-replica set. With `Delete`, the controller makes the StatefulSet (for `whenDeleted`) or the condemned pod (for `whenScaled`) an owner of the claim, and the garbage collector removes the claim after the pod has terminated. Neither policy deletes a claim when a pod is merely replaced, for example after a node failure: the replacement pod gets the existing claim. Whether the PersistentVolume and its data survive a deleted claim is then up to the volume's reclaim policy. Know whether you are deleting compute, identity, storage claims, or the underlying data.

Do not confuse a StatefulSet with a backup strategy. A retained PVC protects against accidental pod deletion, but it does not protect against corrupted data, application-level mistakes, region failure, or a storage backend problem. StatefulSets make it easier to run systems that expect named members; they do not remove the need for snapshots, restores, replication testing, and upgrade runbooks. On real platforms, the StatefulSet manifest should be only one part of a larger operational design.

When storage binding stalls, the fastest useful clue is often on the PVC rather than the pod. A pod event may say the volume is unavailable, but the PVC event can reveal whether no StorageClass matched, capacity was unavailable, an access mode was unsupported, or a dynamic provisioner failed. A StorageClass with `volumeBindingMode: WaitForFirstConsumer` leaves a claim `Pending` until a pod that uses it is scheduled; that is expected, not a failure. Because StatefulSets create predictable claim names, you can quickly map `web-2` to `data-web-2` and inspect the exact resource that blocks that ordinal.

## StatefulSet Operations and Headless Service DNS

StatefulSets enforce ordered creation and deletion by default. When scaling from zero to three, `web-0` is created and must become Running and Ready before `web-1` is created, and `web-1` must be ready before `web-2` is created; if `minReadySeconds` is set, each predecessor must also have been ready for that long. When scaling down, the controller removes higher ordinals first and waits for each to be completely shut down before removing the next. This behavior protects systems where startup order, peer discovery, or leadership assumptions depend on earlier members being available before later members join.

```mermaid
flowchart LR
    subgraph ScaleUp [Scaling Up: 0 to 3]
        direction LR
        S0[web-0 ready] --> S1[web-1 ready] --> S2[web-2 created]
    end

    subgraph ScaleDown [Scaling Down: 3 to 1]
        direction LR
        D2[web-2 terminated] --> D1[web-1 terminated] --> D0[web-0 remains]
    end

    ScaleUp ~~~ ScaleDown

    classDef default fill:#f9f9f9,color:#111,stroke:#333,stroke-width:2px;
```

The ordered default can also make failures look confusing. If `web-0` cannot become Ready, `web-1` and `web-2` may never appear during initial creation. That is not because the scheduler forgot about them; it is because the controller is honoring `OrderedReady`. In a real incident, this is useful information. You inspect the earliest missing or unready ordinal first because later ordinals may simply be waiting for it rather than failing independently.

### Pod Management, Updates and Partitions


| Policy | Behavior |
|--------|----------|
| `OrderedReady` | Sequential creation and deletion (default) |
| `Parallel` | Pods created or deleted without waiting for each other; identities and claims are kept |

`Parallel` pod management is not a performance button for every StatefulSet. It is appropriate only when the application does not need ordered readiness for correctness. Some workloads need stable identities and independent storage but do not require sequential startup, so parallel creation can reduce rollout time. Other distributed systems assume the lower ordinal members exist first, and parallel creation can amplify failure noise. Choose the policy from the application's membership model, not from impatience during a rollout; you cannot switch it later on an existing StatefulSet.

`.spec.updateStrategy.type` chooses how template changes reach the pods. `RollingUpdate`, the default, deletes and recreates pods from the highest ordinal to the lowest. `.spec.updateStrategy.rollingUpdate.maxUnavailable` (default `1`; a number or a percentage, never `0`) caps how many pods may be unavailable during the update, and on the 1.37 exam cluster every unavailable pod counts, including those outside the update range. With the default of `1`, the controller replaces one pod and waits for it to be Running and Ready (plus `minReadySeconds`) before it touches the next. A larger value lets it delete that many old pods in one pass under either pod management policy; `OrderedReady` still decides the order in which missing pods are created, and `Parallel` replaces pods that are already unavailable first. `OnDelete` updates a pod only when you delete it. A `Recreate` strategy that deletes all pods before creating new ones is alpha in 1.37 and off by default. **Kubernetes 1.38 difference:** `Recreate` is beta and its feature gate is on by default; `RollingUpdate` stays the default strategy ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L360)). <!-- exam-version-literal: historical 1.37 1.38 -->

The `partition` field lets you canary a change by updating only the highest members. It counts positions from the first ordinal, so a pod is updated when its ordinal is at least `ordinals.start + partition`; with the default start of `0`, that is an ordinal at least equal to the partition. With three replicas starting at `0` and `partition: 2`, only `web-2` receives the new template; `web-0` and `web-1` keep the old one, and even if you delete them they come back at the old version. With `ordinals.start: 5` the same three replicas are `web-5` to `web-7`, and `partition: 2` updates only `web-7`. Lowering the partition continues the rollout downward. A partition equal to or greater than `replicas` stops template changes from reaching any pod.

**Kubernetes 1.38 difference.** In this canary, suppose `web-0` is unavailable and `maxUnavailable` is `1`. On the [1.37 exam cluster](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_control.go#L828-L863), that pod uses the entire budget. In [1.38](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L324), only pods in the update range count against the budget. Here that means just `web-2`. The [controller](https://github.com/kubernetes/kubernetes/blob/v1.38.0/pkg/controller/statefulset/stateful_set_control.go#L879-L917) also calculates a percentage budget from `replicas - partition`. This changes the budget calculation. The readiness checks for `OrderedReady` still apply. <!-- exam-version-literal: historical 1.37 1.38 -->


Which approach would you choose here and why: a partitioned StatefulSet rollout or a separate canary Deployment? If the application member must keep a stable ordinal and its own storage, a StatefulSet partition matches the risk you are trying to control. If the workload is stateless and can receive traffic through ordinary Service load balancing, a Deployment canary may be simpler. The controller choice should follow the unit of risk: anonymous capacity for Deployments, named members for StatefulSets.

A rollout can also stall for good. With `RollingUpdate` and the default `OrderedReady` policy, a template that never becomes Running and Ready (a bad image or a broken configuration) stops the rollout at that pod. The StatefulSet documentation calls this the forced-rollback case: reverting the template is not enough, because the controller keeps waiting for the broken pod to become Ready before it reverts it. After reverting the template, delete the pods that already run the bad configuration, and the controller recreates them from the reverted template.

> **Feature-state snapshot — as of 2026-12, Kubernetes 1.37. These states change between releases; check the feature-gates reference and the release notes of your cluster's version before relying on them.** <!-- exam-version-literal: example 1.37 -->

| Behavior | Field | State in this snapshot | Default |
|----------|-------|------------------------|---------|
| StatefulSet `maxUnavailable` | `spec.updateStrategy.rollingUpdate.maxUnavailable` | Beta, gate `MaxUnavailableStatefulSet` on by default in 1.37; it was on in 1.35.0, then off from 1.35.4 and in 1.36 after a regression with `Parallel` <!-- exam-version-literal: historical 1.35 1.36 1.37 --> | `1` |
| StatefulSet `Recreate` update strategy | `spec.updateStrategy.type: Recreate` | Alpha since 1.37, gate `StatefulSetRecreateStrategy` off by default. **Kubernetes 1.38 difference:** Beta, gate on by default ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L360)) <!-- exam-version-literal: historical 1.37 1.38 --> | not set |
| PVC retention policy | `spec.persistentVolumeClaimRetentionPolicy` | Stable since 1.32; no feature gate left <!-- exam-version-literal: historical 1.32 --> | `Retain` and `Retain` |
| Pod index label | `apps.kubernetes.io/pod-index` | Stable since 1.32; no feature gate left <!-- exam-version-literal: historical 1.32 --> | Always added |
| Start ordinal | `spec.ordinals.start` | Stable since 1.31; no feature gate left <!-- exam-version-literal: historical 1.31 --> | `0` |
| StatefulSet `minReadySeconds` | `spec.minReadySeconds` | Stable since 1.25; no feature gate left <!-- exam-version-literal: historical 1.25 --> | `0` |
| DaemonSet `maxSurge` | `spec.updateStrategy.rollingUpdate.maxSurge` | Stable; no feature gate left | `0` |

### What an Update May Change

An update to an existing StatefulSet may change `replicas`, `template`, `updateStrategy`, `ordinals`, `minReadySeconds`, `revisionHistoryLimit` and `persistentVolumeClaimRetentionPolicy`. Four fields are fixed at creation: `selector`, `serviceName`, `podManagementPolicy` and `volumeClaimTemplates`. In 1.37 the API server refuses a change to one of them field by field, for example `The StatefulSet "web" is invalid: spec.podManagementPolicy: Invalid value: "Parallel": field is immutable`. Before 1.37 the same change was refused with one message for the whole spec, `spec: Forbidden: updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'revisionHistoryLimit', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden`, so older guides quote that text. The way out is the same: delete the StatefulSet without deleting its pods (`kubectl delete sts web --cascade=orphan`), create it again with the new fields, and let it adopt the pods. It adopts an orphaned pod only when the pod's labels match its selector and the pod's name is its own name plus an ordinal, so keep the name and a matching selector. A changed `volumeClaimTemplates` entry applies only to claims the controller creates later; existing claims such as `data-web-0` are reused as they are. To give an existing member more storage, raise the request on its PVC instead, which works only when the claim's StorageClass sets `allowVolumeExpansion: true` and its driver supports expansion. Adoption does not rewrite a running pod, so a change that must reach the pods themselves, such as a new `serviceName` (the pods' `subdomain`), takes effect only as each pod is recreated, for example by `kubectl rollout restart sts/web`. <!-- exam-version-literal: historical 1.37 -->

```bash
# List StatefulSets
kubectl get statefulsets
kubectl get sts
```

```bash
# Describe (1.37 adds ServiceName, PodManagementPolicy and the PVC retention policy to the output)
kubectl describe sts web
```

```bash
# Scale
# kubectl scale sts YOUR_STATEFULSET --replicas=5
```

```bash
# Watch an update; with a defaulted partition 0 it ends with "partitioned roll out complete: N new pods have been updated..."
kubectl rollout status sts/web
```

```bash
# Check pods (notice ordered names)
kubectl get pods -l app=nginx
```

```bash
# Check PVCs (one per pod)
kubectl get pvc
```

```bash
# Only for your own web StatefulSet. Deletion removes its pods.
# kubectl delete sts YOUR_STATEFULSET
```

```bash
# Confirm ownership first. Deleting these claims can destroy stored data.
# kubectl delete pvc YOUR_CLAIM
```

### Headless Service DNS

Headless Services complete the StatefulSet story because they expose stable records without forcing every connection through a single virtual IP. A normal Service receives a ClusterIP, and clients resolve the Service name to that virtual IP. A headless Service skips that virtual IP and lets DNS return the addresses of its ready endpoints directly. For StatefulSets, the important benefit is not merely "multiple IPs"; it is the ability to resolve per-pod names that encode ordinal identity.

```yaml
# Regular Service
apiVersion: v1
kind: Service
metadata:
  name: nginx-regular
spec:
  selector:
    app: nginx
  ports:
  - port: 80
# DNS: nginx-regular -> ClusterIP (load balanced)
```

```yaml
# Headless Service
apiVersion: v1
kind: Service
metadata:
  name: nginx-headless
spec:
  clusterIP: None           # Headless!
  selector:
    app: nginx
  ports:
  - port: 80
# DNS: nginx-headless -> the IPs of the ready pods
# DNS: web-0.nginx-headless -> one pod's IP, when the StatefulSet's serviceName is nginx-headless
```

```bash
# Regular service - returns the ClusterIP (illustrative addresses)
nslookup nginx-regular
# Server: 10.96.0.10
# Address: 10.96.0.10#53
# Name: nginx-regular.default.svc.cluster.local
# Address: 10.96.100.50  (ClusterIP)
```

```bash
# Headless service - returns the ready pod IPs (illustrative addresses)
nslookup nginx-headless
# Server: 10.96.0.10
# Address: 10.96.0.10#53
# Name: nginx-headless.default.svc.cluster.local
# Address: 10.244.1.5  (Pod IP)
# Address: 10.244.2.6  (Pod IP)
# Address: 10.244.3.7  (Pod IP)
```

DNS publishes records only for ready endpoints. A pod that is not ready, for example while `OrderedReady` waits on it, has no A record under the headless Service until it becomes ready, unless the Service sets `publishNotReadyAddresses: true`, which peer-discovery systems use so members can find each other before they report ready. DNS answers are also cached: a client that looked up `web-2` before the pod existed may keep getting the cached negative answer for a few seconds after it appears.

When DNS fails for a StatefulSet, avoid jumping straight to CoreDNS as the culprit. First check that the Service is headless, the selector matches the pod labels, the StatefulSet `serviceName` matches the Service name, the pods are Ready (or the Service publishes not-ready addresses), and the query uses the correct namespace. DNS is often the symptom of a mismatch in ordinary Kubernetes objects. The best troubleshooters move from the API objects to the generated EndpointSlices and only then to the DNS layer.

Ordered updates have a similar diagnostic rhythm. If a StatefulSet rollout pauses, identify the highest ordinal that should have updated and inspect that pod before changing the partition or deleting lower ordinals. The controller may be waiting because the updated pod is not Ready, because its PVC cannot mount, or because the application rejects the new configuration. Forcing additional pods to update before understanding that first failure can turn a controlled canary into a multi-member outage.

Partitioned rollouts are especially valuable when application correctness depends on cluster quorum. Updating one high ordinal lets you observe logs, readiness, peer membership, and storage behavior while most members continue running the old version. Once the canary behaves correctly, lowering the partition gradually expands the rollout. This is slower than replacing every pod at once, but the slowness is a feature for systems where each member carries identity and possibly data.

The headless Service is also a teaching example for why Kubernetes separates controllers from discovery. The StatefulSet owns the pod identities and update order, while the Service selects pods and exposes DNS records. If either half is wrong, the system can fail in a way that looks like the other half is broken. A correct StatefulSet with a wrong Service selector will still create pods, and a correct headless Service cannot invent stable ordinals for pods that are not managed by a StatefulSet.

## Comparing Controllers for Real Workloads

The cleanest way to compare Deployments, DaemonSets, and StatefulSets is to ask what a replacement pod is allowed to forget. A Deployment pod may forget its name, its node, and usually its local filesystem because another pod can serve the same role. A DaemonSet pod may forget its individual pod name, but it cannot forget which node it serves, because node-local work is the point. A StatefulSet pod may be rescheduled, but it must keep its logical name and any storage identity attached to that name.

| Aspect | Deployment | StatefulSet |
|--------|------------|-------------|
| Pod names | Random suffix (nginx-5d5dd5d5fb-xyz) | Ordinal index (web-0, web-1) |
| Network identity | None (use Service) | Stable DNS per pod through the governing headless Service |
| Storage | Shared claim or none | Dedicated PVC per pod from `volumeClaimTemplates` |
| Scaling order | Any order | Sequential with `OrderedReady` (default) |
| Rolling update | No stable ordinal update order guarantee | Reverse ordinal order (highest first), one pod at a time with the default `maxUnavailable: 1`; `partition` for canaries |
| Use case | Stateless apps | Stateful apps |

This comparison does not include DaemonSet because it answers a different first question. Deployments and StatefulSets both manage application replica sets, but they disagree about identity. DaemonSets manage node coverage, so the first question is whether every eligible node needs a local pod. Once you see the axes separately, controller choice becomes less mystical: node coverage points to DaemonSet, stable identity points to StatefulSet, and anonymous horizontal capacity points to Deployment.

```mermaid
flowchart TD
    Start[Does each pod need unique identity?]
    Start -->|No| NodeLevel[Does each node need one pod?]
    Start -->|Yes| Storage[Does it need persistent storage?]

    NodeLevel -->|Yes| DS[DaemonSet]
    NodeLevel -->|No| Deploy[Deployment]

    Storage -->|Yes or No| STS[StatefulSet]

    style DS fill:#bbf,color:#111,stroke:#333,stroke-width:2px
    style Deploy fill:#bfb,color:#111,stroke:#333,stroke-width:2px
    style STS fill:#fbb,color:#111,stroke:#333,stroke-width:2px
```

The flowchart intentionally asks about identity before storage because some stateful protocols need stable names even when storage is external. A clustered application may store data elsewhere but still need predictable peer addresses. Conversely, an application might mount persistent storage but remain effectively single-replica and not need a multi-member StatefulSet. Use the chart as a starting point, then verify the application's own documentation, especially for databases and distributed systems that have strict membership rules.

Hypothetical scenario: a database depends on per-replica identity for peer configuration, and someone proposes a Deployment because it is easier to scale. The safer default is a StatefulSet because Kubernetes will preserve ordinal names, predictable DNS records, and PVC pairing. That does not mean the StatefulSet alone makes the database highly available. It means the Kubernetes controller now expresses the identity model the database already assumes, which gives your backup, failover, and recovery procedures a stable platform to build on.

Another way to evaluate controller choice is to imagine deleting a single pod during a quiet maintenance window. If deleting any pod merely causes another equivalent pod to appear, a Deployment is probably fine. If deleting a pod must produce a replacement on the same node because node-local coverage matters, the DaemonSet model is showing through. If deleting a pod must preserve the same member name and storage identity, a StatefulSet is the model that matches the consequence you care about.

This deletion thought experiment is useful because it avoids product names. "Kafka" and "PostgreSQL" often lead people to memorized answers, but real environments contain custom services, vendor agents, and hybrid patterns. Ask what the workload must remember after disruption. Must it remember the node, the ordinal, the disk, or nothing at all? The answer is more reliable than the application's category label, especially when a vendor chart hides several controllers behind one installation command.

Controller choice also affects who owns operational work. DaemonSets are often platform-team assets because they touch every node and can affect cluster-wide observability or networking. StatefulSets often sit closer to application and data teams because their correctness depends on application-specific recovery procedures. Deployments are shared ground for ordinary services. When ownership is unclear, incidents get slower, so include controller type and cleanup behavior in runbooks and service documentation.

## Patterns & Anti-Patterns

Patterns are useful because they connect API fields to operational intent. A DaemonSet with a broad toleration is not inherently good or bad; it is good when the workload is a cluster-critical node agent that must run on every node class, and bad when it lets an ordinary application bypass placement boundaries. A StatefulSet with retained PVCs is not clutter; it is a data-safety default. The pattern is the reason behind the YAML, not the YAML by itself.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Node agent DaemonSet | Logging, metrics, security, networking, or storage agents need local node access | The controller reconciles one pod per eligible node as nodes join or leave | Watch resource requests because every new node receives another pod |
| Label-scoped DaemonSet | Only certain node pools need an agent, such as SSD, GPU, or storage nodes | Labels describe infrastructure capability and keep placement declarative | Keep labels automated through node provisioning or documented operations |
| Surge update for agents that must not be interrupted | An update must not stop a healthy agent before its replacement works | `maxSurge` starts the new pod and deletes the old one only after the new one is available | Each node briefly runs two copies, so budget for both; an already broken agent is replaced at once |
| Headless Service plus StatefulSet | Members need stable peer names such as `web-0.nginx` | The Service and StatefulSet combine DNS records with ordinal pod identity | Verify selector, namespace, and `serviceName` before blaming DNS |
| StatefulSet PVC template | Each member needs its own disk or persistent data directory | Claims are generated per ordinal and reattached after pod replacement | Set `whenScaled` and `whenDeleted` deliberately so unused claims do not consume storage indefinitely |
| Partitioned canary | One member should run a new version before the rest | Only the highest members, from ordinal `ordinals.start + partition` up, update | Lower the partition step by step after each check |

The strongest pattern in this module is separating desired behavior from cleanup behavior. StatefulSets preserve PVCs by default because data loss is more dangerous than leftover claims. DaemonSet pods disappear with their nodes because node-local agents without nodes have no useful work to do. These lifecycle choices are not arbitrary defaults. They mirror the cost of being wrong: losing database storage is severe, while leaving a node agent pod around for a removed node is pointless.

For DaemonSets, a mature pattern is to design the manifest as part of node lifecycle management. If autoscaling adds nodes, the agent appears automatically; if node provisioning adds labels, the DaemonSet follows those labels; if dedicated node pools use taints, the tolerations document which agents are allowed through. This makes platform behavior auditable. Someone reading the YAML can see not only that an agent exists, but which classes of nodes it is expected to cover.

For StatefulSets, a mature pattern is to document storage cleanup separately from application cleanup. The command that removes the controller should not be the same mental operation as the command that removes data. In practice, teams often require a second review, a backup check, or an explicit change ticket before deleting retained claims or switching a retention policy to `Delete`. That ceremony may feel slow, but it matches the risk profile of stateful data far better than automatic deletion hidden behind controller removal.

Anti-patterns often start from familiar YAML. A Deployment is familiar, so teams use it for databases. A DaemonSet sounds like "run everywhere," so teams add a universal toleration without understanding taints. A headless Service looks like a normal Service with one field changed, so teams forget that selectors and readiness still affect endpoint records. Most failures are not caused by obscure Kubernetes features; they are caused by applying a correct feature to the wrong operational question.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Deployment for a multi-member database | Pod names change, PVC pairing is awkward, and peers cannot rely on ordinal identity | Use a StatefulSet with a headless Service and explicit storage planning |
| DaemonSet as a cheap replica spreader | It creates node-coupled pods even when the application only needs capacity | Use a Deployment with topology spread or affinity rules |
| Universal toleration without review | Workloads may land on isolated or control plane nodes unexpectedly | Add only the tolerations required by the node-level responsibility |
| Deleting StatefulSet and assuming data is gone | PVCs remain bound and storage cost continues | Audit PVCs and use the retention policy intentionally |
| Troubleshooting DNS before labels | Headless Service records fail because selectors do not match pods | Compare Service selector, pod labels, endpoints, and namespace first |
| Editing `serviceName` or `volumeClaimTemplates` in place | The API server refuses the change as immutable | Recreate the StatefulSet with `--cascade=orphan`, same name and a matching selector, so it adopts the pods; resize existing claims on the PVC, because a new template reaches only new claims |

## Decision Framework

Start controller selection with the guarantee that would break the workload if Kubernetes failed to maintain it. If missing one node means missing logs, metrics, networking, or security coverage, choose a DaemonSet and then refine eligibility with labels and tolerations. If replacing a pod with a new anonymous name is harmless, choose a Deployment and keep the system simple. If a pod's name, ordinal, storage claim, or peer identity must survive replacement, choose a StatefulSet and design the Service and PVC behavior deliberately.

| Requirement | Prefer | Reason | First Diagnostic When It Fails |
|-------------|--------|--------|--------------------------------|
| One local agent on each eligible node | DaemonSet | Desired count follows matching nodes | Compare node labels, taints, and DaemonSet desired count |
| Stateless request handling with interchangeable pods | Deployment | Replica count is independent of node count | Inspect ReplicaSet, pods, Service endpoints, and readiness |
| Stable pod names and DNS records | StatefulSet | Ordinals provide predictable identity | Check `serviceName`, headless Service, selectors, endpoints, and namespace |
| One PVC per named member | StatefulSet | `volumeClaimTemplates` create per-ordinal claims | Inspect PVC events, StorageClass, access mode, and binding state |
| Controlled single-member stateful canary | StatefulSet partition | Only ordinals at or above `ordinals.start + partition` update | Check update strategy, partition value, start ordinal, image, and pod ordinal |

Use this framework during exams by converting the scenario into a sentence. "I need one pod on every node" maps to DaemonSet. "I need five anonymous web replicas" maps to Deployment. "I need `db-0` and `db-1` to keep names and disks" maps to StatefulSet. Then prove the choice by naming the fields you would inspect: DaemonSet selectors and tolerations, Deployment replicas and Service endpoints, or StatefulSet `serviceName`, ordinal pods, and PVCs.

During troubleshooting, the same framework becomes a map for where to look first. For a DaemonSet, compare intended node coverage with actual pod placement and explain every missing node through eligibility. For a Deployment, compare desired replicas with available pods and Service endpoints. For a StatefulSet, follow the ordinal: pod, DNS name, PVC, readiness, and update state. This keeps the investigation aligned with the controller's promise instead of treating every workload as a generic pod problem.

It is also acceptable to combine controllers in one product, as long as each controller has a clean responsibility. A logging stack might use a DaemonSet for node collectors, a Deployment for an ingestion API, and a StatefulSet for a storage backend. That is not inconsistency; it is good modeling. Each part receives the reconciliation behavior it needs, and failures become easier to isolate because node coverage, stateless service capacity, and stateful storage are represented by separate objects.

## Did You Know?

- The DaemonSet controller, not the scheduler, decides which nodes get a pod: it pins each pod to its node with a node affinity term on `metadata.name`, and the default scheduler only binds it there (a template that sets `nodeName` skips the scheduler altogether).
- Cordoning a node never removes its DaemonSet pods, because every DaemonSet pod tolerates `node.kubernetes.io/unschedulable:NoSchedule`; that is why `kubectl drain` needs `--ignore-daemonsets`.
- A StatefulSet's claim names are fixed by a simple rule, `<claim template>-<statefulset>-<ordinal>`, so `data-web-1` always belongs to `web-1` and survives every replacement of that pod.
- `kubectl rollout status` on a StatefulSet whose manifest set no `updateStrategy` reports `partitioned roll out complete`, because the API server fills in `RollingUpdate` with `partition: 0`, and kubectl uses the partitioned message whenever a partition is set.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Creating a StatefulSet without a matching headless Service | The pods run, so the missing stable DNS path is not obvious until peer discovery fails | Create a Service with `clusterIP: None`, match selectors to pod labels, and set `spec.serviceName` to its name |
| Deleting a StatefulSet and expecting PVC cleanup | Operators think controller deletion implies data deletion | Inspect PVCs after deletion and remove claims only when the data is intentionally retired, or set `whenDeleted: Delete` on purpose |
| Using a Deployment for a clustered database | The Deployment manifest is familiar and starts pods quickly | Use a StatefulSet when stable ordinal identity, peer names, or per-member storage matters |
| Letting a DaemonSet run on more nodes than intended | A broad toleration or missing selector makes every node eligible | Scope nodes with labels, affinity, and precise tolerations that match the agent's responsibility |
| Expecting a DaemonSet pod on the control plane node | The control-plane taint is not among the tolerations the controller adds | Add a `node-role.kubernetes.io/control-plane` toleration only for agents that must run there |
| Forgetting the DaemonSet selector/template label match | The API requires selectors to match the pod template labels | Keep `spec.selector.matchLabels` and `template.metadata.labels` aligned before applying |
| Misreading ordered StatefulSet stalls | Later pods are absent, so the failure appears widespread | Diagnose the lowest unready ordinal first because later ordinals may be waiting |
| Updating a StatefulSet with an unexpected partition | Some pods keep the old template by design | Check `spec.updateStrategy.rollingUpdate.partition` and lower it deliberately after validation |
| Editing `podManagementPolicy`, `serviceName`, `selector` or `volumeClaimTemplates` | They look like ordinary spec fields, but the API server refuses the change with `field is immutable` | Recreate the StatefulSet with `kubectl delete sts <name> --cascade=orphan` and the new manifest, keeping the name and a selector that matches the pods; a changed claim template affects only claims created later |
| Troubleshooting headless DNS without checking endpoints | DNS looks broken, but the Service has no matching or ready endpoints | Verify Service selector, pod labels, EndpointSlices, readiness, and namespace before editing CoreDNS |

## Quiz

<details>
<summary>1. Your monitoring team needs exactly one log collector pod on every node, including nodes added later. A colleague suggests a Deployment with <code>replicas</code> set to the current node count and pod anti-affinity. Why is a DaemonSet the better controller, and what should happen when a new eligible node joins?</summary>

A DaemonSet is better because its desired state is tied to eligible nodes rather than to a manually chosen replica count. When a new node joins and matches the pod's selectors and tolerates the node's taints, the DaemonSet controller creates a log collector pod for that node automatically and `desiredNumberScheduled` rises by one. A Deployment with anti-affinity can spread replicas, but it still counts pods rather than nodes, so a new node would not necessarily receive coverage. The diagnostic proof is `kubectl get pods -l <label> -o wide`, where you should see one pod on each intended node.

</details>

<details>
<summary>2. You are deploying a three-member PostgreSQL-style cluster where each member needs a stable DNS name and its own persistent volume. Which controller and supporting Service pattern should you use, and what happens if <code>web-1</code> crashes?</summary>

Use a StatefulSet with a headless Service, because the workload requires stable per-member identity rather than anonymous replicas. The headless Service enables predictable names such as `web-1.nginx.default.svc.cluster.local`, while `volumeClaimTemplates` create per-ordinal PVCs such as `data-web-1`. If `web-1` crashes, the kubelet restarts its container in place; if the pod itself is deleted, the StatefulSet controller recreates `web-1` rather than creating `web-3`, and the new pod mounts the PVC associated with that ordinal. That behavior preserves peer configuration and storage identity across pod replacement.

</details>

<details>
<summary>3. You delete a StatefulSet with <code>kubectl delete sts web</code>, but storage usage does not drop. What happened, and what should you inspect before deleting anything else?</summary>

The PVCs created by the StatefulSet's `volumeClaimTemplates` were retained, because `persistentVolumeClaimRetentionPolicy.whenDeleted` defaults to `Retain`. Deleting the controller removes the controller and its pods, but it does not mean the data is disposable. Inspect the PVCs, their bound PersistentVolumes and reclaim policies, backups, retention requirements, and any application recovery plan before removing claims. Once you are certain the data is no longer needed, delete the specific PVCs deliberately.

</details>

<details>
<summary>4. A StatefulSet scaled from one replica to three keeps <code>web-0</code> but never creates <code>web-1</code>. The scheduler has capacity, and no quota is exceeded. What behavior should you suspect first, and where should you look?</summary>

Suspect the default `OrderedReady` pod management policy. The StatefulSet controller will not create `web-1` until `web-0` is Running and Ready (and ready for `minReadySeconds`, if set), so later pods can be absent because the first ordinal is unhealthy. Inspect `web-0` events, readiness probes, logs, image pulls, PVC binding, and Service dependencies before chasing nonexistent failures on later ordinals. `Parallel` would avoid the wait only if the application does not need ordered readiness, and it cannot be switched on an existing StatefulSet.

</details>

<details>
<summary>5. You need to test a risky StatefulSet image on only one member of a five-replica set, whose ordinals start at the default <code>0</code>, while keeping the rest on the old version. How does the <code>partition</code> field help, and which pod updates with <code>partition: 4</code>?</summary>

The StatefulSet rolling update partition updates only pods whose ordinal is at least `ordinals.start + partition`. In a five-replica set with the default start of `0`, ordinals `web-0` through `web-4`, setting `partition: 4` updates only `web-4`. The lower ordinals remain on the old template until you lower the partition, and if one of them is deleted it is recreated from the old template. This is useful for stateful canaries because the canary remains a real named member of the set instead of an anonymous extra pod.

</details>

<details>
<summary>6. A security scanner DaemonSet is absent from control plane nodes during an audit, but it runs on worker nodes. What is the likely placement cause, and how do you resolve it without making every workload tolerate the taint?</summary>

The control plane nodes carry the `node-role.kubernetes.io/control-plane:NoSchedule` taint, and that taint is not among the tolerations the DaemonSet controller adds, so those nodes are not eligible and the desired count excludes them. Add that toleration to this DaemonSet's pod template because this specific node-level scanner requires control plane coverage. Do not remove the taint globally or teach unrelated workloads to tolerate it. Verify the result by checking that `desiredNumberScheduled` and `numberReady` grew by the number of control plane nodes and that `kubectl get pods -o wide` shows a pod on each.

</details>

<details>
<summary>7. A developer runs <code>nslookup nginx-headless</code> and sees several pod IPs instead of one load-balanced virtual IP. Why is this expected for a headless Service, and why does that help StatefulSets?</summary>

A headless Service has `clusterIP: None`, so Kubernetes does not allocate a single virtual Service IP for clients to use. DNS returns the addresses of the ready endpoints directly, and pods whose StatefulSet names this Service in `serviceName` also get per-pod names tied to ordinals. This helps stateful applications because clients or peers can choose a specific member instead of being load-balanced randomly. If the records are missing, inspect Service selectors, pod labels, readiness, EndpointSlices, and namespace before changing DNS components.

</details>

<details>
<summary>8. You run <code>kubectl patch sts web --type=merge -p '{"spec":{"serviceName":"db"}}'</code> and it is refused. What does the error say, and how do you move the StatefulSet to the new Service name without losing its data?</summary>

On a 1.37 cluster the API server answers `The StatefulSet "web" is invalid: spec.serviceName: Invalid value: "db": field is immutable`, because `serviceName`, `selector`, `podManagementPolicy` and `volumeClaimTemplates` are fixed when the StatefulSet is created; older releases refused the same patch with a single `spec: Forbidden` message listing the fields that may change. Create the new headless Service, delete the StatefulSet with `--cascade=orphan` so its pods and claims stay, then create it again with the new `serviceName`. The recreated StatefulSet adopts the existing pods, whose names and labels still match, and its pods keep the existing claims, because the claim names do not depend on `serviceName`. The adopted pods still carry the old `subdomain`, because the controller does not compare it and a pod's `subdomain` cannot change; run `kubectl rollout restart sts/web` so each pod is recreated, highest ordinal first, with the new name under `db`. <!-- exam-version-literal: historical 1.37 -->

</details>

## Hands-On Exercise

Exercise scenario: in a three-node kind cluster that this exercise creates and deletes, you prove that a DaemonSet covers exactly the eligible nodes and why the control plane node is not one of them, then add one toleration and watch exactly one pod appear there. You create a StatefulSet and prove its ordered start from object state, delete a member and prove that it returns with its name, its claim, and the data written before the deletion, resolve per-pod DNS names from a probe pod, canary an image with a partition, watch the API server refuse a change to an immutable field, and change the claim retention policy before a scale-down. Short drills on the same cluster follow.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

Read each task as a miniature troubleshooting lab, not just a typing exercise. Predict the output before you run each block, and after each command ask which component (API server, controller, scheduler, kubelet, DNS, or application) produced the answer.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image, and network access to Docker Hub and registry.k8s.io for the application images. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. The cluster runs three node containers, so allow for their memory. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each failed check prints why and ends the block with a non-zero status. It makes a private, empty directory with `mktemp -d`, derives a per-run cluster name from that directory's random suffix, so two runs never share a name, and writes the daemon ID into a `docker-id` file in that directory before it creates anything, so the record survives a lost shell. It writes a kind configuration with one control plane node and two workers into the same directory, creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`), and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `sts-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines two functions. `stslab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `sts-lab` namespace, a `kubectl` cache directory inside the run directory, and a 30-second limit on each API request, so discovery and HTTP caches for this cluster never land in your home directory and no request can hang a block; `wait`, `rollout status`, `drain` and `delete` keep their own `--timeout` deadlines. For cluster-scoped objects such as nodes and the namespace itself, `kubectl` ignores the namespace. `stslab_must_fail` runs a `stslab` command that the task expects to fail, inside an `if`: it passes only when the command fails and its error contains the text the task names, and otherwise prints an `UNEXPECTED:` line and returns a non-zero status.

The lab uses four images, each pinned by tag and by its registry index digest as checked on 2026-12-03, and none of the tags is a Kubernetes version. `busybox:1.38.0` runs the DaemonSet agents because it is small and its shell can trap the stop signal. `nginx:1.30.8`, the current release of the nginx stable branch, runs the StatefulSet members because it serves the files on its volume over HTTP. `nginx:1.30.8-alpine` is the same nginx release on an Alpine base, so the partition task changes a real image reference without changing nginx itself. `registry.k8s.io/e2e-test-images/agnhost:2.39` is the image the kubernetes.io "Debugging DNS Resolution" task uses; it carries `dig`. Every command run inside a container goes through `timeout 20`, so a stuck command ends with a non-zero status instead of hanging the session.

```bash
stslab() {
  command kubectl --kubeconfig "${STSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$STSLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${STSLAB_CLUSTER:?run the Setup block first}" --namespace sts-lab "$@"
}
stslab_must_fail() {  # usage: stslab_must_fail '<text the error must contain>' <stslab arguments...>
  local out
  if out=$(stslab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
STSLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
STSLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
STSLAB_NGINX_CANARY=nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
STSLAB_AGNHOST=registry.k8s.io/e2e-test-images/agnhost:2.39@sha256:7e8bdd271312fd25fc5ff5a8f04727be84044eb3d7d8d03611972a6752e2e11e
stslab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${STSLAB_CREATED:-} || -n ${STSLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${STSLAB_CLUSTER:-unknown}'; run stslab_cleanup first." >&2
  false
elif [[ -z $stslab_minor || $stslab_minor -lt 36 || $stslab_minor -gt 38 ]]; then
  echo "kubectl client minor '${stslab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
  false
elif ! stslab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2
  false
elif [[ $stslab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${stslab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2
  false
elif ! STSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $STSLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset STSLAB_DOCKER_ID
  false
else
  STSLAB_DIR=$(mktemp -d /tmp/cka-stslab.XXXXXXXX) &&
    STSLAB_CLUSTER=cka-stslab-$(printf %s "${STSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$STSLAB_DOCKER_ID" > "$STSLAB_DIR/docker-id" &&
    printf 'STSLAB_DIR=%s\nSTSLAB_CLUSTER=%s\nSTSLAB_DOCKER_ID=%s\n' "$STSLAB_DIR" "$STSLAB_CLUSTER" "$STSLAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' '- role: worker' > "$STSLAB_DIR/kind-config.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$STSLAB_CLUSTER" \
      --config "$STSLAB_DIR/kind-config.yaml" --kubeconfig "$STSLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    STSLAB_CREATED=true &&
    stslab create namespace sts-lab &&
    stslab version
fi
```

Continue only when the block printed the `STSLAB_DIR=...`, `STSLAB_CLUSTER=...` and `STSLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/sts-lab created` appeared, and `stslab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$STSLAB_DIR/kind-config.yaml"; kept_id=$(<"$STSLAB_DIR/docker-id"); rm -f "$STSLAB_DIR/docker-id" && rmdir "$STSLAB_DIR" && unset STSLAB_DIR STSLAB_CLUSTER STSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$STSLAB_DIR/docker-id"; false; }`, and run Setup again for a new name.
For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$STSLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `STSLAB_CREATED=true` and then the Cleanup block below.
If the listing succeeds and does not show the name, remove the run's directory with `rm -rf "$STSLAB_DIR/cache"; rm -f "$STSLAB_DIR/kubeconfig" "$STSLAB_DIR/kind-config.yaml"; kept_id=$(<"$STSLAB_DIR/docker-id"); rm -f "$STSLAB_DIR/docker-id" && rmdir "$STSLAB_DIR" && unset STSLAB_DIR STSLAB_CLUSTER STSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$STSLAB_DIR/docker-id"; false; }`.

`stslab` refuses to run when `STSLAB_DIR` or `STSLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `STSLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

Every command this exercise expects to be refused runs through `stslab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set. Each task block chains its steps with `&&`, so a failed step stops the block with a non-zero status before any later check can run, and each block compares the values its proof depends on and prints a `PASS:` line, or a `FAIL:` line with a non-zero status; tables printed along the way are for reading. A value is read into a variable first and compared only when the command that produced it succeeded, so a failed command can never pass a comparison. An `UNEXPECTED:` or `FAIL:` line, or a block that stops early, means something was accepted, refused for another reason, or did not answer: stop and explain the difference before going on. Log lines are hints; every claim the tasks make is proved from object state or from a command run in a container.

### Task 1: Create a DaemonSet and Prove Its Coverage

Wait for the three nodes, read their taints, create the `node-agent` DaemonSet without tolerations, and read back the update strategy the API server filled in. Predict the DESIRED count before you run it.

```bash
stslab wait node --all --for=condition=Ready --timeout=180s &&
  stslab get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key' &&
  stslab apply -f - <<EOF &&
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-agent
spec:
  selector:
    matchLabels:
      app: node-agent
  template:
    metadata:
      labels:
        app: node-agent
    spec:
      terminationGracePeriodSeconds: 5
      containers:
      - name: agent
        image: $STSLAB_BUSYBOX
        command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
        resources:
          requests:
            cpu: 10m
            memory: 16Mi
EOF
  stslab rollout status ds/node-agent --timeout=180s &&
  stslab_strategy=$(stslab get ds node-agent -o jsonpath='{.spec.updateStrategy.type} {.spec.updateStrategy.rollingUpdate.maxUnavailable} {.spec.updateStrategy.rollingUpdate.maxSurge}') &&
  if [[ $stslab_strategy != 'RollingUpdate 1 0' ]]; then
    echo "FAIL: the update strategy reads '$stslab_strategy', not 'RollingUpdate 1 0'." >&2
    false
  else
    echo 'PASS: the API server filled in RollingUpdate with maxUnavailable 1 and maxSurge 0.'
  fi
```

Expected results: three `condition met` lines, then a node table with `cka-stslab-<suffix>-control-plane` showing `node-role.kubernetes.io/control-plane` in TAINTS and the two workers, `-worker` and `-worker2`, showing `<none>`. kind keeps kubeadm's control-plane taint whenever the cluster has more than one node. Then `daemonset.apps/node-agent created`, `daemon set "node-agent" successfully rolled out`, and `PASS: the API server filled in RollingUpdate with maxUnavailable 1 and maxSurge 0.`: the defaults, because the manifest named no strategy. If the rollout times out, `stslab describe ds node-agent` and `stslab get pods -l app=node-agent` show whether an image pull is the problem.

Now prove the coverage from object state. The block lists every node with its taint keys, keeps the nodes without the control-plane taint as the eligible ones, and compares them with the nodes the pods are bound to and with the DaemonSet's own counts. It then reads one pod's node affinity and tolerations, which the controller wrote, and compares them with what the controller adds.

```bash
stslab_nodes=$(stslab get nodes -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.spec.taints[*].key}{"\n"}{end}') &&
  stslab_eligible=$(awk '!/node-role\.kubernetes\.io\/control-plane/ {print $1}' <<<"$stslab_nodes" | LC_ALL=C sort) &&
  stslab_placed=$(stslab get pods -l app=node-agent -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  stslab_placed=$(LC_ALL=C sort <<<"$stslab_placed") &&
  stslab_status=$(stslab get ds node-agent -o jsonpath='{.status.desiredNumberScheduled} {.status.numberReady}') &&
  stslab_pod=$(stslab get pods -l app=node-agent -o jsonpath='{.items[0].metadata.name}') &&
  stslab_pin=$(stslab get pod "$stslab_pod" -o jsonpath='{.spec.nodeName} {.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchFields[0].key} {.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchFields[0].values[0]}') &&
  stslab_tols=$(stslab get pod "$stslab_pod" -o jsonpath='{range .spec.tolerations[*]}{.key}:{.effect}{"\n"}{end}') &&
  stslab_tols=$(LC_ALL=C sort <<<"$stslab_tols") &&
  stslab_want=$(printf '%s\n' node.kubernetes.io/not-ready:NoExecute node.kubernetes.io/unreachable:NoExecute \
    node.kubernetes.io/disk-pressure:NoSchedule node.kubernetes.io/memory-pressure:NoSchedule \
    node.kubernetes.io/pid-pressure:NoSchedule node.kubernetes.io/unschedulable:NoSchedule | LC_ALL=C sort) &&
  read -r stslab_pin_node stslab_pin_key stslab_pin_value <<<"$stslab_pin" &&
  if [[ $stslab_eligible != "$STSLAB_CLUSTER-worker"$'\n'"$STSLAB_CLUSTER-worker2" ]]; then
    echo "FAIL: the nodes without the control-plane taint are [$stslab_eligible], not the two workers." >&2
    false
  elif [[ $stslab_status != '2 2' ]]; then
    echo "FAIL: desiredNumberScheduled and numberReady are '$stslab_status', not '2 2'." >&2
    false
  elif [[ $stslab_placed != "$stslab_eligible" ]]; then
    echo "FAIL: the pods are bound to [$stslab_placed], not to the eligible nodes [$stslab_eligible]." >&2
    false
  elif [[ -z $stslab_pin_node || $stslab_pin_key != metadata.name || $stslab_pin_value != "$stslab_pin_node" ]]; then
    echo "FAIL: $stslab_pod has nodeName and affinity '$stslab_pin', not a metadata.name term naming its own node." >&2
    false
  elif [[ $stslab_tols != "$stslab_want" ]]; then
    printf 'FAIL: %s tolerates\n%s\nnot the six the controller adds.\n' "$stslab_pod" "$stslab_tols" >&2
    false
  else
    echo "PASS: desired 2, ready 2, one pod on each eligible node: $(tr '\n' ' ' <<<"$stslab_placed")"
    echo "PASS: $stslab_pod is pinned to $stslab_pin_node by a metadata.name affinity term and carries the six controller tolerations."
  fi
```

Expected results: two `PASS:` lines. The first names the two workers. The second says the pod is pinned to its own node: the controller wrote a node affinity term on `metadata.name`, and the scheduler only bound the pod there. The six tolerations are `node.kubernetes.io/not-ready:NoExecute`, `node.kubernetes.io/unreachable:NoExecute`, `node.kubernetes.io/disk-pressure:NoSchedule`, `node.kubernetes.io/memory-pressure:NoSchedule`, `node.kubernetes.io/pid-pressure:NoSchedule` and `node.kubernetes.io/unschedulable:NoSchedule`. There is no `network-unavailable` toleration because the pod does not use the host network, and no control-plane toleration, which is why the control plane node is not eligible.

- [ ] Explained why DESIRED is 2 on a three-node cluster.
- [ ] Named the component that chose each pod's node.

### Task 2: Add the Control-Plane Toleration and Watch Exactly One Pod Appear

Add a toleration for the control-plane taint to the pod template. Predict the new DESIRED count, and predict what happens to the two existing pods, whose template has just changed.

```bash
stslab patch ds node-agent --type=json \
    -p '[{"op":"add","path":"/spec/template/spec/tolerations","value":[{"key":"node-role.kubernetes.io/control-plane","operator":"Exists","effect":"NoSchedule"}]}]' &&
  stslab rollout status ds/node-agent --timeout=180s &&
  stslab_status=$(stslab get ds node-agent -o jsonpath='{.status.desiredNumberScheduled} {.status.numberReady} {.status.updatedNumberScheduled} {.status.numberMisscheduled}') &&
  stslab_cp=$(stslab get pods -l app=node-agent --field-selector "spec.nodeName=$STSLAB_CLUSTER-control-plane" -o name) &&
  if [[ $stslab_status != '3 3 3 0' ]]; then
    echo "FAIL: desired, ready, updated and misscheduled are '$stslab_status', not '3 3 3 0'." >&2
    false
  elif [[ -z $stslab_cp || $stslab_cp == *$'\n'* ]]; then
    echo "FAIL: the control plane node runs [$stslab_cp], not exactly one node-agent pod." >&2
    false
  else
    echo "PASS: desired 3, ready 3, all updated, and the control plane node runs $stslab_cp"
  fi
```

Expected results: `daemonset.apps/node-agent patched`, then possibly a few `Waiting for daemon set "node-agent" rollout to finish:` lines and `daemon set "node-agent" successfully rolled out`, then `PASS: desired 3, ready 3, all updated, and the control plane node runs pod/node-agent-<suffix>`. The new toleration made the control plane node eligible, so the controller created one pod there. The template change also started a rolling update of the two worker pods: with `maxUnavailable` 1 and `maxSurge` 0, the controller replaced them one node at a time, old pod first. `stslab get pods -l app=node-agent -o wide` now shows one pod on each of the three nodes, all younger than the patch.

- [ ] Explained why the worker pods were replaced although only a toleration changed.
- [ ] Explained why the control plane node received exactly one pod.

### Task 3: Create the StatefulSet and Prove the Start Order

Create the headless Service `nginx` and the three-replica StatefulSet `web` with a claim template `data` mounted as the nginx document root. The readiness probe opens a TCP connection to port 80, which nginx accepts as soon as it starts; an HTTP probe on `/` would get a 403 from an empty document root. kind's default StorageClass `standard` uses the local-path provisioner with `volumeBindingMode: WaitForFirstConsumer` and `reclaimPolicy: Delete`, so each claim binds when its pod is scheduled, to a directory on that pod's node. Predict the order of creation, the claim names, and the nodes the members land on.

```bash
stslab apply -f - <<EOF &&
apiVersion: v1
kind: Service
metadata:
  name: nginx
spec:
  clusterIP: None
  selector:
    app: web
  ports:
  - name: http
    port: 80
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: web
spec:
  serviceName: nginx
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      terminationGracePeriodSeconds: 10
      containers:
      - name: nginx
        image: $STSLAB_NGINX
        ports:
        - name: http
          containerPort: 80
        readinessProbe:
          tcpSocket:
            port: 80
          periodSeconds: 2
        volumeMounts:
        - name: data
          mountPath: /usr/share/nginx/html
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 64Mi
EOF
  stslab rollout status sts/web --timeout=300s &&
  stslab get pods -l app=web -L apps.kubernetes.io/pod-index -o wide &&
  stslab_cp=$(stslab get pods -l app=web --field-selector "spec.nodeName=$STSLAB_CLUSTER-control-plane" -o name) &&
  stslab_claims=$(stslab get pvc -o jsonpath='{range .items[*]}{.metadata.name}={.status.phase}/{.spec.storageClassName}{"\n"}{end}') &&
  stslab_defaults=$(stslab get sts web -o jsonpath='{.spec.podManagementPolicy} {.spec.updateStrategy.type} {.spec.updateStrategy.rollingUpdate.partition} {.spec.updateStrategy.rollingUpdate.maxUnavailable} {.spec.persistentVolumeClaimRetentionPolicy.whenDeleted} {.spec.persistentVolumeClaimRetentionPolicy.whenScaled}') &&
  if [[ -n $stslab_cp ]]; then
    echo "FAIL: StatefulSet pods run on the control plane node: $stslab_cp" >&2
    false
  elif [[ $stslab_claims != $'data-web-0=Bound/standard\ndata-web-1=Bound/standard\ndata-web-2=Bound/standard' ]]; then
    printf 'FAIL: the claims read\n%s\n' "$stslab_claims" >&2
    false
  elif [[ $stslab_defaults != 'OrderedReady RollingUpdate 0 1 Retain Retain' ]]; then
    echo "FAIL: the StatefulSet defaults read '$stslab_defaults'." >&2
    false
  else
    echo 'PASS: three Bound claims of class standard, no member on the control plane, and the defaults OrderedReady RollingUpdate 0 1 Retain Retain.'
  fi
```

Expected results: `service/nginx created` and `statefulset.apps/web created`, then `Waiting for N pods to be ready...` lines and `partitioned roll out complete: 3 new pods have been updated...`; kubectl uses the partitioned message because the API server filled in `partition: 0`. The pod table shows `web-0`, `web-1` and `web-2` Running and `1/1` ready, with POD-INDEX `0`, `1` and `2`, on the two workers only: the StatefulSet pods do not tolerate the control-plane taint. The check prints `PASS:` with the claims `data-web-0`, `data-web-1` and `data-web-2` and the defaults: `OrderedReady`, `RollingUpdate`, partition `0`, `maxUnavailable` `1` (the `MaxUnavailableStatefulSet` gate is on by default in 1.37), and `Retain` for both retention policies. If the rollout stalls, look at the lowest ordinal that is not ready and at its claim's events. <!-- exam-version-literal: historical 1.37 -->

Now prove the order from the timestamps the API server and kubelet recorded, not from logs or from watching. Under `OrderedReady`, `web-1` cannot be created before `web-0` became Ready, and `web-2` cannot be created before `web-1` became Ready. The block refuses if any timestamp is missing.

```bash
stslab_ready0=$(stslab get pod web-0 -o jsonpath='{.status.conditions[?(@.type=="Ready")].lastTransitionTime}') &&
  stslab_created1=$(stslab get pod web-1 -o jsonpath='{.metadata.creationTimestamp}') &&
  stslab_ready1=$(stslab get pod web-1 -o jsonpath='{.status.conditions[?(@.type=="Ready")].lastTransitionTime}') &&
  stslab_created2=$(stslab get pod web-2 -o jsonpath='{.metadata.creationTimestamp}') &&
  if [[ -z $stslab_ready0 || -z $stslab_created1 || -z $stslab_ready1 || -z $stslab_created2 ]]; then
    echo "FAIL: a timestamp is missing (web-0 ready '$stslab_ready0', web-1 created '$stslab_created1', web-1 ready '$stslab_ready1', web-2 created '$stslab_created2')." >&2
    false
  elif [[ $stslab_created1 < $stslab_ready0 || $stslab_created2 < $stslab_ready1 ]]; then
    echo "FAIL: order web-0 ready $stslab_ready0, web-1 created $stslab_created1, web-1 ready $stslab_ready1, web-2 created $stslab_created2" >&2
    false
  else
    echo "PASS: web-0 ready $stslab_ready0 <= web-1 created $stslab_created1; web-1 ready $stslab_ready1 <= web-2 created $stslab_created2"
  fi
```

Expected result: one `PASS:` line with four UTC timestamps. The timestamps are RFC 3339 strings in one format with one-second resolution, so comparing them as text compares them as times, and a pair can be equal. The Ready condition's `lastTransitionTime` records the latest change, so a member that flapped after its successor started would make this check fail; the TCP probe on a healthy nginx does not flap.

- [ ] Explained why `web-1` could not exist before `web-0` was ready.
- [ ] Mapped each pod to its claim by name.

### Task 4: Delete a Member and Prove It Returns With Its Name, Claim, and Data

Write a file into `web-1`'s volume, record the pod's UID and node and the node its volume lives on, delete the pod, and wait for the controller to recreate it. Predict the new pod's name, its claim, and its node.

```bash
stslab exec web-1 -c nginx -- timeout 20 sh -c 'echo "written by web-1 before deletion" > /usr/share/nginx/html/index.html' &&
  stslab_uid=$(stslab get pod web-1 -o jsonpath='{.metadata.uid}') &&
  stslab_node=$(stslab get pod web-1 -o jsonpath='{.spec.nodeName}') &&
  stslab_pv=$(stslab get pvc data-web-1 -o jsonpath='{.spec.volumeName}') &&
  stslab_pv_node=$(stslab get pv "$stslab_pv" -o jsonpath='{.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values[0]}') &&
  if [[ -z $stslab_uid || -z $stslab_node || -z $stslab_pv_node ]]; then
    echo "FAIL: missing UID '$stslab_uid', node '$stslab_node' or volume node '$stslab_pv_node'; nothing was deleted." >&2
    false
  fi &&
  stslab delete pod web-1 --timeout=60s &&
  stslab wait pod/web-1 --for=create --for=condition=Ready --timeout=180s &&
  stslab_new_uid=$(stslab get pod web-1 -o jsonpath='{.metadata.uid}') &&
  stslab_new_node=$(stslab get pod web-1 -o jsonpath='{.spec.nodeName}') &&
  stslab_claim=$(stslab get pod web-1 -o jsonpath='{.spec.volumes[?(@.name=="data")].persistentVolumeClaim.claimName}') &&
  stslab_data=$(stslab exec web-1 -c nginx -- timeout 20 cat /usr/share/nginx/html/index.html) &&
  if [[ -z $stslab_new_uid || $stslab_new_uid == "$stslab_uid" ]]; then
    echo "FAIL: web-1 has UID '$stslab_new_uid'; expected a new pod, not '$stslab_uid'." >&2
    false
  elif [[ $stslab_claim != data-web-1 ]]; then
    echo "FAIL: the new web-1 mounts claim '$stslab_claim', not data-web-1." >&2
    false
  elif [[ $stslab_data != 'written by web-1 before deletion' ]]; then
    echo "FAIL: the volume holds '$stslab_data', not the line written before the deletion." >&2
    false
  elif [[ $stslab_node != "$stslab_pv_node" || $stslab_new_node != "$stslab_pv_node" ]]; then
    echo "FAIL: web-1 ran on $stslab_node and now on $stslab_new_node, but its volume lives on $stslab_pv_node." >&2
    false
  else
    echo "PASS: a new web-1 (UID $stslab_new_uid) mounts data-web-1 and reads: $stslab_data"
    echo "PASS: web-1 came back on $stslab_new_node, the node its local volume lives on."
  fi
```

Expected results: the write prints nothing, `pod "web-1" deleted from sts-lab namespace` follows once the old pod is gone (`delete` waits for it), then `pod/web-1 condition met` for the new pod's creation and readiness. The check prints `PASS: a new web-1 (UID <new uid>) mounts data-web-1 and reads: written by web-1 before deletion`: same name, a new object, the same claim, and the data that was on the volume. The second `PASS:` names the worker the pod ran on before: the local-path provisioner created the volume as a directory on that node and pinned the PersistentVolume to it with node affinity, so the scheduler had to place the replacement there. On network storage the replacement could have moved.

- [ ] Explained which object proves the pod is new and which proves the identity is the same.
- [ ] Explained why the replacement returned to the same node in this cluster.

### Task 5: Resolve Per-Pod DNS Names From a Probe Pod

Start a probe pod from the agnhost image, resolve each member's fully qualified name, the headless Service name, and one namespace-relative name, and compare every answer with the pod IPs in the API. Predict how many addresses the Service name returns.

```bash
stslab run dns-probe --image="$STSLAB_AGNHOST" --restart=Never &&
  stslab wait pod/dns-probe --for=condition=Ready --timeout=180s &&
  stslab_dns_ok=true &&
  for stslab_i in 0 1 2; do
    stslab_ip= stslab_dns=
    stslab_ip=$(stslab get pod "web-$stslab_i" -o jsonpath='{.status.podIP}') &&
      stslab_dns=$(stslab exec dns-probe -- timeout 20 dig +short "web-$stslab_i.nginx.sts-lab.svc.cluster.local") &&
      [[ -n $stslab_ip && $stslab_dns == "$stslab_ip" ]] &&
      echo "PASS: web-$stslab_i.nginx.sts-lab.svc.cluster.local -> $stslab_dns" ||
      { echo "FAIL: web-$stslab_i resolved to '${stslab_dns:-nothing}', its pod IP is '${stslab_ip:-unknown}'." >&2; stslab_dns_ok=false; break; }
  done &&
  [[ $stslab_dns_ok == true ]] &&
  stslab_all=$(stslab exec dns-probe -- timeout 20 dig +short nginx.sts-lab.svc.cluster.local) &&
  stslab_ips=$(stslab get pods -l app=web -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}') &&
  stslab_ip0=$(stslab get pod web-0 -o jsonpath='{.status.podIP}') &&
  stslab_short=$(stslab exec dns-probe -- timeout 20 dig +short +search web-0.nginx) &&
  if [[ $(LC_ALL=C sort <<<"$stslab_all") != "$(LC_ALL=C sort <<<"$stslab_ips")" ]]; then
    echo "FAIL: nginx.sts-lab.svc.cluster.local returned [$stslab_all], the pod IPs are [$stslab_ips]." >&2
    false
  elif [[ -z $stslab_ip0 || $stslab_short != "$stslab_ip0" ]]; then
    echo "FAIL: web-0.nginx resolved to '${stslab_short:-nothing}', web-0's pod IP is '${stslab_ip0:-unknown}'." >&2
    false
  else
    echo "PASS: the headless Service name returns the three pod IPs: $(tr '\n' ' ' <<<"$stslab_all")"
    echo "PASS: the namespace-relative name web-0.nginx resolves to $stslab_short"
  fi &&
  stslab delete pod dns-probe --timeout=60s
```

Expected results: `pod/dns-probe created`, `pod/dns-probe condition met`, three `PASS:` lines that each map a member's name to its own pod IP, then `PASS: the headless Service name returns the three pod IPs:` with three addresses and `PASS: the namespace-relative name web-0.nginx resolves to` `web-0`'s IP: the probe's search list starts with `sts-lab.svc.cluster.local`, so the short name expands to the full one. Finally `pod "dns-probe" deleted from sts-lab namespace`. `dig +short` prints nothing for a name with no record, even when `dig` itself exits 0, and an empty answer fails the comparison, so a missing record cannot pass. If the block stops early, the probe pod is left behind: remove it with `stslab delete pod dns-probe --ignore-not-found --timeout=60s` before you run the block again. These answers agree with Module 3.3: per-pod records come from the pod's `hostname` and `subdomain`, which the StatefulSet set to `web-N` and `nginx`.

- [ ] Explained which two pod fields produce the per-pod DNS name.
- [ ] Predicted what the Service name would return while one member is not ready.

### Task 6: Canary an Image With a Partition, Then Finish the Rollout

Set `partition: 2`, change the image to the Alpine build of the same nginx release, and read every pod's image back. Then lower the partition to `0` and prove the rest followed in reverse ordinal order. The ordinals start at the default `0`, so `partition: 2` means ordinal 2 and up. Predict which pod changes first and which last.

```bash
stslab patch sts web --type=merge -p '{"spec":{"updateStrategy":{"rollingUpdate":{"partition":2}}}}' &&
  stslab set image sts/web nginx="$STSLAB_NGINX_CANARY" &&
  stslab rollout status sts/web --timeout=300s &&
  stslab_images=$(stslab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}={.spec.containers[0].image}{"\n"}{end}') &&
  stslab_want=$(printf 'web-0=%s\nweb-1=%s\nweb-2=%s' "$STSLAB_NGINX" "$STSLAB_NGINX" "$STSLAB_NGINX_CANARY") &&
  stslab_revs=$(stslab get sts web -o jsonpath='{.status.updatedReplicas} {.status.currentRevision} {.status.updateRevision}') &&
  read -r stslab_updated stslab_current stslab_update <<<"$stslab_revs" &&
  if [[ $stslab_images != "$stslab_want" ]]; then
    printf 'FAIL: the pods run\n%s\nexpected\n%s\n' "$stslab_images" "$stslab_want" >&2
    false
  elif [[ $stslab_updated != 1 || -z $stslab_current || -z $stslab_update || $stslab_current == "$stslab_update" ]]; then
    echo "FAIL: updatedReplicas, currentRevision and updateRevision read '$stslab_revs'." >&2
    false
  else
    printf 'PASS: only web-2 runs the canary image:\n%s\n' "$stslab_images"
    echo "PASS: one pod is at update revision $stslab_update; the rest stay at $stslab_current."
  fi
```

Expected results: `statefulset.apps/web patched`, `statefulset.apps/web image updated`, then a few `Waiting for ...` lines while `web-2` is replaced (for example `Waiting for partitioned roll out to finish: 0 out of 1 new pods have been updated...`) and `partitioned roll out complete: 1 new pods have been updated...`. The check prints `PASS: only web-2 runs the canary image:` with `web-0` and `web-1` on `nginx:1.30.8@sha256:...` and `web-2` on `nginx:1.30.8-alpine@sha256:...`, then a `PASS:` line with two different revision names, `web-<hash>`.

```bash
stslab_before0=$(stslab get pod web-0 -o jsonpath='{.metadata.creationTimestamp}') &&
  stslab patch sts web --type=merge -p '{"spec":{"updateStrategy":{"rollingUpdate":{"partition":0}}}}' &&
  stslab rollout status sts/web --timeout=300s &&
  stslab_images=$(stslab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}={.spec.containers[0].image}{"\n"}{end}') &&
  stslab_want=$(printf 'web-0=%s\nweb-1=%s\nweb-2=%s' "$STSLAB_NGINX_CANARY" "$STSLAB_NGINX_CANARY" "$STSLAB_NGINX_CANARY") &&
  stslab_created0=$(stslab get pod web-0 -o jsonpath='{.metadata.creationTimestamp}') &&
  stslab_created1=$(stslab get pod web-1 -o jsonpath='{.metadata.creationTimestamp}') &&
  if [[ $stslab_images != "$stslab_want" ]]; then
    printf 'FAIL: the pods run\n%s\nexpected all on the canary image\n' "$stslab_images" >&2
    false
  elif [[ -z $stslab_before0 || -z $stslab_created0 || -z $stslab_created1 || $stslab_created0 == "$stslab_before0" || $stslab_created0 < $stslab_created1 ]]; then
    echo "FAIL: web-0 created $stslab_created0 (before the patch: $stslab_before0), web-1 created $stslab_created1." >&2
    false
  else
    echo "PASS: all three run the canary image; web-1 was recreated at $stslab_created1, then web-0 at $stslab_created0"
  fi &&
  stslab_update=$(stslab get sts web -o jsonpath='{.status.updateRevision}') &&
  if [[ -z $stslab_update ]]; then
    echo 'FAIL: the StatefulSet reports no updateRevision.' >&2
    false
  fi &&
  stslab wait sts/web --for=jsonpath='{.status.currentRevision}'="$stslab_update" --timeout=60s
```

Expected results: `statefulset.apps/web patched`, `partitioned roll out complete: 3 new pods have been updated...`, then `PASS: all three run the canary image; web-1 was recreated at <time>, then web-0 at <time>`: the controller went from the highest ordinal down, one pod at a time, because `maxUnavailable` is `1`. The last command prints `statefulset.apps/web condition met` once the controller has recorded the finished rollout by making the current revision equal to the update revision. The claims did not change: Task 7 reads `web-1`'s file again.

- [ ] Explained why `web-0` and `web-1` kept the old image after the first patch.
- [ ] Explained the update order the timestamps prove.

### Task 7: Watch the API Server Refuse an Immutable Field, Then Scale Down With a Retention Policy

Try to switch the StatefulSet to `Parallel`, prove nothing changed, then make an allowed change: set `whenScaled: Delete` and scale to two replicas. Predict which claim disappears, then scale back and predict what the new `web-2` finds on its volume.

```bash
stslab_must_fail 'spec.podManagementPolicy: Invalid value: "Parallel": field is immutable' \
    patch sts web --type=merge -p '{"spec":{"podManagementPolicy":"Parallel"}}' &&
  stslab_policy=$(stslab get sts web -o jsonpath='{.spec.podManagementPolicy}') &&
  if [[ $stslab_policy != OrderedReady ]]; then
    echo "FAIL: podManagementPolicy reads '$stslab_policy' after the refused patch." >&2
    false
  else
    echo 'PASS: the refused patch stored nothing; podManagementPolicy is still OrderedReady.'
  fi &&
  stslab patch sts web --type=merge -p '{"spec":{"persistentVolumeClaimRetentionPolicy":{"whenScaled":"Delete"}}}' &&
  stslab scale sts web --replicas=2 &&
  stslab wait --for=delete pod/web-2 --timeout=120s &&
  stslab wait --for=delete pvc/data-web-2 --timeout=120s &&
  stslab_claims=$(stslab get pvc -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') &&
  if [[ $stslab_claims != $'data-web-0\ndata-web-1' ]]; then
    echo "FAIL: after the scale-down the claims are [$stslab_claims], not data-web-0 and data-web-1." >&2
    false
  else
    echo 'PASS: only data-web-2 was deleted.'
  fi &&
  stslab scale sts web --replicas=3 &&
  stslab rollout status sts/web --timeout=300s &&
  stslab_entries=$(stslab exec web-2 -c nginx -- timeout 20 ls -A /usr/share/nginx/html) &&
  stslab_data=$(stslab exec web-1 -c nginx -- timeout 20 cat /usr/share/nginx/html/index.html) &&
  if [[ -n $stslab_entries ]]; then
    echo "FAIL: the new web-2 volume is not empty: $stslab_entries" >&2
    false
  elif [[ $stslab_data != 'written by web-1 before deletion' ]]; then
    echo "FAIL: web-1's volume holds '$stslab_data'." >&2
    false
  else
    echo 'PASS: the new web-2 starts with an empty volume, and web-1 still reads: written by web-1 before deletion'
  fi
```

Expected results: `Failed as expected: The StatefulSet "web" is invalid: spec.podManagementPolicy: Invalid value: "Parallel": field is immutable`, then `PASS: the refused patch stored nothing; podManagementPolicy is still OrderedReady.` The retention patch prints `statefulset.apps/web patched` and the scale prints `statefulset.apps/web scaled`. Both waits print `condition met` (or nothing, if the object was already gone): the controller made the condemned pod `web-2` an owner of `data-web-2`, so the garbage collector removed the claim after the pod terminated. The check prints `PASS: only data-web-2 was deleted.` Scaling back creates `web-2` with a new, empty `data-web-2`; `ls -A` lists nothing and exits 0, while a missing or unreadable mount would make it exit non-zero and stop the block. The last line is the final `PASS:`: two image changes and a pod replacement left `web-1`'s claim untouched.

- [ ] Named the four StatefulSet fields that cannot change, and what recreating the StatefulSet with `--cascade=orphan` does and does not change.
- [ ] Explained why only `data-web-2` was deleted.

### Task 8: Troubleshooting Drills on the Same Cluster

Two short drills reuse the evidence habits from Tasks 1 to 7. Each drill changes a node, records whether its observations passed, and then always undoes the change and proves the undo, even when an observation failed, so a failed step never leaves the node changed. The drill ends with a non-zero status if either part failed, and says which.

Drill A: scope a DaemonSet with a node label. Predict DESIRED before and after the label is removed.

```bash
stslab_observed=true
stslab label node "$STSLAB_CLUSTER-worker" disk=ssd &&
  stslab apply -f - <<EOF &&
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: ssd-monitor
spec:
  selector:
    matchLabels:
      app: ssd-monitor
  template:
    metadata:
      labels:
        app: ssd-monitor
    spec:
      terminationGracePeriodSeconds: 5
      nodeSelector:
        disk: ssd
      containers:
      - name: monitor
        image: $STSLAB_BUSYBOX
        command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
  stslab rollout status ds/ssd-monitor --timeout=120s &&
  stslab_status=$(stslab get ds ssd-monitor -o jsonpath='{.status.desiredNumberScheduled} {.status.numberReady}') &&
  stslab_placed=$(stslab get pods -l app=ssd-monitor -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  if [[ $stslab_status != '1 1' || $stslab_placed != "$STSLAB_CLUSTER-worker" ]]; then
    echo "FAIL: with the label, desired and ready are '$stslab_status' and the pods run on [$stslab_placed]." >&2
    false
  else
    echo "PASS: desired 1, ready 1, on $stslab_placed only."
  fi &&
  stslab label node "$STSLAB_CLUSTER-worker" disk- &&
  stslab wait ds/ssd-monitor --for=jsonpath='{.status.desiredNumberScheduled}'=0 --timeout=60s ||
  stslab_observed=false
stslab_restored=true
stslab label node "$STSLAB_CLUSTER-worker" disk- &&
  stslab delete ds ssd-monitor --ignore-not-found --timeout=60s &&
  stslab_label=$(stslab get node "$STSLAB_CLUSTER-worker" -o jsonpath='{.metadata.labels.disk}') &&
  [[ -z $stslab_label ]] ||
  stslab_restored=false
if [[ $stslab_restored != true ]]; then
  echo "FAIL: the restore did not finish; run: stslab label node \"\$STSLAB_CLUSTER-worker\" disk- && stslab delete ds ssd-monitor --ignore-not-found --timeout=60s" >&2
  false
elif [[ $stslab_observed != true ]]; then
  echo 'FAIL: an observation step failed (see above); the label and the DaemonSet were removed anyway.' >&2
  false
else
  echo "PASS: the drill passed, and $STSLAB_CLUSTER-worker has no disk label and ssd-monitor is gone."
fi
```

Expected results: `node/cka-stslab-<suffix>-worker labeled`, `daemonset.apps/ssd-monitor created`, `daemon set "ssd-monitor" successfully rolled out`, and `PASS: desired 1, ready 1, on cka-stslab-<suffix>-worker only.` Removing the label prints `node/cka-stslab-<suffix>-worker unlabeled`; the node no longer matches the selector, so the desired count drops to `0` (`condition met`) and the controller deletes that pod. The restore removes the label again (kubectl prints `label "disk" not found.` and succeeds when it is already gone) and deletes the DaemonSet, printing `daemonset.apps "ssd-monitor" deleted from sts-lab namespace`, and the last line is the final `PASS:`.

Drill B: cordon and drain a worker that runs DaemonSet pods. Predict whether `node-agent` keeps its pod on the cordoned node and whether drain evicts anything.

```bash
stslab_observed=true
stslab_must_fail 'cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore)' \
    drain "$STSLAB_CLUSTER-worker2" --timeout=60s &&
  stslab_unsched=$(stslab get node "$STSLAB_CLUSTER-worker2" -o jsonpath='{.spec.unschedulable}') &&
  stslab_agent=$(stslab get pods -l app=node-agent --field-selector "spec.nodeName=$STSLAB_CLUSTER-worker2" -o name) &&
  stslab_status=$(stslab get ds node-agent -o jsonpath='{.status.desiredNumberScheduled} {.status.numberReady}') &&
  if [[ $stslab_unsched != true || -z $stslab_agent || $stslab_status != '3 3' ]]; then
    echo "FAIL: unschedulable '$stslab_unsched', node-agent pod there [$stslab_agent], desired and ready '$stslab_status'." >&2
    false
  else
    echo "PASS: the node is cordoned, $stslab_agent still runs there, and the DaemonSet still reads desired 3, ready 3."
  fi ||
  stslab_observed=false
stslab_restored=true
stslab uncordon "$STSLAB_CLUSTER-worker2" &&
  stslab_unsched=$(stslab get node "$STSLAB_CLUSTER-worker2" -o jsonpath='{.spec.unschedulable}') &&
  [[ -z $stslab_unsched || $stslab_unsched == false ]] ||
  stslab_restored=false
if [[ $stslab_restored != true ]]; then
  echo "FAIL: $STSLAB_CLUSTER-worker2 may still be cordoned; run: stslab uncordon \"\$STSLAB_CLUSTER-worker2\"" >&2
  false
elif [[ $stslab_observed != true ]]; then
  echo "FAIL: an observation step failed (see above); $STSLAB_CLUSTER-worker2 was uncordoned anyway." >&2
  false
else
  echo "PASS: the drill passed, and $STSLAB_CLUSTER-worker2 is schedulable again."
fi
```

Expected results: `Failed as expected:` followed by `node/cka-stslab-<suffix>-worker2 cordoned` and an error that contains `cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore)` and lists the DaemonSet pods on that node: kind's `kindnet` and `kube-proxy` pods in `kube-system` and your `node-agent` pod. Drain stopped before evicting anything, so the `web` members on that node keep running. The next line is `PASS: the node is cordoned, pod/node-agent-<suffix> still runs there, and the DaemonSet still reads desired 3, ready 3.`: the controller's `unschedulable` toleration keeps the cordoned node eligible. `uncordon` prints `node/cka-stslab-<suffix>-worker2 uncordoned`, and the last line is the final `PASS:`, proving the restore. With `--ignore-daemonsets`, drain would skip the DaemonSet pods and try to evict the other pods on the node, here the StatefulSet members it runs, subject to drain's other checks and any PodDisruptionBudget.

- [ ] Explained why removing a label removed a DaemonSet pod while cordoning did not.
- [ ] Named the drain flag that keeps node agents in place, and what it does not override.

### Success Criteria

- [ ] Proved DaemonSet coverage from `desiredNumberScheduled`, `numberReady` and each pod's `spec.nodeName`
- [ ] Explained the tolerations the DaemonSet controller adds and why a control plane node needs one more
- [ ] Proved StatefulSet ordered start, stable name, claim, and data from object state and from inside the container
- [ ] Resolved per-pod DNS names through the governing headless Service
- [ ] Canaried an image with a partition and finished the rollout in reverse ordinal order
- [ ] Recognized the immutable-field refusal and used the claim retention policy deliberately
- [ ] Removed the lab cluster and its run directory with the ownership-checked cleanup

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object and the local-path volumes inside its nodes) and the run's private directory. The function refuses to run unless this session created the cluster and `STSLAB_DIR` names an existing `/tmp/cka-stslab.<8 characters>` run directory of the shape Setup creates. It derives the cluster name from that directory's suffix, exactly as Setup did, and refuses when `STSLAB_CLUSTER` names a different cluster, so a directory from one run can never be paired with another run's cluster. It refuses unless the run directory still holds the `docker-id` record Setup wrote, with the same ID as `STSLAB_DOCKER_ID`, and then refuses, keeping everything, unless Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by the derived name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, kubeconfig and kind configuration. It removes the daemon record and the directory last, only when nothing else is left in the directory, and writes the record back if the directory cannot be removed, so a rerun still finds it. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
stslab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${STSLAB_CREATED:-} == true && ${STSLAB_DIR:-} =~ ^/tmp/cka-stslab\.[A-Za-z0-9]{8}$ && -d $STSLAB_DIR && -n ${STSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  cluster=cka-stslab-$(printf %s "${STSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${STSLAB_CLUSTER:-} && $STSLAB_CLUSTER != "$cluster" ]]; then
    echo "STSLAB_CLUSTER '$STSLAB_CLUSTER' does not belong to $STSLAB_DIR (expected '$cluster'); nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$STSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$STSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $STSLAB_DIR/docker-id is missing or differs from STSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run the Cleanup block again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$STSLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $STSLAB_DIR until deletion of $cluster is confirmed." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run the Cleanup block again." >&2; return 1
  fi
  rm -rf -- "$STSLAB_DIR/cache" &&
    rm -f -- "$STSLAB_DIR/kubeconfig" "$STSLAB_DIR/kubeconfig.lock" "$STSLAB_DIR/kind-config.yaml" || return
  if ! extra=$(find "$STSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster $cluster is gone, but $STSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
  fi
  rm -f -- "$STSLAB_DIR/docker-id" && rmdir -- "$STSLAB_DIR" || { printf '%s\n' "$recorded" > "$STSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $cluster and $STSLAB_DIR."
  unset STSLAB_CREATED STSLAB_CLUSTER STSLAB_DIR STSLAB_DOCKER_ID STSLAB_BUSYBOX STSLAB_NGINX STSLAB_NGINX_CANARY STSLAB_AGNHOST \
    stslab_minor stslab_cgroup stslab_strategy stslab_nodes stslab_eligible stslab_placed stslab_status stslab_pod stslab_pin \
    stslab_pin_node stslab_pin_key stslab_pin_value stslab_tols stslab_want stslab_cp stslab_claims stslab_defaults \
    stslab_ready0 stslab_created0 stslab_created1 stslab_ready1 stslab_created2 stslab_before0 stslab_uid stslab_node \
    stslab_pv stslab_pv_node stslab_new_uid stslab_new_node stslab_claim stslab_data stslab_dns_ok stslab_i stslab_ip \
    stslab_dns stslab_all stslab_ips stslab_ip0 stslab_short stslab_images stslab_revs stslab_updated stslab_current \
    stslab_update stslab_policy stslab_entries stslab_observed stslab_restored stslab_label stslab_unsched stslab_agent
  unset -f stslab stslab_must_fail
}
if ! stslab_cleanup; then
  echo "stslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-stslab-..."`, then the final line reads `Removed kind cluster cka-stslab-<suffix> and /tmp/cka-stslab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the daemon record is still in place, the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the record and the empty directory and clears the variables. Do not remove the run directory by hand, because the run's variables would stay set, the next Setup would refuse to start, and the Cleanup block could no longer find its state. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$STSLAB_DIR/kubeconfig" "$STSLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If any other step fails, fix the cause it reports and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `STSLAB_DIR=...` line Setup printed (if you no longer have it, `ls -d /tmp/cka-stslab.*` shows run directories); take the daemon ID from the run's own record with `STSLAB_DOCKER_ID=$(<"$STSLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone. Set `STSLAB_DIR` and `STSLAB_DOCKER_ID` to those values, leave `STSLAB_CLUSTER` unset, run `STSLAB_CREATED=true`, and run the Cleanup block: it derives the cluster name from the directory, deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$STSLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig, and still finishes removing the directory when the cluster was already deleted before the session was lost. Do this only for a run directory you know this exercise created.

### Prediction Cards

Each card states a common misconception. Decide why it is wrong before you open the answer.

**Card A: A DaemonSet created on a five-node cluster stays at five pods when a compatible sixth node joins, until someone edits a replica field.** An operator watches a newly joined node become eligible for the logging agent and expects the existing pod count to remain fixed.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing eligible-node coverage with a fixed replica count. Next action: inspect the new node's labels, taints, and DaemonSet pod placement; a compatible sixth node raises `desiredNumberScheduled` and receives a pod, taking the count from five to six without any replica field.

</details>

**Card B: A DaemonSet ignores taints, so its pod appears on every node, including control-plane nodes.** An operator finds no logging pod on a control-plane node and assumes the controller has failed despite that node's scheduling restrictions.

<details>
<summary>Check your prediction</summary>

Failure layer: treating DaemonSet coverage as unconditional placement. Next action: compare the pod's tolerations with the node's taints; the controller adds tolerations for node conditions and `unschedulable`, not for `node-role.kubernetes.io/control-plane`, so add that toleration only when the node actually needs the agent.

</details>

**Card C: Deleting StatefulSet pod `web-1` creates the next ordinal and a fresh empty PVC, because members are interchangeable.** An operator deletes the middle database member during recovery and predicts that the controller will allocate a replacement identity and new storage.

<details>
<summary>Check your prediction</summary>

Failure layer: applying Deployment-style interchangeable identity to a StatefulSet. Next action: verify that the controller recreates ordinal `web-1` and mounts the existing claim `data-web-1`, then inspect that claim and its events if storage attachment stalls.

</details>

**Card D: Deleting the StatefulSet deletes the PVCs created from its volumeClaimTemplates, so no storage cleanup remains.** An operator removes the controller after a test and assumes its associated claims and stored data have also disappeared automatically.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing controller deletion with persistent claim deletion. Next action: list the PVCs and check `persistentVolumeClaimRetentionPolicy`; with the default `whenDeleted: Retain` the generated claims remain, so plan and verify any intentional storage cleanup separately.

</details>

## Sources

- [kubectl create](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) — client-side preview with `--dry-run=client`.
Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-03 against the kubernetes.io pages of that date (which served the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour was checked against the kind v0.33.0 release notes and source, and the image tags and digests against Docker Hub and registry.k8s.io, on the same date. The 1.38 Recreate change was checked on 2026-12-22 and the partition budget on 2026-12-26 against the v1.38.0 source tag and the 1.38 changelog. <!-- exam-version-literal: historical 1.35 1.37 1.38 -->

- [DaemonSet](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/) — pods on all or selected nodes, the `matchFields` node affinity on `metadata.name` the controller sets and the default scheduler binding the pod, the table of tolerations the controller adds (including `network-unavailable` only for host-network pods), and the example toleration for control plane nodes.
- [Perform a Rolling Update on a DaemonSet](https://kubernetes.io/docs/tasks/manage-daemon/update-daemon-set/) — `RollingUpdate` as the default with `maxUnavailable` 1, `maxSurge` 0 and `minReadySeconds` 0, `OnDelete`, and `kubectl rollout status ds/...`.
- [DaemonSet controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/daemon/daemon_controller.go) and [DaemonSet utilities, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/daemon/util/daemonset_util.go) — `nodeShouldRunDaemonPod` (template `nodeName`, node selector and required affinity, untolerated `NoSchedule` and `NoExecute` taints; only an untolerated `NoExecute` taint stops an existing pod; resources are not checked), the status counts, `AddOrUpdateDaemonPodTolerations`, and `ReplaceDaemonSetPodNodeNameNodeAffinity`. <!-- exam-version-literal: example 1.37 -->
- [apps/v1 defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go) — `SetDefaults_DaemonSet` (`RollingUpdate`, `maxUnavailable` 1, `maxSurge` 0, `revisionHistoryLimit` 10) and `SetDefaults_StatefulSet` (`OrderedReady`, `RollingUpdate` with `partition` 0 and, with `MaxUnavailableStatefulSet` on, `maxUnavailable` 1, both retention policies `Retain`, `replicas` 1). <!-- exam-version-literal: example 1.37 -->
- [StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — the limitations (you create the headless Service; claims are not deleted by default; the forced-rollback case), stable network IDs and the per-pod DNS name table, the `statefulset.kubernetes.io/pod-name` and `apps.kubernetes.io/pod-index` labels, start ordinals, `minReadySeconds`, the ordering guarantees, `OrderedReady` and `Parallel`, the update strategies including `Recreate` (alpha in the 1.37 documentation), partitions, `maxUnavailable` and its counting of every unavailable pod, and the claim retention policy. The page still says the `StatefulSetAutoDeletePVC` gate must be enabled; that gate no longer exists in the v1.37.0 source, and the field always works. <!-- exam-version-literal: example 1.37 -->
- [StatefulSet controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_control.go) and [StatefulSet utilities, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_utils.go) — pod `hostname` and `subdomain` from the pod name and `serviceName`, the two identity labels, the `<claim>-<set>-<ordinal>` claim name, the partitioned update from the highest ordinal down, and the `maxUnavailable` update path. <!-- exam-version-literal: example 1.37 -->
- [apps validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go), [field immutability, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/validation/objectmeta.go) and [field error format, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/field/errors.go) — `ValidateStatefulSetUpdate` refusing changes to `selector`, `volumeClaimTemplates`, `serviceName` and `podManagementPolicy` with `field is immutable`, rendered as `spec.<field>: Invalid value: "<value>": field is immutable`. The same function in [v1.36.0](https://github.com/kubernetes/kubernetes/blob/v1.36.0/pkg/apis/apps/validation/validation.go) still returned the single `spec: Forbidden: updates to statefulset spec for fields other than ...` message; [PR #138080](https://github.com/kubernetes/kubernetes/pull/138080) made the change for 1.37. <!-- exam-version-literal: example 1.36 1.37 --> <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.37.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and the [feature gate reference](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `MaxUnavailableStatefulSet` beta and on by default in 1.37, `StatefulSetRecreateStrategy` alpha and off in 1.37 (beta and on in 1.38, [#142956](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L360)), and no remaining gate for the claim retention policy, start ordinals, the pod index label, StatefulSet `minReadySeconds` or DaemonSet `maxSurge`. <!-- exam-version-literal: historical 1.37 1.38 --> <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `MaxUnavailableStatefulSet` promoted to beta and on by default (#133153, 1.35.0), turned off after a `Parallel` regression (#137926 in 1.35.4, #137904 in 1.36.0) and turned on again (#139466, 1.37); the alpha `Recreate` strategy (#137187, 1.37); `ServiceName`, `PodManagementPolicy` and the retention policy added to `kubectl describe statefulset` (#137547, 1.37); an `OnDelete` StatefulSet now updating `currentRevision` (#136833, 1.37); the DaemonSet controller deferring syncs on a stale cache (1.36). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [kubectl rollout status helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go), [kubectl wait, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/wait/wait.go) and [kubectl drain filters, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/drain/filters.go) — the DaemonSet and StatefulSet rollout messages (including `partitioned roll out complete` whenever a partition is set), `--for=create` combined with a condition, and `cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore)`. <!-- exam-version-literal: example 1.37 -->
- [StatefulSet API reference](https://kubernetes.io/docs/reference/kubernetes-api/apps/stateful-set-v1/) and [DaemonSet API reference](https://kubernetes.io/docs/reference/kubernetes-api/apps/daemon-set-v1/) — the spec and status fields the lesson and the lab read.
- [StatefulSet Basics](https://kubernetes.io/docs/tutorials/stateful-application/basic-stateful-set/) and [Force Delete StatefulSet Pods](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) — ordered creation, stable network identity and storage in practice, and why a StatefulSet should not use a grace period of `0`.
- [Service: headless Services](https://kubernetes.io/docs/concepts/services-networking/service/#headless-services) and [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — `clusterIP: None`, records for ready endpoints, `hostname` and `subdomain`, and `publishNotReadyAddresses`; consistent with the renewed [Module 3.3](../../part3-services-networking/module-3.3-dns/).
- [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — the `registry.k8s.io/e2e-test-images/agnhost:2.39` image the probe pod uses.
- [Taints and Tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [Assigning Pods to Nodes](https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/) and [Safely Drain a Node](https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/) — taint effects, node selectors and affinity, and draining with `--ignore-daemonsets`.
- [Admission Control: PodTolerationRestriction](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podtolerationrestriction) and [admission plugin defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go) — the namespace-default toleration plugin, and `DefaultOffAdmissionPlugins` leaving it out of the default-on set. <!-- exam-version-literal: example 1.37 -->
- [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) and [Storage Classes](https://kubernetes.io/docs/concepts/storage/storage-classes/) — claim binding, reclaim policies, and `WaitForFirstConsumer`.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". The [kind v0.33.0 storage manifest](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go) — the default `standard` StorageClass with `rancher.io/local-path`, `WaitForFirstConsumer` and `Delete`; the [kind v0.33.0 kubeadm init action](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go) — the control-plane taint removed only on single-node clusters.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Image snapshot, checked 2026-12-03: [nginx on Docker Hub](https://hub.docker.com/_/nginx) — `nginx:1.30.8` (stable branch) and `nginx:1.30.8-alpine`, with the [stable Alpine Dockerfile](https://github.com/nginx/docker-nginx/blob/master/stable/alpine/Dockerfile) built on the same `NGINX_VERSION`; [busybox on Docker Hub](https://hub.docker.com/_/busybox) — `busybox:1.38.0`; [Fluentd on Docker Hub](https://hub.docker.com/r/fluent/fluentd) — `v1.20.1-debian-1.3`; [node exporter on Docker Hub](https://hub.docker.com/r/prom/node-exporter) — `v1.13.1`; and the registry.k8s.io index digest of `e2e-test-images/agnhost:2.39`. The lab pins each image it runs by the index digest read from its registry on that date.

## Next Module

[Module 2.4: Jobs & CronJobs](../module-2.4-jobs-cronjobs/) - Next you will move from long-running controllers to batch and scheduled workloads, where completion, retry behavior, and time-based execution become the core design constraints.
