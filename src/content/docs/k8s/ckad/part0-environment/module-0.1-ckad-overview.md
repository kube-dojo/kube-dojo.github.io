---
revision_pending: false
title: "Module 0.1: CKAD Overview & Strategy"
slug: k8s/ckad/part0-environment/module-0.1-ckad-overview
sidebar:
  order: 1
lab:
  id: ckad-0.1-ckad-overview
  url: https://killercoda.com/kubedojo/scenario/ckad-0.1-ckad-overview
  duration: "25 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: About 30 minutes for this lesson and its local exercise, plus image downloads. The 25-minute Killercoda lab above is a separate drill on kubectl shortcuts and timed resource creation.
>
> **Prerequisites**: Basic Bash, YAML, Pods and Services. The tested local setup uses a private Linux machine with local Docker, Bash 5, GNU coreutils, kind v0.33.0 and kubectl v1.37. <!-- exam-version-literal: example 1.37 -->

---

**A client gets a refused connection from the orders Service. Both Pods are ready. Would you restart them or check where the Service sends traffic?**

<details>
<summary>Compare your first step</summary>

Check the destination first. Suppose the Pods pass an HTTP check on port 80, but the Service forwards to 8080. Restarting healthy Pods leaves that mismatch in place.

</details>

## Learning Outcomes

- Build a study plan from the domain weights and adjust it after a practice run.
- Choose the right host, context and namespace for a task.
- Choose workloads and probes for a web app and its scheduled check.
- Trace a request from a client through a Service to a configured Pod and verify a repair.

## Why This Module Matters

