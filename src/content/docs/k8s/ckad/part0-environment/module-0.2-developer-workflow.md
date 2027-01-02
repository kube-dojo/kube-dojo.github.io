---
citations_verified: true
title: "Module 0.2: Developer Workflow"
slug: k8s/ckad/part0-environment/module-0.2-developer-workflow
sidebar:
  order: 2
lab:
  id: ckad-0.2-developer-workflow
  url: https://killercoda.com/kubedojo/scenario/ckad-0.2-developer-workflow
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Repeatable `kubectl` workflow for CKAD speed and accuracy
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 0.1 (CKAD Overview)](/k8s/ckad/part0-environment/module-0.1-ckad-overview/), basic shell comfort, and enough Kubernetes vocabulary to recognize Pods, Deployments, Services, Jobs, ConfigMaps, Secrets, and namespaces. For the hands-on exercise, have Docker (or another running container provider), `kind`, `kubectl`, and Bash ready; Setup creates its own isolated Kubernetes {{exam-version ckad}} practice cluster.

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** a repeatable `kubectl` workflow that turns exam prompts into generated YAML, small edits, applied resources, and verified outcomes without wasting time.
- **Debug** common developer-resource failures using `kubectl describe`, `kubectl logs`, `kubectl exec`, events, EndpointSlices, JSONPath, and namespace checks.
- **Compare** imperative commands, generated manifests, and direct YAML authoring so you can choose the fastest reliable path for each CKAD task.
- **Evaluate** whether a resource was created in the right namespace, with the right container command, exposed through the right Service, and cleaned up after testing.
- **Implement** Deployment, Service, multi-container Pod, ConfigMap, Secret, Job, CronJob, and in-cluster connectivity checks on a dedicated Kubernetes {{exam-version ckad}} practice cluster.

---

## Why This Module Matters

A developer fails an on-call handoff because the Deployment was right, the Service was right, and the terminal history looked convincing — yet every object landed in the previous namespace. The team loses its first ten minutes checking application logs, network policies, and image tags while the real failure sits in plain sight: the workflow never forced the developer to prove where they were working before creating resources.

CKAD has the same shape. The exam runs on Kubernetes {{exam-version ckad}} and rarely asks you to recite a definition. It asks you to turn a scenario into a working Kubernetes object while the clock is moving. Knowledge matters, but workflow decides whether that knowledge reaches the cluster accurately. A strong workflow makes the right move the easy move: check context and namespace, generate a manifest, edit the smallest safe surface, validate and apply it, prove behavior from inside the cluster, and leave no stray test objects behind.

This module treats `kubectl` as a developer workbench, not a command encyclopedia. The goal is not to type the fewest characters once. The goal is to finish every task with a low error rate, because speed without verification is just a faster way to lose points.

> **The Workshop Bench Analogy**
>
> A careful craftsperson does not throw every tool onto the bench and hope the right one surfaces. The measuring tape, square, pencil, saw, and clamps each have a fixed place because repeated work stays accurate when the sequence is deliberate. Your CKAD workflow should feel the same: check namespace, choose imperative or dry-run YAML, edit cleanly, apply, verify behavior, and clean up temporary probes.

---

## Core Workflow: Read, Decide, Build, Prove

Every CKAD task starts before you type a command. A prompt normally names a namespace, a resource kind, an object name, an image, ports or configuration inputs, command behavior, and a verification condition. If you start typing at the first noun you recognize, you risk solving half the prompt in the wrong namespace. Pause long enough to classify the task first.

```text
+---------------------+      +----------------------+      +-------------------+
| Read exam prompt    | ---> | Classify resource    | ---> | Choose creation   |
| namespace, name,    |      | Pod, Deployment,     |      | imperative, dry   |
| image, ports, data  |      | Service, Job, etc.   |      | run, or YAML      |
+---------------------+      +----------------------+      +-------------------+
          |                              |                            |
          v                              v                            v
+---------------------+      +----------------------+      +-------------------+
| Set namespace       | ---> | Generate or edit     | ---> | Apply, inspect,   |
| or pass -n every    |      | the smallest safe    |      | test, and clean   |
| time deliberately   |      | manifest surface     |      | up test objects   |
+---------------------+      +----------------------+      +-------------------+
```

The first decision is whether one imperative command matches the full shape of the prompt:

- **Use an imperative command directly** when the prompt and the command have the same shape: a simple Pod, a basic Deployment, exposing an existing Deployment, a Job or CronJob with a straightforward command, or a ConfigMap/Secret from literals.
- **Generate YAML with `--dry-run=client -o yaml`, then edit** whenever the prompt adds structure inside `spec`: a second container, shared volumes, probes, `envFrom`, resource limits, or a `securityContext`. The point of dry-run generation is not avoiding YAML; it is avoiding blank-page YAML while keeping full control of the final manifest.
- **Write YAML directly** only when a short manifest is faster than flags or you are adapting a small pattern you know cold.

