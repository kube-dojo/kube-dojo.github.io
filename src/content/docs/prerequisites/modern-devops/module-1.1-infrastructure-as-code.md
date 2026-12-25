---
revision_pending: false
title: "Module 1.1: Infrastructure as Code"
slug: prerequisites/modern-devops/module-1.1-infrastructure-as-code
sidebar:
  order: 2
---

> **Complexity**: `[MEDIUM]` — Foundational concept.
>
> **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup).
>
> **Prerequisites**: Basic command-line skills, [Git Basics](/prerequisites/zero-to-terminal/module-0.6-git-basics/), and [Kubernetes Basics](/prerequisites/kubernetes-basics/), including [YAML for Kubernetes](/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/).

## What You'll Be Able to Do

- **Compare** declarative and imperative work by predicting what happens after an interrupted run.
- **Design** a repository that separates environments and reuses shared modules.
- **Apply** a Kubernetes change with `kubectl` and check repeat application and reconciliation.
- **Diagnose** drift by comparing code, recorded deployments and live state.
- **Evaluate** IaC tools against the resources your team needs to manage.

## Why This Module Matters

**Hypothetical scenario:** Two environments have the same setup checklist. During an incident, an operator raises the replica count in one environment. The next person can see the new count in the console but finds the old count in the repository. Which value should the next deployment use, and what evidence would let the team decide?

Infrastructure as Code (IaC) describes infrastructure in files you can review, version and apply. Those files hold **desired state**: the resource settings you intend. The live system holds **actual state**: the resources and values you observe. A repository records the change to the definition. A deployment record can identify the target environment and the revision requested for it. A live read tells you what exists now.

**Lesson advice.** When a setting surprises you, compare those three records before choosing a repair.

## Declarative, Imperative, and Idempotent Thinking

An imperative instruction tells the system which actions to take. A declarative configuration describes the result you want and leaves the tool to work out the actions. A sequence can include an existence check. That makes idempotency a property of the operation and its scope.

**Hypothetical scenario:** A run finishes creating a worker, then stops before attaching its configuration. The retry has two possible instructions:

| Instruction | What the retry can do |
| --- | --- |
| Create another worker, then attach the configuration. | The instruction requests a second worker. |
| Ensure one worker named `preview` exists and has the configuration. | A reconciler that can identify the first worker can attach the missing configuration to it. |

An operation is **idempotent** when applying it repeatedly has the same intended effect as applying it once. In the second row, that effect is one configured worker with the same identity. A successful response to the first step alone cannot tell you whether the configuration step ran.

**Pause and predict.** On the retry, you find a worker called `preview` in a different environment. Which starting fact do you need before deciding what to change?

<details><summary>Check your reasoning</summary>

The worker's identity belongs to a target environment. A worker in staging cannot satisfy the example's desired state for production. A plan for production needs production's resource identity and observations.

</details>

## State, previews, and drift

In tools that keep a state record, state maps a resource declared in code to the identity of a real object. The live reading can still differ from the stored record. Import associates an existing resource with a configuration address.

| Input | Question it answers |
| --- | --- |
| Committed configuration and environment values | What did we intend for this target? |
| Tool state or API object identity | Which object does the declaration refer to? |
| Live query | What settings does that object have now? |
| Deployment record | Which revision was requested for this environment? |

A **plan** previews changes for a target. A plan can propose creating, updating, deleting or replacing resources. An **apply** performs the change. A plan shows what the tool proposes from the inputs it inspected. Live verification after apply checks which changes took effect.

**Hypothetical scenario:** A proposed disk size change produces a plan to replace a database. The proposed replacement includes removal of the existing database.

**Lesson advice.** Before approving the plan, identify the argument that caused replacement, the data that must survive and the recovery or migration path. Review the plan for the environment and revision that will actually be applied.

**Configuration drift** is a mismatch between the live settings and the desired settings. An out-of-band edit is one way it can arise. An interrupted apply can also leave live resources between the old and new definitions. The generated plan and live query show you differences. A change record helps you determine their origin.

**Lesson advice.** If the live change is intentional, put it into the declaration and review it. If the declaration is still the target, preview and apply it, then read the live value again. Record emergency changes before the next apply can overwrite them.

State files and saved plans can contain sensitive values. A backend must support locking before you can rely on a lock to coordinate writes.

**Lesson advice.** Restrict state and plan access. For shared state, check the backend's locking support. Before importing a resource, confirm its identity and plan how to recover the state record.

