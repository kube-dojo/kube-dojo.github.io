---
revision_pending: false
title: "Module 1.4: The Cloud Native Ecosystem"
slug: prerequisites/cloud-native-101/module-1.4-cloud-native-ecosystem
sidebar:
  order: 5
---
> **Complexity**: `[MEDIUM]` (platform design exercise)
>
> **Time to Complete**: 45–60 minutes
>
> **Prerequisites**: [Module 1.3: What Is Kubernetes?](../module-1.3-what-is-kubernetes/)
>
> **Kubernetes target**: 1.37 for the optional inspection

## What you'll be able to do

- Find a project in the CNCF Landscape and check its maturity.
- Match networking, delivery, observability, security and storage problems to capabilities.
- Evaluate maturity, compatibility, ownership and portability before adopting a project.
- Propose a first Kubernetes stack with a deployment revert and a recovery check.

## Why this module matters

Hypothetical scenario: during a sale, checkout slows down. One teammate proposes replacing the cluster network plugin. Another asks whether the team can see which requests are slow. Which signal would show when requests started taking longer? What would you check to find out whether packets between Pods are arriving?

Kubernetes schedules Pods and uses controllers to work toward the desired state. On each node, the kubelet talks to a container runtime through the Container Runtime Interface (CRI). That runtime runs the containers. Teams still have choices to make about delivery, telemetry and backup.

## Find the category, then check maturity