| Task Pattern | Best Starting Point | Why This Works | Verification Command |
|--------------|--------------------|----------------|----------------------|
| Simple one-container Pod | `kubectl run` directly | Flags map one-to-one to the requested object | `kubectl get pod NAME -o wide` |
| Deployment with replicas | `kubectl create deploy` | Selector and template labels are paired automatically | `kubectl rollout status deploy/NAME` |
| Service for an existing Deployment | `kubectl expose deploy` | Selector is copied from the Deployment's labels | `kubectl get endpointslices -l kubernetes.io/service-name=NAME` |
| Multi-container Pod | `kubectl run ... --dry-run=client -o yaml`, then edit | Imperative flags cannot express multiple containers | `kubectl get pod NAME -o jsonpath='{.spec.containers[*].name}'` |
| Job or CronJob with command | `kubectl create job` or `kubectl create cronjob` | The `--` separator makes the container command explicit | `kubectl wait --for=condition=complete job/NAME` |
| ConfigMap or Secret from literals | `kubectl create cm` or `kubectl create secret generic` | Avoids YAML quoting and base64 encoding mistakes | `kubectl get cm NAME -o yaml` |
| Probe, volume, `envFrom`, `securityContext` | Dry-run YAML, then edit | Nested container fields are safer to place in a file | `kubectl describe pod` and `kubectl exec` |

> **Active learning prompt**: Compare two tasks: (A) "Create a Pod named `probe-demo` with image `nginx:1.27-alpine`," and (B) "Create a Deployment named `web` with two replicas and an HTTP readiness probe on `/`." Which task should stay imperative, and which should switch to dry-run YAML?

Task A is a clean one-command imperative creation, followed by a quick check that the Pod is `Ready` and running the requested image. Task B should switch immediately to `--dry-run=client -o yaml`: letting `kubectl create deploy` build the selector and Pod template labels, then adding `readinessProbe` inside the container spec, is faster and safer than hunting for flags that do not exist.

---

## Exam Environment and Shell Setup

Know what the exam desktop already provides so you do not waste minutes reconfiguring your shell. In the PSI remote desktop, you land on `base` and connect to each task's designated host using the SSH command in the question box. According to the [Linux Foundation exam instructions](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad), `kubectl`, its `k` alias, Bash completion, `yq`, `curl`, `wget`, and `man` are preinstalled on the task hosts — and absent from `base`. Finish and verify on the task host, then run `exit` to return to `base`. Never nest SSH sessions.

The [exam desktop](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams) provides VSCodium (with an integrated terminal; extensions cannot be installed), a separate terminal emulator, and Firefox for [permitted documentation](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad) such as `kubernetes.io/docs`, the Kubernetes blog, and Helm docs.

### Keep Shortcuts Small and Verifiable

Aliases help only when they shorten commands you already know in full. On your local practice machine, the two highest-value shortcuts are `k` and a dry-run variable:

```bash
alias k='kubectl'
export kdr='--dry-run=client -o yaml'
```

Because `kdr` is a shell variable, an unquoted `$kdr` expands into two arguments (`--dry-run=client` and `-o yaml`). On an exam host, `kdr` is not set by default unless you export it; if it is missing, nothing about Kubernetes breaks — simply type `--dry-run=client -o yaml` in full.