## Repository Layout, Environments, and Drift Control

A module packages a resource definition for reuse. Environment inputs let callers use the same definition with different values. Separate environment roots make the target explicit and can use separate backends and credentials.

**Hypothetical scenario:** A web service needs the same network and workload shape in staging and production. Staging should have one replica and production should have three. The two environments have separate credentials and state.

```text
infrastructure/
├── modules/
│   └── web-service/     shared definition
└── environments/
    ├── staging/        replicas = 1
    └── production/     replicas = 3
```

The shared module in this example takes a `replicas` input. The staging root passes 1 and the production root passes 3. Raising the production replica count edits one environment input. A change to the common workload template affects the configuration each caller uses.

**Lesson advice.** Group resources that share a lifecycle and owner. Keep sizing, network exposure and other risk-bearing settings visible as inputs. Put shared definitions behind an explicit interface and review each environment's plan before adopting a shared change.

**Pause and predict.** You discover a production-only network rule in a copied directory. What can you tell from the two files, and what would tell you whether the difference is intentional?

<details><summary>Check your reasoning</summary>

The files show the difference. A reviewed change with its reason and target would establish the team's intent. In the example layout, an intended exception can be a named production input with its own review history.

</details>

## The Review and Apply Workflow

**Lesson advice.** Use this order for a shared environment: write the desired change, preview it against the named target, check policy, review the plan, apply the reviewed change, and verify the live result. Put a reason in the review for each destructive operation and an explicit success check after apply.

Policy as code turns a rule into an executable check. An admission policy, for example, can reject a request when a condition on an incoming object fails. A policy check asks whether the requested configuration meets a rule. A Deployment rollout check watches for completion, which requires the updated replicas to be available.

**Hypothetical scenario:** Production Deployments must declare at least two replicas. A proposed configuration declares one. A policy configured to deny requests below that threshold can reject it.

**Lesson advice.** After a corrected request is accepted, check the rollout before announcing success.

**Lesson advice.** Check authorization and rollback before handing a pipeline write access. Give a write job the permissions it needs for its target and keep that job behind the team's approval step. If an operation replaces stored data, review a recovery or migration procedure alongside the change.

## Choosing tools by resource lifecycle

**Lesson advice.** Start by asking what the team needs to manage. For creating external infrastructure, check provider coverage, plan output and state ownership. For configuring existing machines, check inventory, module behavior and the result of a retry. For a service API, decide who owns the controller and where callers can observe status.

### IaC tool snapshot — as of 2026-12

**Lesson advice.** Verify these capabilities and licence terms against upstream before choosing a tool.