Use the [Cloud Native Computing Foundation (CNCF) Landscape repository](https://github.com/cncf/landscape) to find the interactive map of projects and products. Start with the capability you need, such as collecting metrics. The map organizes tools by purpose. CNCF assigns a lifecycle status to the projects it hosts. For an entry without a listed status, what would you ask about support and production use?

| Status | What CNCF evaluates |
|---|---|
| Sandbox | Early or experimental work. |
| Incubating | A project gaining adoption and working on stability and maturity. |
| Graduated | A mature project with evidence from adopters running it in production. |
| Archived | An inactive or low-activity project that the Technical Oversight Committee no longer supports or that CNCF no longer recommends for use. |

The [CNCF project directory](https://www.cncf.io/projects/) lists graduated and incubating projects. Check the [Sandbox](https://www.cncf.io/sandbox-projects/) and [Archived](https://www.cncf.io/archived-projects/) lists separately before recording that a project has no listed status.

### Project snapshot

**Statuses from the CNCF project pages, checked on 2026-12-06.** Recheck each CNCF project page before relying on its status.

| CNCF project | Capability | CNCF maturity |
|---|---|---|
| [Cilium](https://www.cncf.io/projects/cilium/) | Networking, observability and security | Graduated |
| [Prometheus](https://www.cncf.io/projects/prometheus/) | Metrics monitoring | Graduated |
| [Argo](https://www.cncf.io/projects/argo/) | GitOps delivery with Argo CD | Graduated |
| [Falco](https://www.cncf.io/projects/falco/) | Runtime security detection | Graduated |
| [Longhorn](https://www.cncf.io/projects/longhorn/) | Distributed storage for Kubernetes | Incubating |

**Pause and predict.** Two candidates can enforce a rule that protects production deployments. One is graduated and the other is sandbox. The sandbox candidate has a reporting feature the team likes. Which would you pilot first, and what would you ask before rollout?

<details>
<summary>Check your prediction</summary>

Pilot the graduated candidate first for this production control. Its maturity supplies evidence of production use. Ask whether it works in your test cluster and who would restore the deployment path if the rule rejects a valid change. Test the sandbox candidate away from the production deployment path if you still need the reporting feature.

</details>

## Networking, delivery, observability, security and storage

### Prepare and deliver changes

Kubernetes manifests are files that describe the objects the cluster should run. Helm packages related Kubernetes resources into a chart and renders templates using values. Kustomize starts with a set of manifests called a base. An overlay applies changes to that base, for example to use different replica counts in development and production. If a dependency already ships a chart, inspect that chart and its values. If you own plain manifests shared by two environments, try one base and two overlays.

Continuous integration (CI) can build the container image and run checks. In a GitOps workflow, Git holds the desired deployment configuration. Argo CD compares that configuration with the live cluster and reports differences. A sync applies the desired configuration to the cluster. With automatic sync enabled, Argo CD can apply a changed configuration from Git without someone starting a sync. By default, an edit made only in the cluster does not trigger an automatic sync. When self-healing is enabled, Argo CD can also automatically sync the cluster back to Git after live-only changes.

### Connect services and see what they do

A Kubernetes Service gives clients a stable way to reach a group of Pods. A network plugin that implements the Container Network Interface (CNI) connects Pods to the network. A Kubernetes NetworkPolicy restricts allowed connections to or from selected Pods when the network plugin supports enforcement. A service mesh can apply traffic rules or encrypt service-to-service traffic. If two Pods cannot connect at all, check the Service and Pod network before deciding to add a mesh.

| Question about checkout | Signal to use |
|---|---|
| When did requests start taking longer? | A metric records numerical measurements over time. Prometheus collects and stores metrics as time series. |
| What error did the API report? | A log records an event, such as an error message. |
| Which service spent the most time on one request? | A distributed trace records the path of a request and the time spent in its operations. |

### Guard the workload and plan recovery

Security controls act at different points. An image scanner such as Trivy checks the built image for known vulnerabilities. Kubernetes admission controls can inspect and reject an API request before the change is stored. Runtime detection such as Falco looks for suspicious behavior once a workload is running. For a known vulnerable package in a built image, start with the image scanner. For a rule that forbids a workload setting, look at admission.

A Kubernetes PersistentVolume provides storage to workloads through a claim. A backup tool such as Velero can protect Kubernetes resources and supported persistent volume data. Write a restore check for the data your application needs. If a backup job succeeds, run a separate restore drill and check an expected record before marking recovery ready.

## Worked example: a first stack for checkout

Hypothetical scenario: a small shop already has managed Kubernetes and a managed database. It runs one checkout API and a worker. Two engineers share on-call duties. The team owns plain manifests and has a test cluster. The next release needs a predictable deployment path and evidence when checkout slows down.

| Decision | First choice and what the team will check |
|---|---|
| Runtime and networking | Keep the provider's runtime and network plugin. Record their names and who handles incidents. If only the worker should reach the checkout API, check that the plugin enforces NetworkPolicy. In test, check that the worker can reach the API and that a Pod outside the allowed group cannot. |
| Packaging and delivery | Use a Kustomize base with test and production overlays. Let CI build and scan the image. Pilot Argo CD in test. Have one deployment path for each workload. Rehearse reverting a configuration change and checking that the test workload returns to the expected state. |
| Observability | Collect request duration as a metric and keep API error logs. Ask the on-call engineer to find the first slow interval and the matching error messages. Revisit tracing when a request crosses services and those signals leave the slow operation unknown. |
| Security | Scan the built image in CI. Ask the release owner to show a failing scan stops promotion. Consider admission separately if operators need to reject a prohibited workload setting. |
| Recovery | The team keeps its managed database for this release. Who would own a test restore, and which test order would they read to check the result? What requirement would make the team reconsider a separate distributed storage system? |

Before adopting Argo CD, the team checks its CNCF status, compatibility with its Kubernetes version, and its upgrade and rollback instructions. One engineer will operate it in test and a second will rehearse the rollback. CNCF says its hosted projects keep their own governance structures. To assess vendor neutrality, check who makes decisions for the project. To assess portability, list the APIs, configuration files and operating steps that would change if you switched providers.

## Did you know?

A project can apply to join CNCF at Incubating. When you review a project, read its own CNCF entry and check which maturity status it currently holds.

## Common mistakes

| Mistake | What to check |
|---|---|
| Treating a Landscape entry as a maturity label | Use a project's CNCF entry to check maturity. The map organizes projects and products by capability. |
| Treating an image scan as an admission decision | Check the scanner result for package vulnerabilities and the admission rules for prohibited workload settings. |

**Recovery self-check.** If the backup job reports success, what would you check before signing off? After a test restore, can you read the expected record?

## Quiz

<details>
<summary>Checkout traces point to a slow payment call. Which signal tells you when slow checkout first became common?</summary>

Use a request-duration metric to see when durations rose across requests. The trace shows the path and timing of one request.

</details>

<details>
<summary>CI can update a workload that Argo CD also manages. An edit made directly in the cluster disappears. Which evidence would you check first?</summary>

Check whether self-healing is enabled and whether an automatic sync followed the live edit. Compare the sync history, the CI run history and the desired configuration in Git before naming the writer. By default, an edit made only in the cluster does not trigger an automatic sync.

</details>

<details>
<summary>The security team wants to reject workloads submitted with a prohibited setting. Which stage will enforce the rule?</summary>

Use admission control. Admission can reject the API request before Kubernetes stores the change. Image scanning checks the built image, and runtime detection looks for suspicious behavior while the workload runs.

</details>

## Hands-On Exercise: review a first stack

### Scenario

Hypothetical scenario: a ticketing company runs a web API and a worker on managed Kubernetes, with a managed database. One engineer owns releases and a second takes support calls. The team's first proposal names a mesh and a new storage system. Revise it to provide a reviewable release history, enough telemetry to see when customers first saw errors, and proof that a known test booking survives a restore. The team also wants to limit which Pods can reach the API.

### Tasks

- [ ] **Map the needs.** Make five rows for networking, delivery, observability, security and storage. Write one problem or check per row before choosing a capability. For networking, say which Pods should be allowed to connect. For security, name the stage where your control acts.
- [ ] **Check the maturity of two candidates.** Find the candidates in the CNCF Landscape. For each, record the date you checked and any status you found in CNCF's listings. If you find no status, what support or production-use evidence would you ask for? For one candidate, record ownership, a compatibility check and one portability cost if you switch providers.
- [ ] **Choose a first Kubernetes stack.** Fill the five rows with proposed capabilities. Include the provider runtime or the runtime your team would operate, Helm or Kustomize, and how the team would revert a bad deployment. Defer one tool and name the condition that would make you reconsider it.
- [ ] **Review a failed restore.** The scheduled backup shows success, but the restored test database is missing a known booking. Write what you would tell the release owner and what the next restore drill must show.

### Hints

- First, turn a need into a question. “How would support see when booking errors started?” points to a measurement you can graph.
- If two tools meet a need, write down who will operate each one and what a move to a new provider would change. Pick one resource or deployment step to trace.
- If the restored database is missing the booking, compare the backup time with when the test wrote that booking. Pick a backup that should contain it before repeating the drill.

### Transfer the network policy to another provider

Apply the portability decision from the candidate check. Another team with the same workloads is moving providers and wants to reuse its NetworkPolicy rules. What evidence would you ask for before treating the move as ready?

<details>
<summary>Check the portability decision</summary>

Confirm that the new network plugin enforces NetworkPolicy. In the new test cluster, try one connection that should succeed and one that should be denied. Record the observed results before relying on the rules there.

</details>

<details>
<summary>Compare your reasoning</summary>

- **Networking.** Keep the provided runtime and network plugin. If the plugin enforces NetworkPolicy, test one allowed Pod and one denied Pod against the API. Revisit a service mesh if the team needs service-to-service encryption that the current setup cannot provide.
- **Delivery.** Use a Kustomize base with test and production overlays. Let CI build the image. Pilot Argo CD in test. Have the release owner revert the deployment configuration in Git and check that Argo CD syncs the test workload back. Record any provider-specific integration the team would have to replace.
- **Observability.** Use request metrics to find the interval with errors and logs to read the error messages. Record the CNCF maturity of Argo and Prometheus on their project pages.
- **Security.** Scan the built image in CI. Ask the release owner to show that a failed scan stops promotion.
- **Storage.** In this proposal, the team keeps its managed database and defers the new storage system. The proposal stays open until a repeat drill restores a backup that should contain the booking and the team reads that booking in the test database. Which backup would you pick for the repeat drill?

</details>

### Success criteria

- Each of the five rows names the problem, capability and a check the team can perform. The networking row names an allowed and a denied connection.
- The two maturity lookups include the project link, checked date and either the listed status or the evidence still needed. At least one choice has an owner, compatibility check and portability cost.
- The proposal names the runtime, packaging method, deployment and revert path, and one specific trigger for reconsidering a deferred tool.
- The restore response describes the missing record and names the exact evidence needed before signing off.

### Optional: inspect Kubernetes system Pods

Use a machine you control with local Docker, kind and kubectl installed. Use [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and a kubectl client compatible with the Kubernetes 1.37 lab image. Confirm Docker is connected to your local practice machine. Run the entire block in Bash.

The block creates a disposable kind cluster with its own kubeconfig, lists Pods in all namespaces and deletes the practice cluster when the block exits. If the generated name is already in use, the block stops before changing that cluster. Cleanup checks that Docker is still connected to the same daemon, the service that runs the kind nodes. If cleanup reports an error, keep the printed cluster name and kubeconfig path and check your Docker connection.

```bash
(
  set -e
  export KIND_EXPERIMENTAL_PROVIDER=docker
  lab_daemon=$(docker info --format '{{.ID}}')
  [[ -n $lab_daemon ]] || exit 1
  lab_dir=$(mktemp -d "${TMPDIR:-/tmp}/cn101-ecosystem.XXXXXXXX")
  lab_config="$lab_dir/kubeconfig"
  lab_started=no
  cleanup() {
    if [[ $lab_started == yes ]]; then
      if ! current_daemon=$(docker info --format '{{.ID}}') || [[ $current_daemon != "$lab_daemon" ]]; then
        printf 'Use the same Docker daemon as setup. Cluster kept: %s\n' "$lab_name" >&2
        exit 1
      fi
      kind delete cluster --name "$lab_name" --kubeconfig "$lab_config" || exit 1
    fi
    if [[ -f $lab_config ]]; then
      rm -- "$lab_config" || exit 1
    fi
    rmdir -- "$lab_dir"
  }
  trap cleanup EXIT
  lab_suffix=$(printf '%s' "${lab_dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  lab_name="cn101-ecosystem-$lab_suffix"
  existing_clusters=$(kind get clusters)
  if grep -Fxq "$lab_name" <<<"$existing_clusters"; then
    printf 'A cluster named %s already exists. Stop here.\n' "$lab_name" >&2
    exit 1
  fi
  printf 'Practice cluster: %s\n' "$lab_name"
  printf 'Practice kubeconfig: %s\n' "$lab_config"
  lab_started=yes
  kind create cluster --name "$lab_name" --kubeconfig "$lab_config" --wait 120s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
  kubectl --kubeconfig "$lab_config" get pods --all-namespaces
)
```

Look for the `NAMESPACE` and `NAME` columns and a `kube-apiserver-` row in `kube-system`. The API server is a Kubernetes control plane component. In this cluster it is visible as a Pod. Record one namespace and Pod name, then say which role you can identify from that row. In another cluster, treat unfamiliar names as clues and verify their role before classifying them.

## Sources

- [CNCF project lifecycle and process](https://contribute.cncf.io/projects/lifecycle/)
- [CNCF FAQ on project governance](https://www.cncf.io/about/faq/)
- [Kubernetes components](https://kubernetes.io/docs/concepts/overview/components/)
- [Kubernetes networking](https://kubernetes.io/docs/concepts/services-networking/), [network plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) and [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Istio service mesh](https://istio.io/latest/about/service-mesh/)
- [Helm charts](https://helm.sh/docs/topics/charts/) and [Kustomize bases and overlays](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)
- [Argo CD overview](https://argo-cd.readthedocs.io/en/stable/) and [automatic sync policy](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/)
- [Prometheus overview](https://prometheus.io/docs/introduction/overview/) and [OpenTelemetry signals](https://opentelemetry.io/docs/concepts/signals/)
- [Trivy image scanning](https://github.com/aquasecurity/trivy) and [Kubernetes admission control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)
- [Kubernetes PersistentVolumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) and [Velero](https://github.com/velero-io/velero)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [kubectl get reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)

## Next module

[Module 1.5: From Monolith to Microservices](../module-1.5-monolith-to-microservices/)