For local Bash completion (task hosts already configure this), load completion and bind it to `k` ([kubectl Bash completion](https://v1-37.docs.kubernetes.io/docs/tasks/tools/included/optional-kubectl-configs-bash-linux/)):

```bash
source <(kubectl completion bash)
complete -o default -F __start_kubectl k
```

In Zsh (5.2+), `source <(kubectl completion zsh)` handles `alias k=kubectl` natively without an extra `compdef` line ([kubectl Zsh completion](https://v1-37.docs.kubernetes.io/docs/tasks/tools/included/optional-kubectl-configs-zsh/)).

If you edit YAML in Vim on a task host, a four-line `~/.vimrc` keeps two-space indentation consistent:

```vim
set tabstop=2
set shiftwidth=2
set expandtab
set autoindent
```

Even without custom Vim config, knowing `yy` (copy line), `p` (paste), `dd` (delete line), `>>` / `<<` (indent/unindent), `/pattern` (search), and `:wq` (save and quit) is enough to duplicate a container block cleanly without fighting indentation.

### Know What `--` Does in `kubectl` Commands

A common source of subtle bugs is assuming `--` means the same thing in every `kubectl` subcommand. The `--` separator always marks the end of `kubectl` flags, but what follows it lands in a different Pod spec field depending on the subcommand:

- In [`kubectl create job`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/) and [`kubectl create cronjob`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_cronjob/), words after `--` populate the container's `command` field directly.
- In [`kubectl run`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), words after `--` populate `args` by default (overriding the image's `CMD` but keeping its `ENTRYPOINT`). Add `--command` before `--` when you want those words to override `command` (`ENTRYPOINT`) instead.

```bash
# Sets container command directly on a Job:
kubectl create job once --image=busybox:1.36 -- sh -c 'echo complete'

# Sets container args on a Pod (works on busybox because busybox has no ENTRYPOINT):
kubectl run quick --image=busybox:1.36 --restart=Never -- echo done

# Overrides container command (ENTRYPOINT) explicitly on a Pod:
kubectl run explicit --image=busybox:1.36 --restart=Never --command -- sh -c 'echo done'
```

---

## Namespace First: Build Where You Mean To

Namespace mistakes hurt because every command exits `0`. You create the Deployment, expose it, and verify it, while the grader looks in another namespace. Make checking the namespace the first command on every task host.

There are two safe habits ([Share a Cluster with Namespaces](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/)):

1. **Switch the context's default namespace** when a task requires many commands in one namespace:
   ```bash
   kubectl config set-context --current --namespace=inventory
   kubectl config view --minify -o jsonpath='{.contexts[0].context.namespace}{"\n"}'
   ```
   If the `jsonpath` line prints nothing, the context has no namespace set, which means `kubectl` targets `default`.
2. **Pass `-n <namespace>` on every command** when a task touches only a few objects or spans multiple namespaces. This avoids forgetting to switch back afterward.

Pick one style per task and verify with the same namespace. If you suspect an object landed in the wrong namespace, search cluster-wide with a field selector instead of guessing:

```bash
kubectl get svc -A --field-selector metadata.name=api
```

Recreating a small resource in the right namespace is usually faster and cleaner than exporting live YAML and stripping server-managed fields (`uid`, `resourceVersion`, `clusterIP`).

> **Warning — Destructive deletions cannot be undone**
>
> Deleting a namespace (`kubectl delete namespace <name>`) deletes every workload, ConfigMap, Secret, and PersistentVolumeClaim inside it, and `kind delete cluster` destroys an entire practice cluster. Before running any `delete namespace` or `delete cluster` command outside an isolated practice terminal, verify `kubectl config current-context` and `echo "$KUBECONFIG"` so you never target a shared or production cluster by mistake.

---

## Generating and Editing YAML Safely

Client dry-run (`--dry-run=client -o yaml`) lets `kubectl` build valid `apiVersion`, `kind`, `metadata`, and label pairings without touching the cluster ([`kubectl run`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), [`kubectl create deployment`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)):

```bash
kubectl run web --image=nginx:1.27-alpine --dry-run=client -o yaml > pod.yaml
kubectl create deployment api --image=nginx:1.27-alpine --replicas=2 --dry-run=client -o yaml > deploy.yaml
kubectl create job backup --image=busybox:1.36 --dry-run=client -o yaml -- sh -c 'echo done' > job.yaml
kubectl create cronjob hourly --image=busybox:1.36 --schedule="0 * * * *" --dry-run=client -o yaml -- date > cronjob.yaml
```

Watch one subtle difference when generating a **Service**:

- [`kubectl expose deployment api --port=80 --target-port=80 --dry-run=client -o yaml`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/) looks up the live Deployment `api` on the API server so it can copy its selector automatically. It requires the target Deployment (or Pod) to exist in the cluster first.
- [`kubectl create service clusterip api --tcp=80:80 --dry-run=client -o yaml`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) works completely offline without a live Deployment, sets `selector: { app: api }` by default, and accepts no `--selector` flag. If your Pods use different labels, edit `spec.selector` in the generated file (or pipe through `kubectl set selector --local -f - 'tier=backend' -o yaml`).

### Let `kubectl explain` Place Nested Fields for You

Most YAML failures are not conceptual misunderstandings — they are valid fields indented at the wrong level. Instead of guessing, ask the API server's live OpenAPI schema with `kubectl explain`:

```bash
kubectl explain pod.spec.volumes
kubectl explain pod.spec.containers.volumeMounts
kubectl explain pod.spec.containers.envFrom.configMapRef
kubectl explain deployment.spec.template.spec.containers.readinessProbe
```

Two level rules cause the majority of CKAD YAML errors ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)):

1. **`volumes` belongs under `pod.spec`** (storage shared by the Pod), whereas **`volumeMounts` belongs under each container** (where that specific container sees the volume).
2. **`env` and `envFrom` belong under each container**, because environment variables are injected into one container process, not the Pod as a whole.

When adding a sidecar container to a generated Pod manifest, copy the first container block so `- name:` aligns cleanly, then add the shared volume under `spec.volumes` and mount it in both containers:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: webapp
spec:
  volumes:
  - name: shared
    emptyDir: {}
  containers:
  - name: web
    image: nginx:1.27-alpine
    volumeMounts:
    - name: shared
      mountPath: /usr/share/nginx/html
  - name: content
    image: busybox:1.36
    command: ["sh", "-c", "echo 'hello from sidecar' > /work/index.html; echo 'content ready'; sleep 3600"]
    volumeMounts:
    - name: shared
      mountPath: /work
```

Notice why this pattern works cleanly: `content` writes `/work/index.html` into the shared `emptyDir`, and `web` immediately serves that file from `/usr/share/nginx/html` with no race condition or missing-file crash.

### Validate Against the Server Before Persisting

After editing any manifest, run [`kubectl apply --dry-run=server -f file.yaml`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) before applying for real. Client dry-run checks syntax locally, while server dry-run sends the object through API server schema validation, defaulting, and admission controllers without persisting it:

```bash
kubectl apply --dry-run=server -f webapp-pod.yaml
kubectl apply -f webapp-pod.yaml
```

> **Active learning prompt**: Suppose you accidentally indent `envFrom` under `pod.spec` instead of under `pod.spec.containers[0]`. What happens when you run `kubectl apply --dry-run=server -f env-demo.yaml`, and why is catching that error before applying better than debugging a running Pod?

Server dry-run rejects the unknown field `spec.envFrom` immediately with a clear schema error, saving you from chasing why `printenv` inside a running container is missing the ConfigMap keys.

---

## Everyday Developer Resources and How to Prove Them

CKAD tasks recycle the same core developer objects. Knowing the fastest creation path is only half the skill; pair every object with the verification command that proves its actual behavior.

### Deployments and Rollouts

A [Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) owns ReplicaSets, which own Pods. Its `.spec.selector` must match `.spec.template.metadata.labels` — another reason to generate Deployments rather than hand-typing selectors.

```bash
kubectl create deployment api --image=nginx:1.27-alpine --replicas=2
kubectl rollout status deployment/api --timeout=90s
kubectl scale deployment api --replicas=3
kubectl set image deployment/api nginx=nginx:1.27
```

Remember one catch with [`kubectl set image`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/): the left side of `nginx=nginx:1.27` is the **container name**, not the old image name. `kubectl create deployment` names the container after the image basename (`nginx`), but edited manifests often rename containers (`app`, `web`). Check container names with JSONPath before running `set image`.

### Services and EndpointSlices

Creating a Service proves only that a Service object exists in etcd — it does **not** prove traffic reaches any Pod. In Kubernetes {{exam-version ckad}}, [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) are the canonical view of Service backends (`v1` Endpoints has been deprecated since Kubernetes 1.33). <!-- exam-version-literal: historical 1.33 -->

```bash
kubectl expose deployment api --port=80 --target-port=80
kubectl get endpointslices -l kubernetes.io/service-name=api
kubectl get endpointslices -l kubernetes.io/service-name=api -o yaml
```

Read both the `endpoints` addresses and their [conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions):

- No endpoint entries at all: the Service selector does not match the labels on any Pod in that namespace.
- An endpoint with `conditions.ready: false`: a matching Pod exists, but it is unready (check its readiness probe and events) or terminating.
- Ready endpoints exist, yet requests fail: verify the slice `ports[].port` (`targetPort`) matches the port the container process actually listens on ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)).

### Jobs and CronJobs

A [Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) runs Pods to successful completion and tracks retries; a bare Pod that exits is not a Job. A [CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) creates Jobs on a schedule. Always quote `--schedule` so the shell does not expand `*`, and test a CronJob's template right away by spawning a manual Job from it:

```bash
kubectl create job report --image=busybox:1.36 -- sh -c 'echo daily report complete'
kubectl wait --for=condition=complete job/report --timeout=90s
kubectl logs job/report

kubectl create cronjob hourly --image=busybox:1.36 --schedule="0 * * * *" -- date
kubectl create job hourly-manual --from=cronjob/hourly
kubectl wait --for=condition=complete job/hourly-manual --timeout=90s
kubectl logs job/hourly-manual
```

### ConfigMaps and Secrets

Create simple [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) and [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) imperatively from literals or files:

```bash
kubectl create configmap app-config --from-literal=MODE=prod --from-literal=LOG_LEVEL=info
kubectl create secret generic app-secret --from-literal=API_KEY=demo-key-42
```

Choose injection by what the prompt asks for:

- **`envFrom` or `env.valueFrom`**: exposes keys as container environment variables (set at container start).
- **`volumes` + `volumeMounts`**: exposes each key as a file under `mountPath` (mount Secrets `readOnly: true`).

Remember that Secret `.data` values are base64-encoded strings — base64 obscures values from casual glances, not from anyone who can read the Secret. Decode with `base64 -d` when verifying the plaintext value, unless a prompt specifically asks for the encoded form:

```bash
kubectl get configmap app-config -o jsonpath='{.data.MODE}{"\n"}'
kubectl get secret app-secret -o jsonpath='{.data.API_KEY}' | base64 -d && echo
```

---

## Proving Behavior and Narrowing Failures

### Testing Inside the Cluster Without Leaving Clutter

A Service that responds via port-forwarding from your laptop does not prove in-cluster DNS or Service routing. Run a one-shot Pod inside the same namespace:

```bash
kubectl run check-http --image=busybox:1.36 --rm -i --restart=Never -- wget -qO- http://api
kubectl run check-dns --image=busybox:1.36 --rm -i --restart=Never -- nslookup kubernetes.default.svc
```

Every flag earns its place:

- `--restart=Never` ensures the one-shot Pod runs once and exits instead of restarting.
- `--rm` deletes the Pod when the attached command finishes (use `--rm -i` for non-interactive commands like `wget` or `nslookup` so it works cleanly with or without a TTY; add `-t` as `-it` only when opening an interactive shell like `-- sh`).
- Never give a temporary diagnostic Pod labels that match a live Service's selector, or kube-proxy will send real traffic to your test Pod.

If an interactive test Pod is interrupted with `Ctrl+C`, `--rm` may not finish deleting it; clean up with `kubectl delete pod <name> --ignore-not-found`.

### Debug by Layer, Not by Habit

Debugging is a narrowing process. Match the command to the layer that owns the symptom:

| Symptom | First Commands | Why This Layer First |
|---------|----------------|----------------------|
| Pod is `Pending` or `ContainerCreating` | `kubectl describe pod NAME` and `kubectl get events --sort-by=.metadata.creationTimestamp` | No container has started yet, so `kubectl logs` has nothing useful to show |
| Pod is `Running` but `0/1 Ready` | `kubectl describe pod NAME` | Readiness probe failures appear in Pod events and container status |
| Pod is `CrashLoopBackOff` | `kubectl logs NAME --previous` (add `-c CONTAINER` in multi-container Pods) | Captures stdout/stderr from the container instance that just exited ([`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)) |
| App has missing env vars or files | `kubectl exec NAME -- printenv` or `kubectl exec NAME -- ls -la /path` | Proves what the container process actually sees inside its filesystem and environment ([`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/)) |
| Service times out or refuses connections | `kubectl describe svc NAME`, `kubectl get pods --show-labels`, `kubectl get endpointslices -l kubernetes.io/service-name=NAME -o yaml` | Separates selector mismatch, unready Pods, and wrong `targetPort` before touching application code |
| Job does not complete | `kubectl describe job NAME`, `kubectl get pods -l batch.kubernetes.io/job-name=NAME`, `kubectl logs job/NAME` | Shows backoff limits, Pod failures, and the command's exit output |

### Exact Extraction With JSONPath

When a task asks you to write one field (a node name, Pod IP, or container image) to a file, do not copy by eye from `kubectl describe`. Use [JSONPath](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/) so the API outputs only the requested value:

```bash
kubectl get pod web -o jsonpath='{.spec.nodeName}' > web-node.txt
kubectl get pod webapp -o jsonpath='{.spec.containers[*].name}{"\n"}'
kubectl get pod webapp -o jsonpath="{.spec.containers[?(@.name=='content')].image}" > content-image.txt
```

In a multi-container Pod, prefer the name filter `[?(@.name=='content')]` over an index like `[0]` or `[1]`. YAML edits often reorder container entries, and an index quietly extracts the wrong container's image without returning an error.

---

## Common Mistakes

| Mistake | Why It Hurts | Better Workflow |
|---------|--------------|-----------------|
| Skipping the namespace check at the start of a task | Objects succeed in the wrong namespace, looking like a mysterious grader failure | Set context namespace or pass `-n` consistently, then verify in that namespace |
| Forcing nested fields through imperative flags | Multi-container Pods, volumes, probes, and `envFrom` cannot be expressed cleanly via flags | Generate a base manifest with `--dry-run=client -o yaml`, edit, then run `--dry-run=server` |
| Forgetting `--restart=Never` on one-shot test Pods | The Pod restarts after exiting and leaves noisy state behind | Use `kubectl run ... --rm -i --restart=Never -- <cmd>` (or `-it` for an interactive shell) |
| Assuming `--` sets `command` in `kubectl run` | Without `--command`, `kubectl run` populates `args`, which breaks images that define an `ENTRYPOINT` | Pass `--command -- ...` in `kubectl run` when overriding `ENTRYPOINT` |
| Checking only `kubectl get svc` | A Service object can exist with zero endpoints | Inspect `kubectl get endpointslices -l kubernetes.io/service-name=NAME` and test in-cluster |
| Checking `kubectl logs` for a `Pending` Pod | Container has not started yet; logs are empty | Start with `kubectl describe pod` and sorted events |
| Using `containers[0]` in JSONPath for a multi-container Pod | Container order is not guaranteed after manifest edits | Filter by container name: `{.spec.containers[?(@.name=='NAME')].image}` |

---

## Quiz

1. **Your exam task says to create a Deployment named `checkout` in namespace `shop`, expose it internally on port 80, and verify that a Pod in the same namespace can reach it. You create the Deployment and Service, but your test Pod reports it cannot resolve `checkout`. What do you check first, and what commands would you run?**

   <details>
   <summary>Answer</summary>

   Check namespace placement first because short Service DNS names resolve within the Pod's own namespace. Run `kubectl get deploy,svc,pod -n shop` to confirm every object landed in `shop`, then run the temporary test Pod in `shop` with `kubectl run test --image=busybox:1.36 --rm -i --restart=Never -n shop -- nslookup checkout`. If the Service is missing from `shop`, locate where it landed with `kubectl get svc -A --field-selector metadata.name=checkout`, recreate it in `shop`, and delete only the misplaced Service if you created it.

   </details>

2. **You generated a Pod manifest for `api` with `--dry-run=client -o yaml`, then edited it to add a `busybox:1.36` sidecar named `sidecar`. The Pod is `Running`, but `kubectl logs api` prints `Defaulted container "api" out of: api, sidecar` and shows only the first container's output. How do you inspect the sidecar logs and prove both containers are present?**

   <details>
   <summary>Answer</summary>

   Without `-c <container>` (or a `kubectl.kubernetes.io/default-container` Pod annotation), `kubectl logs` defaults to the first container in `spec.containers`. Confirm every container name with `kubectl get pod api -o jsonpath='{.spec.containers[*].name}{"\n"}'`, then read the sidecar logs with `kubectl logs api -c sidecar --tail=20` (or `--previous` if the sidecar restarted after crashing).

   </details>

3. **A task asks you to create a Job named `report` that prints `daily report complete` and confirm it finished. You accidentally run a plain Pod with `--restart=Never` instead. What is wrong with that solution, and how do you repair it?**

   <details>
   <summary>Answer</summary>

   A bare Pod that exits is not a Job; the Job controller tracks completions, backoff retries, and Job status conditions. Delete the mistaken Pod (`kubectl delete pod report --ignore-not-found`), create the Job with `kubectl create job report --image=busybox:1.36 -- sh -c 'echo daily report complete'`, wait with `kubectl wait --for=condition=complete job/report --timeout=90s`, and read output with `kubectl logs job/report`.

   </details>

4. **Your Service `backend` exists and DNS resolves from a temporary Pod, but HTTP requests hang. The Deployment Pods are `Running`. What evidence do you collect before changing the container image or restarting Pods?**

   <details>
   <summary>Answer</summary>

   In the Service's namespace, run `kubectl describe svc backend`, `kubectl get pods --show-labels`, and `kubectl get endpointslices -l kubernetes.io/service-name=backend -o yaml`. If there are no endpoints, compare the Service selector with Pod labels. If an endpoint shows `conditions.ready: false`, inspect the Pod's readiness probe and events. If an endpoint is ready, verify that the slice port (`targetPort`) matches the port the container actually listens on.

   </details>

5. **A prompt asks you to write the image used by the container named `logger` in Pod `webapp` to `logger-image.txt`. The Pod has two containers, and `logger` is not guaranteed to be first. What command should you use, and why is `{.spec.containers[0].image}` risky?**

   <details>
   <summary>Answer</summary>

   Use a name-based JSONPath filter: `kubectl get pod webapp -o jsonpath="{.spec.containers[?(@.name=='logger')].image}" > logger-image.txt`. An index such as `[0]` assumes container order, which can change when manifests are edited or copied, silently writing the wrong container's image.

   </details>

6. **You create ConfigMap `app-config` with `MODE=prod`, then create Pod `env-demo` to consume it via `envFrom`. When you run `kubectl apply --dry-run=server -f env-demo.yaml`, the API server rejects the manifest. What YAML placement error is most likely, and how do you verify the exact path?**

   <details>
   <summary>Answer</summary>

   Placing `envFrom` under `spec` instead of under a container entry in `spec.containers[]`. Environment variables are injected into a container process, not the Pod as a whole. Confirm the exact schema path with `kubectl explain pod.spec.containers.envFrom`, move `envFrom` under the container, re-run `--dry-run=server`, and apply.

   </details>

7. **You need a Deployment with two replicas and an HTTP readiness probe on `/` port 80. Should you search for imperative flags on `kubectl create deployment` or switch workflows? Describe the fastest reliable path.**

   <details>
   <summary>Answer</summary>

   Switch to dry-run YAML and edit. Run `kubectl create deployment web --image=nginx:1.27-alpine --replicas=2 --dry-run=client -o yaml > web.yaml`, add `readinessProbe` under `spec.template.spec.containers[0]`, validate with `kubectl apply --dry-run=server -f web.yaml`, apply, and verify with `kubectl rollout status deployment/web --timeout=90s`.

   </details>

8. **During a timed practice, a Pod is stuck in `Pending` and a teammate suggests checking `kubectl logs` immediately. What should you do instead, and why?**

   <details>
   <summary>Answer</summary>

   Run `kubectl describe pod <name>` and `kubectl get events --sort-by=.metadata.creationTimestamp`. `Pending` means the Pod has not been scheduled or its containers have not started yet, so there are no container logs to read; scheduler and kubelet events explain the real blocker.

   </details>

---

## Hands-On Exercise

Practice the full CKAD developer workflow end to end on an isolated Kubernetes v1.37 `kind` cluster. Every task uses plain `kubectl` commands you would type in daily work and on the exam. <!-- exam-version-literal: example 1.37 -->

### Setup

Create a dedicated practice cluster and point only this terminal at its kubeconfig. In another terminal, run the `export` line first.

```bash
kind get clusters            # kubedojo-ckad02 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad02.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad02 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

`kubectl get nodes` should list `kubedojo-ckad02-control-plane` in `Ready` status.

### Task 1: Isolate a Namespace, Deploy, Expose, and Test

**Goal:** Create namespace `ckad-workflow`, set it as your current context's namespace, generate a two-replica `nginx:1.27-alpine` Deployment `api` via client dry-run, validate it with server dry-run, apply it, and expose it on port `80` as Service `api`.

**Hint:** Switch namespaces with `kubectl config set-context --current --namespace=ckad-workflow`, generate `api-deploy.yaml` with `--dry-run=client -o yaml`, validate with `--dry-run=server`, then run `kubectl expose deployment api --port=80 --target-port=80`.

<details>
<summary>Solution</summary>

```bash
kubectl create namespace ckad-workflow
kubectl config set-context --current --namespace=ckad-workflow
kubectl create deployment api --image=nginx:1.27-alpine --replicas=2 --dry-run=client -o yaml > api-deploy.yaml
kubectl apply --dry-run=server -f api-deploy.yaml
kubectl apply -f api-deploy.yaml
kubectl rollout status deployment/api --timeout=90s
kubectl expose deployment api --port=80 --target-port=80
```

</details>

**Check:** Run these three commands to confirm namespace scope, ready backends, and in-cluster HTTP routing. You should see `ckad-workflow`, an EndpointSlice listing two IPv4 addresses on port `80`, and the nginx HTML welcome page. If the namespace line is blank, you are still in `default`; if `ADDRESSES` is `<none>`, the Service selector does not match ready Pods.

```bash
kubectl config view --minify -o jsonpath='{.contexts[0].context.namespace}{"\n"}'
kubectl get endpointslices -l kubernetes.io/service-name=api
kubectl run check-http --image=busybox:1.36 --rm -i --restart=Never -- wget -qO- http://api
```

### Task 2: Edit a Multi-Container Pod and Extract Fields With JSONPath

**Goal:** Create Pod `webapp` with two containers sharing an `emptyDir` volume named `shared`: container `web` (`nginx:1.27-alpine`) mounts `shared` at `/usr/share/nginx/html`, and container `content` (`busybox:1.36`) mounts `shared` at `/work`, writes `hello from sidecar` to `/work/index.html`, prints `content ready`, and sleeps. Then write the `content` container's image to `content-image.txt` using a name-based JSONPath filter.

**Hint:** Place `volumes` under `spec` and `volumeMounts` under each container. Use `jsonpath="{.spec.containers[?(@.name=='content')].image}"` so container order cannot give you the wrong image.

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > webapp-pod.yaml
apiVersion: v1
kind: Pod
metadata:
  name: webapp
spec:
  volumes:
  - name: shared
    emptyDir: {}
  containers:
  - name: web
    image: nginx:1.27-alpine
    volumeMounts:
    - name: shared
      mountPath: /usr/share/nginx/html
  - name: content
    image: busybox:1.36
    command: ["sh", "-c", "echo 'hello from sidecar' > /work/index.html; echo 'content ready'; sleep 3600"]
    volumeMounts:
    - name: shared
      mountPath: /work
EOF
kubectl apply -f webapp-pod.yaml
kubectl wait --for=condition=Ready pod/webapp --timeout=90s
kubectl get pod webapp -o jsonpath="{.spec.containers[?(@.name=='content')].image}" > content-image.txt
```

</details>

**Check:** Confirm both container names, read the sidecar log, verify `web` sees the shared file, and print `content-image.txt`. You should see `web content`, `content ready`, `hello from sidecar`, and `busybox:1.36`. If `content-image.txt` prints `nginx:1.27-alpine` or is empty, your JSONPath selected by index or misspelled the container name.

```bash
kubectl get pod webapp -o jsonpath='{.spec.containers[*].name}{"\n"}'
kubectl logs webapp -c content && kubectl exec webapp -c web -- cat /usr/share/nginx/html/index.html
cat content-image.txt && echo
```

### Task 3: Inject ConfigMap and Secret Data Into a Pod

**Goal:** Create ConfigMap `app-config` (`MODE=prod`, `LOG_LEVEL=info`) and Secret `app-secret` (`API_KEY=demo-key-42`), then create Pod `env-demo` (`busybox:1.36`) that injects `app-config` through `envFrom` and mounts `app-secret` read-only at `/etc/secret`.

**Hint:** Keep `envFrom` and `volumeMounts` inside the `app` container block and `volumes` under `spec`. Verify both the live container process and base64 decoding of the Secret object.

<details>
<summary>Solution</summary>

```bash
kubectl create configmap app-config --from-literal=MODE=prod --from-literal=LOG_LEVEL=info
kubectl create secret generic app-secret --from-literal=API_KEY=demo-key-42
cat <<'EOF' > env-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: env-demo
spec:
  volumes:
  - name: secret-vol
    secret:
      secretName: app-secret
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    envFrom:
    - configMapRef:
        name: app-config
    volumeMounts:
    - name: secret-vol
      mountPath: /etc/secret
      readOnly: true
EOF
kubectl apply -f env-demo.yaml
kubectl wait --for=condition=Ready pod/env-demo --timeout=90s
```

</details>

**Check:** Inspect the environment variables and mounted Secret inside `env-demo`, then decode the Secret from the API. You should see `MODE=prod LOG_LEVEL=info` followed by `demo-key-42` twice. If `MODE=` is blank or `/etc/secret/API_KEY` is missing, check indentation of `envFrom` and `volumeMounts` with `kubectl get pod env-demo -o yaml`.

```bash
kubectl exec env-demo -- sh -c 'printf "MODE=%s LOG_LEVEL=%s\n" "$MODE" "$LOG_LEVEL"'
kubectl exec env-demo -- cat /etc/secret/API_KEY && echo
kubectl get secret app-secret -o jsonpath='{.data.API_KEY}' | base64 -d && echo
```

### Task 4: Run a Job and Trigger a CronJob Manually

**Goal:** Create Job `report` (`busybox:1.36`) that prints `daily report complete`, wait for completion, create CronJob `hourly` (`0 * * * *`, `busybox:1.36`, running `date`), and trigger a manual Job `hourly-manual` from it so you can verify its template immediately.

**Hint:** Quote the cron schedule (`"0 * * * *"`), put container commands after `--`, and spawn the test run with `kubectl create job hourly-manual --from=cronjob/hourly`.

<details>
<summary>Solution</summary>

```bash
kubectl create job report --image=busybox:1.36 -- sh -c 'echo daily report complete'
kubectl wait --for=condition=complete job/report --timeout=90s
kubectl create cronjob hourly --image=busybox:1.36 --schedule="0 * * * *" -- date
kubectl create job hourly-manual --from=cronjob/hourly
kubectl wait --for=condition=complete job/hourly-manual --timeout=90s
```

</details>

**Check:** Confirm both Jobs reached `Complete` (`1/1`) and read their logs directly through the Job resource. You should see `Complete` for both Jobs, `daily report complete`, and a timestamp line. If a Job shows `0/1` or `Failed`, inspect `kubectl describe job <name>` and its Pods (`-l batch.kubernetes.io/job-name=<name>`) for the failing command.

```bash
kubectl get jobs report hourly-manual
kubectl logs job/report
kubectl logs job/hourly-manual
```

### Task 5: Diagnose and Repair a Broken Service Selector

**Goal:** Simulate a selector mismatch on Service `api` by patching `spec.selector.app` to `wrong`, observe its EndpointSlices, then patch the selector back to `api` without recreating the Deployment.

**Hint:** Use `kubectl patch service api -p '{"spec":{"selector":{"app":"..."}}}'`, compare `kubectl describe svc api` with `kubectl get pods --show-labels`, and verify recovery with EndpointSlices and `wget`.

<details>
<summary>Solution</summary>

```bash
kubectl patch service api -p '{"spec":{"selector":{"app":"wrong"}}}'
kubectl get endpointslices -l kubernetes.io/service-name=api
kubectl patch service api -p '{"spec":{"selector":{"app":"api"}}}'
```

</details>

**Check:** Confirm the repaired selector, live EndpointSlice addresses, and in-cluster HTTP response. You should see `api`, two IPv4 addresses on port `80`, and the nginx welcome page. If `ADDRESSES` remains `<none>`, compare `kubectl describe svc api` against `kubectl get pods -l app=api --show-labels` for a typo in the key or value.

```bash
kubectl get service api -o jsonpath='{.spec.selector.app}{"\n"}'
kubectl get endpointslices -l kubernetes.io/service-name=api
kubectl run check-repair --image=busybox:1.36 --rm -i --restart=Never -- wget -qO- http://api
```

### Challenge: Deploy a Probed Service With Explicit `-n` Scoping

**Goal:** Without changing your current context namespace away from `ckad-workflow`, create namespace `checkout`, deploy a two-replica `nginx:1.27-alpine` Deployment `store` with an HTTP `readinessProbe` on `/` port `80` (`initialDelaySeconds: 2`, `periodSeconds: 5`), expose it as Service `store` on port `80`, and save its container image to `store-image.txt`.

**Hint:** Pass `-n checkout` on every `apply`, `rollout`, `expose`, and `get` command, and place `readinessProbe` inside `spec.template.spec.containers[0]`.

<details>
<summary>Solution</summary>

```bash
kubectl create namespace checkout
kubectl apply -n checkout -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: store
spec:
  replicas: 2
  selector:
    matchLabels:
      app: store
  template:
    metadata:
      labels:
        app: store
    spec:
      containers:
      - name: nginx
        image: nginx:1.27-alpine
        readinessProbe:
          httpGet: { path: /, port: 80 }
          initialDelaySeconds: 2
          periodSeconds: 5
EOF
kubectl rollout status deployment/store -n checkout --timeout=90s
kubectl expose deployment store -n checkout --port=80 --target-port=80
kubectl get deployment store -n checkout -o jsonpath='{.spec.template.spec.containers[0].image}' > store-image.txt
```

</details>

**Check:** Verify ready replicas and probe path in `checkout`, confirm HTTP access from inside `checkout`, and print `store-image.txt`. You should see `2/2 /`, the nginx welcome page, and `nginx:1.27-alpine`. If `kubectl get deployment store -n checkout` reports `NotFound`, you dropped `-n checkout` and created `store` in `ckad-workflow` instead.

```bash
kubectl get deployment store -n checkout -o jsonpath='{.status.readyReplicas}/{.spec.replicas} {.spec.template.spec.containers[0].readinessProbe.httpGet.path}{"\n"}'
kubectl run check-store -n checkout --image=busybox:1.36 --rm -i --restart=Never -- wget -qO- http://store
cat store-image.txt && echo
```

### Cleanup

Delete the dedicated practice cluster and remove its kubeconfig file when you finish.

```bash
kind delete cluster --name kubedojo-ckad02
rm -f "$HOME/kubedojo-ckad02.yaml"
```

---

## Next Module

[Module 1.1: Container Images](/k8s/ckad/part1-design-build/module-1.1-container-images/) - Build, tag, inspect, and choose container images for CKAD application tasks.

## Sources

All Kubernetes documentation links below point to the Kubernetes v1.37 docs. <!-- exam-version-literal: example 1.37 -->

- [Linux Foundation CKAD version](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) — Confirms the Kubernetes minor version running in the CKAD exam environment.
- [CKAD product page](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) — Official CKAD exam overview and version basis.
- [Task hosts and tools](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) — Lists `kubectl`, alias `k`, Bash completion, `yq`, `curl`, `wget`, and `man` on task hosts and SSH rules from `base`.
- [Exam desktop](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams) — Documents VSCodium (no extensions), terminal emulator, and Firefox in the PSI exam desktop.
- [CKAD resources allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad) — Lists permitted documentation sites during CKAD.
- [kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/) — Documents `--dry-run=client`, `--restart=Never`, `--rm`, `-i`, and `--command` vs `args` after `--`.
- [kubectl create deployment](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/) — Documents Deployment generation flags and `--dry-run=client`.
- [kubectl create job](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/) and [kubectl create cronjob](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_cronjob/) — Document `--`, `--schedule`, and `--from=cronjob/...`.
- [kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/) and [kubectl create](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) — Document exposing a live resource with its selector vs creating a ClusterIP Service directly.
- [kubectl apply](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) — Documents `--dry-run=server` validation without persisting objects.
- [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [kubectl exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [kubectl set image](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/), and [kubectl wait](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) — Document container selection (`-c`), `--previous`, `logs job/...`, container-name image updates, and `wait --for=condition=complete`.
- [Bash completion](https://v1-37.docs.kubernetes.io/docs/tasks/tools/included/optional-kubectl-configs-bash-linux/) and [Zsh completion](https://v1-37.docs.kubernetes.io/docs/tasks/tools/included/optional-kubectl-configs-zsh/) — Document `complete -o default -F __start_kubectl k` for Bash and native alias completion in Zsh 5.2+.
- [Share a Cluster with Namespaces](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/) — Documents namespace context switching, `-n`, and the `default` namespace.
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/), and [CronJobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) — Document selector-to-label matching, Job completion tracking, and CronJob scheduling.
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) and [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) — Document `volumes` vs `volumeMounts`, `envFrom`, and base64 encoding in Secret `.data`.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) and [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Document `kubernetes.io/service-name`, `conditions.ready`, and Service debugging steps.
- [JSONPath Support](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/) — Documents JSONPath expressions and filter predicates in `kubectl`.
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/) — Documents `kind create cluster`, `kind get clusters`, and `kind delete cluster`.