The [Certified Kubernetes Application Developer (CKAD) curriculum](https://github.com/cncf/curriculum/blob/main/ckad/README.md) asks you to build, configure, expose and troubleshoot applications on Kubernetes. The [administrator exam (CKA)](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) focuses on operating the cluster. Even if you know how to keep a node healthy, you still need to show what a client can get from the app on it.

The orders example brings those application skills together. You'll put a configuration value on a web page, reproduce the refusal and prove the repair from another namespace. Plan your study around outcomes like that one.

## How to spend ten study hours

Start with the [CNCF domain weights](https://github.com/cncf/curriculum/blob/main/ckad/README.md#domains--weighting). For example, 10 hours × 25% gives 2½ hours for environment, configuration and security. Each 20% domain gets 2 hours and 15% gets 1½ hours. That adds up to 2½ + 3 × 2 + 1½ = 10 hours.

| CKAD domain | Weight | Practice idea |
| --- | ---: | --- |
| Application Environment, Configuration and Security | 25% | Give a Pod a ServiceAccount, set resource limits and read a ConfigMap and a Secret. |
| Application Design and Build | 20% | Build an image and share a volume between a setup step and a web server. |
| Application Deployment | 20% | Roll out a change, then deploy a package with Helm or customize a manifest with Kustomize. |
| Services and Networking | 20% | Test access across namespaces and trace a failed connection through a Service and any NetworkPolicies. |
| Application Observability and Maintenance | 15% | Investigate a failed probe using container logs and Pod events. |

**Try adjusting the plan.** You finished the rollout quickly, but kept guessing at probe settings. Where could you find another half hour for diagnosis?

<details>
<summary>One way to rebalance the hours</summary>

Move half an hour from deployment to observability. You now have 1½ hours for deployment and 2 for observability. Keep a rollout in the next practice session and deliberately break a probe during it. That way you still practise both skills.

</details>

The hours are study advice. A domain's weight doesn't tell you how many minutes to spend on an exam task.

## What happens on exam day

The [Linux Foundation instructions](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) give you **two hours for 15–20 performance-based tasks**. The [FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) lists a **66%** passing score and **Kubernetes v{{exam-version ckad}}** for CKAD. Recheck the version before your sitting.

Run the PSI system check linked in the [Linux Foundation system requirements](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad#system-requirements-to-take-the-exam) on the computer you'll use. You need one active monitor, a movable webcam, a microphone, reliable internet and permission to install the PSI Secure Browser. You can't take the exam from a virtual machine.

On the [remote desktop](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams), use Firefox for the [permitted resources](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad). For CKAD these include the Kubernetes documentation and blog, Helm documentation and links in the task's Quick Reference box. You can search inside the Kubernetes docs. Don't open external search results. The separate Gateway API documentation allowance applies to CKA only.

1. **Find the host.** From `base`, use the SSH command in the task's infobox. The designated host has the exam tools, including kubectl. Changing a Kubernetes context on `base` won't get you there.
2. **Find the target.** Read any context and namespace instructions. A context selects a cluster, a user and optionally a namespace. An explicit namespace on a request overrides the context's namespace. Check the namespace in any manifest too.
3. **Prove the requested result.** If the task says the web app must serve a value from a ConfigMap, reading the ConfigMap proves only that the value is stored. Fetch the page as a client.
4. **Return to base.** End the SSH session before connecting to another host. Nested SSH isn't supported.

Your context defaults to `checks`. The task asks for a ConfigMap in `shop`. If you specify `-n shop` when creating it, where should you look for it, and which namespace will the next command use?

<details>
<summary>Check your target choice</summary>

Look in `shop`. The flag applies to one request, so the next namespaced request without a namespace still defaults to `checks`. Confirm the active context, then read the ConfigMap by name with the same explicit flag. You'll practise both checks below.

</details>

**Try three passes in practice.** Finish tasks you can verify quickly, revisit the ones that need investigation, then reserve a final pass for checks. If you're repeating the same edit without learning anything, note the last observation and move on. When you return, start with a test that could rule out a cause.

## Choose a workload and a health check

For the orders app, a [Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) maintains replicas of the web server. Within each Pod, a regular [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) can write the page to a shared volume. It must finish successfully before the web server starts.

For a helper that keeps forwarding logs while the server runs, use a [native sidecar](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/). It goes in `initContainers` with its own `restartPolicy: Always`. Startup can proceed once the sidecar has started, including passing its startup probe if configured. That alone doesn't establish readiness. A sidecar's readiness probe also counts toward Pod readiness.

For a **one-off request**, use a [Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) that runs to completion. For an **hourly request**, use a [CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) to schedule Jobs. A Job can retry work and a scheduled run can be missed or duplicated. Make repeated requests safe.

To test a schedule's workload now, you can [create a Job from the CronJob's template](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/). This tests what runs. Check the schedule separately to verify when it should run.

Choose a [probe](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) by deciding what should happen when it fails.

| Situation | Decision |
| --- | --- |
| The app takes a while to boot. | A startup probe holds off liveness and readiness checks for that container until it succeeds. Allow for slow starts when choosing the period and failure threshold. |
| The app is temporarily unable to serve requests. | When readiness failures reach the threshold, the Pod becomes unready. Ordinary Services stop routing new traffic to it as updates propagate. The probe leaves the container running. |
| The app is stuck and restarting it would help. | After enough consecutive liveness failures, the kubelet kills the container. The same applies to startup failures at their threshold. Restarts follow the applicable restart policy. |

For a temporary database outage, failing readiness can keep requests away while the app recovers. Making database availability a liveness test could repeatedly restart every replica without fixing the database.

**Did you know a Pod can still have an address in an [EndpointSlice](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) while it's unready?** An EndpointSlice groups destinations for a Service. Look at each address's `conditions.ready` flag as well as the port. For ordinary Pod-backed Services, a ready endpoint represents a ready, non-terminating Pod. A Service with `publishNotReadyAddresses` enabled is an exception.

## Common Mistakes

| Observation | What to check before changing anything |
| --- | --- |
| The current context shows a blank namespace. | With no other namespace specified, namespaced operations normally use `default`. Check the original request and manifest to learn where a particular object went. |
| A Pod you just created isn't listed. | Confirm the host, context, namespace and filters. Look for deletion or replacement too. A successful creation doesn't guarantee the Pod still exists. |
| An EndpointSlice has no addresses. | Inspect **all** slices for the Service. For a selector-based Service, compare the selector to labels on Pods in its namespace, check their IPs and allow for controller updates. |
| The endpoints are ready but a request fails. | Compare the Service's backend port with the app's listener. Then check name resolution, traffic policies and the client error. Readiness alone doesn't test the route. |

## Quiz

<details>
<summary>Your next task names a different host and the same namespace. Can you stay in your current SSH session?</summary>

Return to `base` and follow the new infobox. Two clusters can both have a namespace called `shop`. The namespace alone can't identify the target.

</details>

<details>
<summary>You have six study hours. How much goes to Services and Networking if you follow the weights? What might justify changing it?</summary>

Six hours is 360 minutes. At 20% that's 72 minutes. If you already diagnose routing errors reliably but struggle to set resource requests, transfer some of that time to environment and configuration.

</details>

<details>
<summary>Events show liveness failures killing a container while it loads data. After loading, it can recover from a brief upstream outage on its own. Which checks would you change?</summary>

Give loading its own startup check with enough time for measured slow boots. Use readiness to signal when the app can't serve during an outage. Keep liveness for failures a restart can resolve.

</details>

<details>
<summary>A report must run each night. Its helper must stay up while it runs, and the report must finish even if the helper keeps running. What fits?</summary>

Use a CronJob whose Job template includes a native sidecar. A native sidecar doesn't keep the Job from completing once its main work succeeds. A regular init container that never exits would prevent the report from starting.

</details>

## Hands-On Exercise

Build the orders app, break its traffic path and check it on a schedule. Use one **fresh, dedicated Bash session** from setup through cleanup. This is local practice. On the exam, use the hosts provided.

### Setup

<details>
<summary>Create a private kind cluster and record its identity</summary>

Use a local Docker context backed by a Unix socket on a machine you control. Keep the engine, context and lab files unchanged while you work. Don't run other cluster management commands concurrently. The checks below and kind's actions are separate operations.

This block creates a private directory under your home directory. Keep the printed name and path. The file inside contains cluster credentials. Setup replaces any inherited `KUBECONFIG` in this shell and checks where an ordinary kubectl command goes. On Linux a colon separates paths in that variable, so setup refuses a home path containing one. The task commands also name the file explicitly. Bash's `${ckad_cfg:?}` stops them if setup hasn't set the variable.

```bash
ckad_local() {
  local endpoint
  [[ -z ${DOCKER_HOST-} ]] || return 1
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix:///* ]]
}

ckad_nodes() {
  docker ps -a --no-trunc --filter "label=io.x-k8s.kind.cluster=$ckad_name" \
    --format '{{.ID}} {{.Names}}'
}

ckad_files() {
  [[ -d $ckad_dir && ! -L $ckad_dir && -f $ckad_dir/config && ! -L $ckad_dir/config ]] || return 1
  stat -c '%d:%i' "$ckad_dir" "$ckad_dir/config" || return 1
  sha256sum "$ckad_dir/config"
}

ckad_setup() {
  local suffix clusters existing taken current
  [[ ! ${ckad_dir+x} && ! ${ckad_cfg+x} ]] || { echo 'Setup already attempted'; return 1; }
  ckad_local || { echo 'Check your local Docker context'; return 1; }
  ckad_id=$(docker info --format '{{.ID}}') && [[ -n $ckad_id ]] || return 1
  [[ $HOME == /* && $HOME != *:* ]] || { echo 'Use an absolute home path without colons'; return 1; }
  ckad_dir=$(mktemp -d "$HOME/ckad01.XXXXXXXXXX") || return 1
  export KUBECONFIG="$ckad_dir/config" || return 1
  [[ $KUBECONFIG == "$ckad_dir/config" ]] || return 1
  suffix=${ckad_dir##*.}
  ckad_name=ckad01-${suffix,,}
  readonly ckad_id ckad_dir ckad_name
  printf 'Cluster %s in %s\n' "$ckad_name" "$ckad_dir"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  taken=$(docker ps -aq --filter "name=$ckad_name-control-plane") || return 1
  [[ -z $taken ]] || { echo 'Container name in use'; return 1; }
  while read -r existing; do
    [[ $existing != "$ckad_name" ]] || { echo 'Cluster name in use'; return 1; }
  done <<< "$clusters"
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --retain \
    --name "$ckad_name" --kubeconfig "$ckad_dir/config" --wait 3m \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  current=$(docker info --format '{{.ID}}') && [[ $current == "$ckad_id" ]] || return 1
  ckad_node=$(ckad_nodes) || return 1
  [[ $ckad_node =~ ^[0-9a-f]{64}" $ckad_name-control-plane"$ ]] || return 1
  ckad_stamp=$(ckad_files) || return 1
  readonly ckad_node ckad_stamp
  kubectl --kubeconfig "$ckad_dir/config" wait --for=condition=Ready \
    "node/$ckad_name-control-plane" --timeout=120s || return 1
  current=$(kubectl --kubeconfig "$ckad_dir/config" config current-context) || return 1
  [[ $current == "kind-$ckad_name" ]] || return 1
  current=$(kubectl config current-context) || return 1
  [[ $current == "kind-$ckad_name" ]] || { echo 'Unexpected default context'; return 1; }
  printf 'Private config %s\n' "$KUBECONFIG"
  echo "$current"
  readonly ckad_cfg="$ckad_dir/config"
  echo 'Lab ready'
}
ckad_setup
```

Look for the node's `condition met`, the private config path under the printed directory, the context `kind-` followed by the printed cluster name, and **Lab ready**. A repeat, a name collision or an unreadable inventory must stop setup. Leave existing clusters alone. The retain option prevents kind's automatic rollback on a creation failure, so an interrupted run may leave a node. Use Cleanup only if the original identity was recorded. Otherwise keep the output and inspect the engine and creation records before deciding what belongs to you. Never delete by name alone.

</details>

**Stop if setup failed or you didn't see Lab ready.** Work in the same shell. Use `-n` on each namespaced command. Leave the context and kubeconfig unchanged, including the default namespace. Cleanup refuses a modified file.

Try each task before opening its solution. If you already created an object, skip its creation step and go to the check. For a fresh attempt, finish Cleanup and start a new Bash session.

### 1. Prepare the value and the client

Create namespaces `shop` and `checks`. In `shop`, preview a ConfigMap named `orders` with `MODE=practice`, then create it. In `checks`, start a BusyBox Pod named `client` that will stay available during the exercise.

<details>
<summary>Hint</summary>

Which options let the client print a manifest without storing it? What two fields would tell you the preview has the right destination and value?

</details>

<details>
<summary>Solution</summary>

Use a client-side dry run to see the YAML before sending a create request. Check the data and namespace in the preview.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" create namespace shop
kubectl --kubeconfig "${ckad_cfg:?}" create namespace checks
kubectl --kubeconfig "${ckad_cfg:?}" -n shop create configmap orders \
  --from-literal=MODE=practice --dry-run=client -o yaml
```

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop create configmap orders --from-literal=MODE=practice
kubectl --kubeconfig "${ckad_cfg:?}" -n checks run client --image=busybox:1.36 \
  --restart=Never -- sleep 3600
kubectl --kubeconfig "${ckad_cfg:?}" -n checks wait --for=condition=Ready pod/client --timeout=120s
```

</details>

**Check** the stored value and client.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop get configmap orders -o jsonpath='{.data.MODE}{"\n"}'
kubectl --kubeconfig "${ckad_cfg:?}" -n checks get pod client
```

Expect `practice` and `client` at `1/1 Running`. A blank value calls for checking the key and its case. If the client stays pending, inspect its events for scheduling or image pull errors. The client exits after an hour.

### 2. Serve the value

In `shop`, run two nginx replicas in a Deployment called `orders`. Have a setup container turn `MODE` into a page containing `orders practice`. Test readiness with an HTTP request to `/` on port 80. Expose the app through a Service named `orders` on port 80 and fetch the page from `client`.

<details>
<summary>Hint</summary>

The process that builds the page will have exited by the time nginx reads it. Where can both containers see the same file?

</details>

<details>
<summary>Solution</summary>

The two mounts give the same Pod-local volume different paths. The quoted here-document leaves `$MODE` for the setup container's shell to expand. The manifest goes straight to kubectl.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop create -f - <<'YAML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  replicas: 2
  selector:
    matchLabels: {app: orders}
  template:
    metadata:
      labels: {app: orders}
    spec:
      initContainers:
      - name: render
        image: busybox:1.36
        envFrom:
        - configMapRef: {name: orders}
        command: ["sh", "-c", "echo orders $MODE > /page/index.html"]
        volumeMounts:
        - {name: site, mountPath: /page}
      containers:
      - name: web
        image: nginx:1.30
        readinessProbe:
          httpGet: {path: /, port: 80}
          periodSeconds: 5
        volumeMounts:
        - {name: site, mountPath: /usr/share/nginx/html}
      volumes:
      - name: site
        emptyDir: {}
YAML
kubectl --kubeconfig "${ckad_cfg:?}" -n shop rollout status deployment/orders --timeout=120s
kubectl --kubeconfig "${ckad_cfg:?}" -n shop expose deployment orders --port=80 --target-port=80
```

</details>

**Check** both the replicas and the response. The client's short lookup for `orders` would start in `checks`. The [namespace-qualified name](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) directs it to `shop`.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop get deployment orders
kubectl --kubeconfig "${ckad_cfg:?}" -n checks exec client -- wget -T 3 -qO- http://orders.shop
```

Wait for `2/2` and `orders practice` before proceeding. Service discovery and forwarding can take time to catch up. Retry the check if necessary. A stock nginx page suggests checking the volume mounts. If you see only `orders`, check the environment source. Changing the ConfigMap won't rewrite an already rendered file.

### 3. Diagnose a refusal

Introduce one fault. Keep the Service port at 80 but change its numeric destination to 8080.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop patch service orders --type=json \
  -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":8080}]'
```

Will changing the Service affect the Pods' readiness? Make a prediction, then check the destination port and readiness flags for each slice and repeat the same request.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop get endpointslices -l kubernetes.io/service-name=orders \
  -o jsonpath='{range .items[*]}{.ports[0].port}{" "}{.endpoints[*].conditions.ready}{"\n"}{end}'
kubectl --kubeconfig "${ckad_cfg:?}" -n checks exec client -- wget -T 3 -qO- http://orders.shop
```

In this cluster expect **`8080 true true` and a failed request with `Connection refused`**. If you still see port 80 or a successful response, repeat the check as the controller and proxy catch up. A DNS error or a timeout is a different result. Recheck the client, name and working baseline before attributing it to the port.

Repair access without changing the Deployment or the client's URL. Explain why the two readiness flags stayed true.

<details>
<summary>Hint</summary>

Which part of the request path does the kubelet skip when it checks the Pod directly?

</details>

<details>
<summary>Explanation and solution</summary>

The probe still reaches nginx on the Pod's port 80. For this Service the controller [derives readiness](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L48) from Pod readiness and termination state. It [copies the numeric target port](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L404-L405) without testing the listener. Traffic sent to Service port 80 now goes to the wrong port on the selected Pod.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop patch service orders --type=json \
  -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
```

</details>

**Check** the route again after the repair.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n shop get endpointslices -l kubernetes.io/service-name=orders \
  -o jsonpath='{range .items[*]}{.ports[0].port}{" "}{.endpoints[*].conditions.ready}{"\n"}{end}'
kubectl --kubeconfig "${ckad_cfg:?}" -n checks exec client -- wget -T 3 -qO- http://orders.shop
```

Look for **`80 true true` and `orders practice`**. If the slice stays on 8080, check that you changed the intended Service. If it shows 80 but traffic still fails, retry the request and compare the new error with the baseline.

### 4. Check the app hourly

In `checks`, create a CronJob named `hourly` that makes a BusyBox request to the same URL at the start of each hour. Test its template now with a Job named `sample` in `checks`.

<details>
<summary>Hint</summary>

How could you avoid maintaining two copies of the request? What evidence would distinguish a successful download from a process that printed the wrong page?

</details>

<details>
<summary>Solution</summary>

The five schedule fields begin with minute and hour. Zero in the first field and a wildcard in the second select minute zero of every hour. The `--` separates kubectl options from the container command. Use the CronJob as the source for a separate, immediate Job.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n checks create cronjob hourly --image=busybox:1.36 \
  --schedule='0 * * * *' -- wget -T 3 -qO- http://orders.shop
kubectl --kubeconfig "${ckad_cfg:?}" -n checks create job sample --from=cronjob/hourly
kubectl --kubeconfig "${ckad_cfg:?}" -n checks wait --for=condition=Complete job/sample --timeout=120s
```

</details>

**Check** the schedule and the response independently.

```bash
kubectl --kubeconfig "${ckad_cfg:?}" -n checks get cronjob hourly \
  -o jsonpath='{.spec.schedule}{" suspended="}{.spec.suspend}{"\n"}'
kubectl --kubeconfig "${ckad_cfg:?}" -n checks logs job/sample
```

Expect `0 * * * * suspended=false` and `orders practice`. If you see `suspended=true`, the immediate Job can still succeed while future scheduled starts are suspended. A timeout only means you didn't observe completion within the wait. Inspect the Job and its Pods before concluding that it failed.

### Cleanup

<details>
<summary>Remove only this run's cluster and keep your directory</summary>

Use the original Bash session. Cleanup checks the Docker engine, the full set of containers labelled for this cluster, and the original directory and kubeconfig. It uses absolute paths even if you've changed directories. **This deletes all Kubernetes resources on the disposable cluster.** Save any work you want to keep outside the cluster first.

```bash
ckad_cleanup() {
  local current nodes stamp
  [[ -n ${ckad_stamp-} && -n ${ckad_node-} && -n ${ckad_id-} ]] || {
    echo 'Missing setup identity. Stop and check the original session.'
    return 1
  }
  ckad_local || { echo 'Check your local Docker context'; return 1; }
  if ! current=$(docker info --format '{{.ID}}') || [[ $current != "$ckad_id" ]]; then
    echo 'Cannot confirm the original Docker engine'
    return 1
  fi
  nodes=$(ckad_nodes) && [[ $nodes == "$ckad_node" ]] || { echo 'Cannot confirm the original node'; return 1; }
  stamp=$(ckad_files) && [[ $stamp == "$ckad_stamp" ]] || { echo 'Check the directory and config'; return 1; }
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster \
    --name "$ckad_name" --kubeconfig "$ckad_dir/config" || return 1
  nodes=$(ckad_nodes) && [[ -z $nodes ]] || return 1
  printf 'Cluster removed. Kept %s\n' "$ckad_dir"
}
ckad_cleanup
```

Look for **Cluster removed** and the path you recorded. Kind updates its kubeconfig. The folder and your own files stay in place. Close the dedicated shell after success. You can remove the practice folder yourself once you've saved everything you need.

If cleanup stops, keep the directory private and investigate. Even saving a default namespace can change the kubeconfig's contents or replace the file. Cleanup can no longer verify the original file, so it leaves the cluster alone. Don't substitute a new ID or delete a cluster just because its name matches.

</details>

Before the next drill, write down the first check that surprised you and move some study time to that skill.

## Sources

- Linux Foundation [CKAD FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks), [exam instructions](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad), [exam desktop](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams) and [allowed resources](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad)
- CNCF [CKAD curriculum and weights](https://github.com/cncf/curriculum/blob/main/ckad/README.md)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/), [v0.33.0 node images](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [Docker node selection](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/provider.go#L113-L132) and [Docker container filters](https://docs.docker.com/reference/cli/docker/container/ls/)
- Versioned Kubernetes references for the tested cluster — [kubectl commands](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/), [kubeconfig](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/) and [namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/)
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/), [Pod lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) and [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)

## Next Module

[Module 0.2: Developer Workflow](../module-0.2-developer-workflow/) covers faster ways to generate, edit and verify manifests.