| Tool | What it manages | How you express the work |
| --- | --- | --- |
| [Ansible](https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_intro.html) | Configuration and deployment across machines | Playbooks organise tasks in order. Many modules check whether the desired condition is already met. |
| [AWS CloudFormation](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/Welcome.html) | AWS infrastructure in stacks | A template describes resources. A [change set](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html) previews proposed stack changes. |
| [Crossplane](https://raw.githubusercontent.com/crossplane/crossplane/main/README.md) | Applications and infrastructure through a control plane | The control plane exposes a configurable declarative API. |
| [OpenTofu](https://raw.githubusercontent.com/opentofu/opentofu/main/README.md) | Infrastructure through providers | OpenTofu is available under the [Mozilla Public License 2.0](https://raw.githubusercontent.com/opentofu/opentofu/main/LICENSE). The [Linux Foundation announced the project in September 2023](https://www.linuxfoundation.org/press/announcing-opentofu) following the Terraform licensing change. |
| [Pulumi](https://raw.githubusercontent.com/pulumi/pulumi/master/README.md) | Infrastructure defined in a program | Supported languages include TypeScript, Python and Go. |
| [Terraform](https://developer.hashicorp.com/terraform/intro) | Infrastructure through providers | Configuration declares resources for a plan and apply workflow. For an example of HashiCorp's Business Source License terms, see the [Terraform v1.14.0 licence file](https://raw.githubusercontent.com/hashicorp/terraform/v1.14.0/LICENSE). |

**Hypothetical scenario:** One team needs a managed database, another needs a package set on existing VMs, and a third wants developers to request standard infrastructure through an API. Which candidate from the table would you evaluate for each one, and what would rule it out?

<details><summary>Check your reasoning</summary>

**Lesson advice.** For the database, shortlist a provisioning tool and inspect the proposed replacement behavior. For the VMs, make retrying after one failed host part of the evaluation. For the service request, ask who will run the control plane and how the developer will learn whether the request succeeded. The shortlist can differ by lifecycle.

</details>

## Kubernetes as Infrastructure as Code

A Kubernetes Deployment describes a replica count and a Pod template. Its selector must match the template's labels. The `apps/v1` Deployment selector is immutable after creation. The Deployment manages ReplicaSets, which maintain Pods. If a Pod disappears while the desired replica count is unchanged, the ReplicaSet attempts to bring the count back up.

The exercise uses client-side `kubectl apply`. It computes changes using the file, the live object and the last-applied configuration annotation. A change to a field declared in the file, such as the exercise's `theme` value, can be overwritten when the file is applied again. The Deployment controller reconciles the Deployment stored in the API. It does not read the file on your computer.

**Pause and predict.** The API has accepted a Deployment, but the new Pods cannot pull their image. Which checks distinguish the desired replica count from actual readiness?

<details><summary>Check your reasoning</summary>

The Deployment's spec gives the desired replica count. Its status includes a count of ready replicas. Rollout status can report a rollout that is still in progress. Acceptance of the Deployment and readiness are separate checks.

</details>

## Did You Know?

- Kubernetes lets you reuse an object's name after deletion. The API assigns the new object a distinct UID, so the lab uses the UID to check object identity.
- A saved plan can contain values that were hidden when the tool displayed the plan in the terminal.

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Reviewing the file but missing a deletion in the plan | Inspect the action for each affected resource. Check recovery for anything that will be removed. |
| Committing a copied live object as the declaration | Keep the intended fields in the file. Read controller-populated status from the live object. |
| Treating a manual exception as evidence that the file is wrong | Compare the live state, recorded apply and reviewed intent before you choose a repair. |
| Copying an environment for a scaling difference | Make the difference a named input and keep the shared definition in one module. |

## Quiz

<details><summary>1. A job crashed after creating a worker. It has no record of attaching the configuration. What would let you retry without creating a second worker?</summary>

**Lesson advice.** Check the target and the live worker's identity. Use an operation that can check the settings on that same worker and apply only the missing configuration. The target state is one configured worker.

</details>

<details><summary>2. Staging needs a smaller workload, and production gets a different network rule. Where do those differences belong?</summary>

**Lesson advice.** Put them in the corresponding environment inputs. Keep the shared resource definition in a module, then review each environment plan for changes the module would introduce.

</details>

<details><summary>3. A Deployment has the declared replica count in its spec. How would you check whether the change is usable?</summary>

The spec describes the desired count. Deployment status can report ready replicas, and the rollout command reports rollout progress.

**Lesson advice.** Check the rollout and then verify the workload at the level your change requires. For a service change, test the service behavior in addition to reading its Deployment.

</details>

<details><summary>4. A timeout is 10 in the file and 30 live. The latest reviewed deploy used 10. What would make you preserve 30?</summary>

**Lesson advice.** Look for evidence that 30 was an intentional change for this target, such as an incident record or a later approved deployment. If the review confirms 30, update the declaration before the next apply. If the review confirms 10, apply the reviewed declaration and read the value again.

</details>

<details><summary>5. Your team configures packages on existing VMs and creates managed databases. What evidence would you ask for when comparing tools?</summary>

**Lesson advice.** For packages, test a retry on a host that already has the desired version. For a database, test whether the preview distinguishes an update from a replacement and where state is kept. Evaluate each tool against the lifecycle and failure you need it to handle.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team is reviewing a scaling change for a small web service. First establish a baseline and repeat the same apply. Then change the desired count in the file. Finally, simulate an emergency edit on a separate configuration object and investigate the difference. The ConfigMap in this exercise is a drift fixture. The web service and its Pods do not read it.

Predict the result before opening each command block. If a task fails, use its check to decide which input or observation to inspect next.

### Setup

**Lab tool snapshot — as of 2026-12.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kubectl v1.37.3](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest and checksums for its download assets. The lab pins the node and web server images by digest. Allow access to the image registries for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, kubeconfig and namespace. `iac_kubectl` calls the full `kubectl` command with that file, context and namespace. Setup records the Docker daemon and node identities to check before cleanup.

<details><summary>Setup commands</summary>

```bash
iac_local_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

iac_kubectl() {
  [[ -n ${IAC_NODE:-} && -s $IAC_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$IAC_CONFIG" --context "kind-$IAC_CLUSTER" --namespace iac-lab "$@"
}

iac_setup() {
  local clusters client temp_root
  [[ -z ${IAC_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  iac_local_docker || return 1
  IAC_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $IAC_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -Fx 'Client Version: v1.37.3' <<<"$client" || return 1
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  IAC_DIR=$(mktemp -d "${temp_root%/}/dojo-iac.XXXXXXXX") || return 1
  IAC_CLUSTER=dojo-iac-$(printf '%s' "${IAC_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  IAC_CONFIG=$IAC_DIR/kubeconfig
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$IAC_CLUSTER" "$IAC_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$IAC_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$IAC_CLUSTER" \
    --kubeconfig "$IAC_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  IAC_NODE=$(docker inspect --type container --format '{{.Id}}' "$IAC_CLUSTER-control-plane") || return 1
  [[ $IAC_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  iac_kubectl create namespace iac-lab
}

iac_setup
```

</details>

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

### Task 1. Establish the baseline

Create a Deployment called `iac-demo` from a file, then check whether one replica is ready. Before opening the solution, sketch the Deployment name and the matching selector and template label.

**Hint.** Find the Deployment name and compare the selector to the Pod template's labels.

**Next hint.** Use the spec for the desired count and status for the ready count.

<details><summary>Solution and verification</summary>

```bash
cat > "${IAC_DIR:?Complete Setup first}/deployment.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: iac-demo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: iac-demo
  template:
    metadata:
      labels:
        app: iac-demo
    spec:
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
EOF
iac_kubectl apply -f "$IAC_DIR/deployment.yaml"
iac_kubectl rollout status deployment/iac-demo --timeout=120s
iac_uid=$(iac_kubectl get deployment iac-demo -o jsonpath='{.metadata.uid}')
test -n "$iac_uid"
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.status.readyReplicas}')" = 1
```

The Deployment name identifies the object within the namespace. The selector and template label both use `app: iac-demo`. The UID gives you an object identity to check on the repeated apply. The last check succeeds when the ready count is 1.

**Lesson advice.** If the rollout times out, inspect why the Pod cannot become ready. For an image pull error, check the image reference and registry access before editing the replica count.

</details>

### Task 2. Reapply, preview and change the desired count

Predict whether applying the unchanged file changes the Deployment's UID. Then change the file to request two replicas. Check the preview before applying the edited file.

**Hint.** Compare the stored UID to the fresh read, and check the ready count separately.

**Next hint.** `kubectl diff` exits with 1 when it finds differences. Values greater than 1 mean the comparison or the diff command failed.

<details><summary>Solution and verification</summary>

```bash
iac_kubectl apply -f "$IAC_DIR/deployment.yaml"
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.metadata.uid}')" = "$iac_uid"
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.status.readyReplicas}')" = 1
sed 's/replicas: 1/replicas: 2/' "${IAC_DIR:?Complete Setup first}/deployment.yaml" > "$IAC_DIR/edit.yaml"
mv -- "${IAC_DIR:?Complete Setup first}/edit.yaml" "$IAC_DIR/deployment.yaml"
if KUBECTL_EXTERNAL_DIFF='' iac_kubectl diff -f "$IAC_DIR/deployment.yaml"; then
  false
else
  test "$?" -eq 1
fi
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.spec.replicas}')" = 1
iac_kubectl apply -f "$IAC_DIR/deployment.yaml"
iac_kubectl rollout status deployment/iac-demo --timeout=120s
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.spec.replicas}')" = 2
test "$(iac_kubectl get deployment iac-demo -o jsonpath='{.status.readyReplicas}')" = 2
```

The checks compare the Deployment UID with the saved UID and read the ready count after the unchanged apply. They read the live desired count after the preview, then check the desired and ready counts after applying the edited file.

</details>

### Task 3. Investigate and repair drift

Create a ConfigMap named `app-settings` with `theme: dark`. Simulate an out-of-band change to `light`. Imagine the incident log says the patch was a temporary workaround and must now be undone. Predict the live read and the diff before you restore the declared value.

**Hint.** The patch changes the API object. The file still supplies the declared value.

**Next hint.** Read the key's value directly from the ConfigMap's data, then preview what applying the file would change.

<details><summary>Solution and verification</summary>

```bash
cat > "${IAC_DIR:?Complete Setup first}/config.yaml" <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-settings
data:
  theme: "dark"
EOF
iac_kubectl apply -f "$IAC_DIR/config.yaml"
test "$(iac_kubectl get configmap app-settings -o jsonpath='{.data.theme}')" = dark
iac_kubectl patch configmap app-settings --type merge -p '{"data":{"theme":"light"}}'
test "$(iac_kubectl get configmap app-settings -o jsonpath='{.data.theme}')" = light
grep -Fx '  theme: "dark"' "${IAC_DIR:?Complete Setup first}/config.yaml"
if KUBECTL_EXTERNAL_DIFF='' iac_kubectl diff -f "$IAC_DIR/config.yaml"; then
  false
else
  test "$?" -eq 1
fi
iac_kubectl apply -f "$IAC_DIR/config.yaml"
test "$(iac_kubectl get configmap app-settings -o jsonpath='{.data.theme}')" = dark
```

Read the live value after each apply and after the patch. Compare it with the file and use the diff to preview the restore. Use the incident record to explain why restoring the declared value is the right repair in this exercise.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon or node, stop and recover the original context before retrying.

```bash
iac_cleanup() {
  local clusters node expected temp_root
  if [[ ! ${IAC_DIR##*/} =~ ^dojo-iac\.[[:alnum:]]{8}$ || -z ${IAC_DOCKER_ID:-} ]]; then
    echo 'No lab workspace recorded.' >&2
    return 1
  fi
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  if [[ $IAC_DIR != "${temp_root%/}"/dojo-iac.???????? ]]; then
    echo 'Lab workspace does not match the temporary directory used for Setup.' >&2
    return 1
  fi
  expected=dojo-iac-$(printf '%s' "${IAC_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  if [[ $IAC_CLUSTER != "$expected" || $IAC_CONFIG != "$IAC_DIR/kubeconfig" ]]; then
    echo 'Lab cluster or kubeconfig does not match the setup workspace.' >&2
    return 1
  fi
  iac_local_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$IAC_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$IAC_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$IAC_CLUSTER-control-plane") || return 1
    [[ -n ${IAC_NODE:-} && $node == "$IAC_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    if [[ -f $IAC_DIR/deployment.yaml ]]; then
      iac_kubectl delete --ignore-not-found -f "$IAC_DIR/deployment.yaml" || return 1
    fi
    if [[ -f $IAC_DIR/config.yaml ]]; then
      iac_kubectl delete --ignore-not-found -f "$IAC_DIR/config.yaml" || return 1
    fi
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$IAC_CLUSTER" --kubeconfig "$IAC_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$IAC_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$IAC_CONFIG" "$IAC_DIR/deployment.yaml" "$IAC_DIR/config.yaml" "$IAC_DIR/edit.yaml"; do
    if [[ -f $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$IAC_DIR" || return 1
  printf 'Lab cluster and workspace removed: %s\n' "$IAC_CLUSTER"
  unset IAC_CLUSTER IAC_DIR IAC_CONFIG IAC_NODE IAC_DOCKER_ID iac_uid
}

iac_cleanup
```

### Transfer

Suppose `light` was an approved emergency setting in production, and staging should stay on `dark`. Sketch which files you would change in the earlier two-environment layout. Name the input, the value for each environment and the live reads that would confirm both targets are correct.

<details><summary>Check your reasoning</summary>

**Lesson advice.** Keep one shared definition with a `theme` input. Set the production input to `light` and leave staging at `dark`. Attach the reason for the change to the production review. After applying the approved change, check the value and namespace in each environment's live object. Which preview or observation would catch accidentally applying the production input to staging?

</details>

### Success criteria

- [ ] Check the ready count after the first apply. Compare the Deployment UID and ready count before and after the repeat apply.
- [ ] Read the live desired count after the preview. After applying the edited file, check the desired and ready counts against the file.
- [ ] Read the ConfigMap value after each apply and after the patch. Compare the reads with the file and the patch.
- [ ] Confirm the lab cluster is gone and the private workspace has been removed.

## Sources

- [HashiCorp's introduction to infrastructure as code](https://developer.hashicorp.com/terraform/tutorials/aws-get-started/infrastructure-as-code)
- [Plan behavior and replacement previews](https://developer.hashicorp.com/terraform/cli/commands/plan)
- [Resource identity in state](https://developer.hashicorp.com/terraform/language/state/purpose)
- [Module interfaces and reuse](https://developer.hashicorp.com/terraform/language/modules/develop)
- [Kubernetes controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [Declarative object management](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [Deployment fields and rollout behavior](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Admission policy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)

## Next Module

[Module 1.2: GitOps](../module-1.2-gitops/)
