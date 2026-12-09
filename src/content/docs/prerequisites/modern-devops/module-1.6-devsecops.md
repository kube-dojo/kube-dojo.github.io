---
title: "Module 1.6: Security Practices (DevSecOps)"
slug: prerequisites/modern-devops/module-1.6-devsecops
sidebar:
  order: 7
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (planning estimate for reading, setup, practice and cleanup).
>
> **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/), [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/), [Module 1.3: CI/CD Pipelines](/prerequisites/modern-devops/module-1.3-cicd-pipelines/), [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-observability/), and [Module 1.5: Platform Engineering Concepts](/prerequisites/modern-devops/module-1.5-platform-engineering/).

## What You'll Be Able to Do

- **Design** a delivery sequence that places image identity, admission policy, secret handling, and runtime detection where the cited sources say each check can act.
- **Evaluate** privileged containers, hostPath volumes, Secrets stored unencrypted, cluster-admin bindings, and pods that start non-isolated for ingress and egress.
- **Implement** Pod Security Admission labels, a NetworkPolicy, and a namespace Role with a RoleBinding, using the Kubernetes v1.37 documentation cited below.
- **Compare** Trivy, OPA Gatekeeper, Kyverno, Falco, KubeLinter, Kubescape, and Sealed Secrets by the job each cited release describes.
- **Debug** a privileged Pod and a privileged Deployment under baseline enforcement, then run a Deployment that sets the restricted controls this lesson cites.

## Why This Module Matters

**Hypothetical scenario:** A pipeline publishes an image by tag, a namespace admits a privileged container, and a pipeline identity has list access to Secrets. The tag can move, the privileged container disables most security mechanisms, and Secret objects are stored unencrypted by default. Which of those three do you stop by pinning an image, which by rejecting a Pod, and which by narrowing list access?

**Lesson advice.** Pin the image when the running bits must stay fixed. Reject the Pod when the namespace label says violations are rejected. Narrow list access to Secrets, because that access fetches their contents. Use a runtime detector for behavior that those earlier checks do not describe.

The Pod Security Standards page names [Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md), [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md), and Kubewarden as other alternatives for enforcing policies that are being developed in the Kubernetes ecosystem. It lists them alphabetically and says the Kubernetes project authors are not responsible for those projects. This lesson cites Kyverno and OPA Gatekeeper again in the snapshot because the learning outcomes name them. It does not cite a Kubewarden release.

## Image identity

The [images](https://kubernetes.io/docs/concepts/containers/images/) page says tags identify different versions of the same series of images. Digests are a unique identifier for a specific version of an image. Digests are hashes of the image's content, and are immutable. Tags can be moved to point to different images, but digests are fixed. If you do not specify a tag, Kubernetes assumes you mean the tag `latest`. An image name with both a tag and a digest is pulled by the digest only. The same page says you should avoid `:latest` when deploying containers in production because it is harder to track which version is running and more difficult to roll back, and that you can specify a meaningful tag, a digest, or both.

**Pause and predict:** A Deployment stores `nginx:1.30.8-alpine` and no digest. The registry later moves that tag. What does the images page say can happen to the bits Kubernetes pulls?

<details><summary>What the images page says about a moved tag</summary>

Tags can be moved to point to different images. Digests are fixed. When an object stores both a tag and a digest, only the digest is used for pulling. `nginx:1.30.8-alpine` is not `:latest`. If you omit `imagePullPolicy` and the tag is not `:latest`, the page sets `imagePullPolicy` to `IfNotPresent`, and the kubelet skips pulling an image that is already present locally.

</details>

## Pod Security Standards

The [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) page defines three policies. They are cumulative and range from highly-permissive to highly-restrictive.

| Profile | What that page says |
| --- | --- |
| Privileged | Unrestricted policy, providing the widest possible level of permissions. This policy allows for known privilege escalations. |
| Baseline | Minimally restrictive policy which prevents known privilege escalations. Allows the default (minimally specified) Pod configuration. |
| Restricted | Heavily restricted policy, following current Pod hardening best practices. |

Baseline, as that page states it for the fields this lesson uses:

- Privileged Pods disable most security mechanisms and must be disallowed. The `privileged` field on containers, init containers, and ephemeral containers must be undefined or false.
- HostPath volumes must be forbidden. `spec.volumes[*].hostPath` must be undefined.

Restricted includes the baseline controls and, on Linux, the following controls from that page. The page says these Linux-only notes apply in v1.25+ for privilege escalation, seccomp, and capabilities:

- `allowPrivilegeEscalation` must be false.
- Containers must run as non-root. Container-level `runAsNonRoot` may be unset when the pod-level value is true.
- `runAsUser` must not be 0. Any non-zero value, or leaving it unset, is an allowed value.
- The seccomp profile must be set to `RuntimeDefault` or `Localhost`. An unset profile is prohibited. Container-level fields may be unset when the pod-level type is set to an allowed value.
- Containers must drop `ALL` capabilities. They may add back only `NET_BIND_SERVICE`, or leave `add` unset.
- Every volume must be one of `configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `persistentVolumeClaim`, `projected`, or `secret`.

The restricted list on that page does not name `readOnlyRootFilesystem` or container resource requests. The [security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) page defines `readOnlyRootFilesystem` separately: it mounts the container's root filesystem as read-only. That page also says `allowPrivilegeEscalation` defaults to true when it is unset on a container, and that false cannot be combined with a privileged container or with `CAP_SYS_ADMIN`. Its example sets `runAsUser` to 1000 for that example file. The Pod Security Standards page, not that example, is what says a restricted `runAsUser` may be any non-zero value.

## Pod Security Admission

[Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) is stable since Kubernetes v1.25. The page used here is part of the documentation for Kubernetes v1.37. Pod security restrictions are applied at the namespace level when pods are created. The built-in admission controller enforces the three Pod Security Standards levels.

A namespace selects a level with `pod-security.kubernetes.io/<MODE>: <LEVEL>`. `MODE` is `enforce`, `audit`, or `warn`. `LEVEL` is `privileged`, `baseline`, or `restricted`. An optional label `pod-security.kubernetes.io/<MODE>-version: <VERSION>` pins the policy to the version that shipped with a Kubernetes minor, or to `latest`. The page's example minor is v1.37.

| Mode | What the admission page says |
| --- | --- |
| enforce | Policy violations will cause the pod to be rejected. |
| audit | Policy violations add an audit annotation to the event recorded in the audit log, and are otherwise allowed. |
| warn | Policy violations trigger a user-facing warning, and are otherwise allowed. |

Pods are often created by a workload object such as a Deployment. The admission page says audit and warn are applied to those workload resources. Enforce mode is not applied to workload resources, only to the resulting pod objects.

The same page points readers who are upgrading from a version of Kubernetes that included PodSecurityPolicies to the migration guide. It does not, on that page, state a removal version for PodSecurityPolicy.

**Pause and predict:** You set `pod-security.kubernetes.io/enforce=baseline` on a namespace and apply a Deployment whose Pod template sets `privileged: true`. What does the admission page say is stored?

<details><summary>What enforce does to a Deployment and to a Pod</summary>

Enforce mode is not applied to the Deployment. It is applied to the resulting Pod objects. Policy violations cause the Pod to be rejected. Audit and warn, if you also set those labels, are the modes the page applies to the workload object.

</details>

**Lesson advice.** When you want a create to fail, send a Pod, or read the Pods a controller tried to create. Do not treat a successful Deployment apply as evidence that the Pod template passed enforce.

## Secrets and RBAC

The [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) page says Secret values are encoded as base64 strings and are stored unencrypted by default, but can be configured to be encrypted at rest. Secret objects are stored unencrypted in etcd, and the page says to configure encryption of Secret data in etcd. Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. A user who can create a Pod that uses a Secret can also see the value of that Secret.

The same page says to restrict Secret access to specific containers. It says you can use third-party Secrets store providers to keep your confidential data outside your cluster, and it describes the Kubernetes Secrets Store CSI Driver as a DaemonSet that lets the kubelet retrieve Secrets from external stores and mount them into specific Pods. This lesson does not configure that driver. The snapshot below quotes Sealed Secrets, which describes storing an encrypted object in git.

The [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) page says a Role or a ClusterRole contains rules that represent a set of permissions. A Role is namespaced. A ClusterRole is not. A RoleBinding grants the referenced permissions within one namespace. A ClusterRoleBinding applies cluster-wide. The user-facing role `cluster-admin` allows super-user access to perform any action on any resource. In a ClusterRoleBinding it gives full control over every resource in the cluster and in all namespaces. In a RoleBinding it gives full control over every resource in that namespace, including the namespace itself.

**Lesson advice.** Do not bind `cluster-admin` to a pipeline identity. Write a Role whose rules name the verbs and resources that identity needs.

## NetworkPolicy

The [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/) page says your cluster must use a network plugin that supports NetworkPolicy enforcement. Network policies are implemented by the network plugin. Creating a NetworkPolicy resource without a controller that implements it will have no effect.

By default, a pod is non-isolated for egress and for ingress. All outbound connections are allowed, and all inbound connections are allowed. A pod becomes isolated for a direction when any policy selects it and lists that direction in `policyTypes`. The allow rules that apply then combine additively. Policies do not conflict. If no policies exist in a namespace, all ingress and egress traffic is allowed to and from pods in that namespace.

The page's default-deny ingress example selects all pods, lists only `Ingress` in `policyTypes`, and does not allow any ingress. The page says that policy does not affect isolation for egress from any pod. The model is deny-by-default inside an isolated direction, with allow rules added on top. The page says the API does not express a separate explicit-deny object.

When the set of policies that applies to an existing connection changes, the page says it is implementation defined whether the change takes effect for that existing connection. It recommends not modifying policies, pods, or namespaces in ways that might affect existing connections.

**Pause and predict:** You create a NetworkPolicy, and the cluster's network plugin does not implement NetworkPolicy. What does the page say happens?

<details><summary>What a missing implementation does</summary>

Creating the resource without a controller that implements it has no effect. The page also says that posting a policy has no effect unless the chosen networking solution supports NetworkPolicy.

</details>

**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

## Supply-chain levels and attestations

The [SLSA v1.1 levels](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md) page, at tag v1.2, says SLSA is organized into a series of levels that provide increasing supply chain security guarantees. Levels are split into tracks. On the build track, provenance describes what entity built the artifact, what process they used, and what the inputs were.

| Build level | Requirements named on that page | Focus named on that page |
| --- | --- | --- |
| L0 | No requirements. L0 represents the lack of SLSA. | Not applicable |
| L1 | Provenance showing how the package was built. The L1 summary says this can prevent mistakes but is trivial to bypass or forge. | Mistakes, documentation |
| L2 | Signed provenance, generated by a hosted build platform. The L2 summary says forging it requires an explicit attack. | Tampering after the build |
| L3 | Hardened build platform. The L3 summary says forging it requires exploiting a vulnerability that is beyond the capabilities of most adversaries. | Tampering during the build |

The [in-toto Attestation Framework](https://raw.githubusercontent.com/in-toto/attestation/v1.2.0/README.md) README at v1.2.0 says it specifies how to generate verifiable claims about any aspect of how a piece of software is produced, so a consumer can validate origins and establish trust in the supply chain using in-toto attestations. That README is a specification description. It is not a statement that a particular image in this lesson carries an attestation.

**Lesson advice.** Ask which build level a team can meet today, and say what that level does not stop. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build and still describes most adversaries, not every adversary.

## Security-tool snapshot — as of 2026-12-09

Security-tool release tags used as examples are in this table. The exercise later pins its own kind and kubectl releases. These rows are peers. Each sentence is from that tag's README, or from the Pod Security Standards sentence already cited for Kyverno and OPA Gatekeeper.

| Project | Tag | What that tag's README says |
| --- | --- | --- |
| [Trivy](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) | v0.77.0 | A comprehensive and versatile security scanner. Targets include container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Scanners include OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md) | v3.23.1 | Native Kubernetes CRDs for instantiating a policy library (constraints), for extending that library (constraint templates), and for mutation. Also audit functionality and external data support. |
| [Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md) | v1.20.0 | A Kubernetes-native policy engine. It can validate, mutate, generate, and clean up resources, and it can verify container image signatures. It does not replace RBAC. It does not replace `ValidatingAdmissionPolicies` or `MutatingAdmissionPolicies`. The README calls it a CNCF incubating project. |
| [Falco](https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md) | 0.45.2 | A cloud native runtime security tool for Linux operating systems, designed to detect and alert on abnormal behavior and potential security threats in real time. It observes events, such as syscalls. The README calls it a graduated CNCF project. |
| [KubeLinter](https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md) | v0.8.3 | Analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests, and checks them against a variety of best practices, with a focus on production readiness and security. When a lint check fails, it reports recommendations and returns a non-zero exit code. |
| [Kubescape](https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md) | v4.0.21 | An open-source Kubernetes security platform for hardening, posture management, and runtime security across development and deployment. The README calls it a CNCF incubating project. |
| [Sealed Secrets](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md) | v0.41.2 | Encrypt a Secret into a SealedSecret, which is safe to store even in a public repository. The controller in the target cluster can decrypt it. Nobody else, not even the original author, can obtain the original Secret from the SealedSecret. |

**Lesson advice.** Match the failure to the row that describes that kind of check. Use Trivy when the question is about packages, known vulnerabilities, misconfigurations, or secrets in a target it lists. Use KubeLinter when the question is about static Kubernetes YAML. Use Gatekeeper or Kyverno when the question is about a policy object the cluster will apply, and keep RBAC for access. Use Falco when the question is about runtime behavior. Use Sealed Secrets when the question is how to store an encrypted Secret object in git. Re-read the pinned README before you rely on a command flag. This lesson does not teach those commands.

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating base64 as encryption | The good-practices page says base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Configure encryption at rest when Secret data in etcd must be encrypted. |
| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment. Read the Pod objects. |
| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |
| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |
| Calling `:latest` a pinned release | The images page says an omitted tag means `latest`, and that tags can move. |

## Quiz

**Q1.** A manifest sets `image: api:latest` and no digest. A teammate says the node will keep yesterday's bits because the Pod is already running. What does the images page let you say?

<details><summary>Answer</summary>

The manifest's tag is `:latest`. If you omit `imagePullPolicy`, the images page sets it to `Always`. `Always` means that every time the kubelet launches a container, it asks the runtime to pull the image. The page sets `imagePullPolicy` when the object is first created and does not update that field if the tag later changes. It does not say that an already-running container is restarted when a registry moves a tag.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart.

</details>

**Q2.** A namespace has `pod-security.kubernetes.io/enforce=restricted`. Someone applies a Deployment whose container leaves `allowPrivilegeEscalation` unset. Why is that template outside the restricted controls this lesson cites, even if the Deployment object is stored?

<details><summary>Answer</summary>

The Pod Security Standards page says restricted `allowPrivilegeEscalation` must be false. The security context page says an unset container value defaults to true. Enforce does not apply to the Deployment object. It applies to the Pods the controller creates, and those Pods are rejected when they violate the level.

</details>

**Q3.** A Secret manifest stores a long base64 string. A reviewer says that encoding means the value is encrypted at rest. What does the good-practices page say?

<details><summary>Answer</summary>

Secret values are encoded as base64 strings and are stored unencrypted by default. Base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Encryption at rest is a separate configuration the page tells you to set for Secret data in etcd.

</details>

**Q4.** A CI job is bound to `cluster-admin` with a RoleBinding in one namespace. Someone says the blast radius is the whole cluster because the role name contains "cluster". What does the RBAC page say?

<details><summary>Answer</summary>

In a RoleBinding, `cluster-admin` gives full control over every resource in that namespace, including the namespace itself. In a ClusterRoleBinding, the same role gives full control over every resource in the cluster and in all namespaces. The binding's scope is the difference the page states. Either binding is still super-user access inside its scope.

**Lesson advice.** Prefer a Role whose rules list the job's verbs and resources.

</details>

**Q5.** After you apply the documentation's default-deny ingress policy, an existing connection into a selected pod is still open. A teammate says the page guarantees that connection will close without a restart. What does the page say?

<details><summary>Answer</summary>

It is implementation defined whether a policy change takes effect for an existing connection. The page recommends not changing policies, pods, or namespaces in ways that might affect existing connections. It does not say that pods restart, and it does not say that every existing connection fails.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team is about to run a small web container on a private cluster. One manifest sets a privileged container. A second manifest is a Deployment with the same setting. A third manifest sets the restricted controls cited above and replaces the image command with `sleep`, because the command-and-arguments page says a command in the configuration overrides the image's default command. Predict which API objects will be stored before you open each solution.

The manifests in this exercise are lesson adaptations, except the NetworkPolicy file, which copies the documentation's default-deny ingress example and is applied in the lab namespace. They are not a claim that an upstream sample bundle ships these files together.

**Lab tool snapshot — as of 2026-12-09.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and [kubectl v1.37.3](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest used below. The web image is pinned by digest. Allow registry access for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, a private kubeconfig, and two namespaces. `dso_kubectl` calls `kubectl` with that kubeconfig and context. You pass the namespace on each command. Setup records the Docker daemon and node identities so cleanup can check them.

### Setup

<details><summary>Setup commands</summary>

```bash
dso_local_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

dso_kubectl() {
  [[ -n ${DSO_NODE:-} && -s $DSO_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$DSO_CONFIG" --context "kind-$DSO_CLUSTER" "$@"
}

dso_setup() {
  local clusters client temp_root
  [[ -z ${DSO_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  dso_local_docker || return 1
  DSO_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $DSO_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -Fx 'Client Version: v1.37.3' <<<"$client" || return 1
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  DSO_DIR=$(mktemp -d "${temp_root%/}/dojo-dso.XXXXXXXX") || return 1
  DSO_CLUSTER=dojo-dso-$(printf '%s' "${DSO_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  DSO_CONFIG=$DSO_DIR/kubeconfig
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$DSO_CLUSTER" "$DSO_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DSO_CLUSTER" \
    --kubeconfig "$DSO_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  DSO_NODE=$(docker inspect --type container --format '{{.Id}}' "$DSO_CLUSTER-control-plane") || return 1
  [[ $DSO_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  dso_kubectl create namespace dso-baseline
  dso_kubectl label namespace dso-baseline pod-security.kubernetes.io/enforce=baseline
  dso_kubectl create namespace dso-restricted
  dso_kubectl label namespace dso-restricted pod-security.kubernetes.io/enforce=restricted
}

dso_setup
```

</details>

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

### Task 1. Ask baseline enforcement about a privileged Pod

Predict the result of applying a Pod with `privileged: true` in `dso-baseline` before you open the solution.

**Hint.** Read the enforce row. A Pod is not a Deployment.

**Next hint.** The check looks for a stored Pod name and expects none.

<details><summary>Solution and verification</summary>

```bash
cat > "${DSO_DIR:?Complete Setup first}/insecure-pod.yaml" <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: dso-insecure
  namespace: dso-baseline
spec:
  containers:
  - name: web
    image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
    command: ["sleep", "3600"]
    securityContext:
      privileged: true
EOF
dso_kubectl get namespace dso-baseline -o yaml | grep -F 'pod-security.kubernetes.io/enforce: baseline'
if dso_kubectl apply -f "$DSO_DIR/insecure-pod.yaml"; then
  echo 'baseline namespace stored the privileged pod' >&2
  false
fi
test -z "$(dso_kubectl get pod dso-insecure -n dso-baseline --ignore-not-found -o name)"
```

The namespace label is the baseline enforce label from setup. The Pod sets `privileged: true`, which the baseline profile disallows. The apply check passes when that apply does not succeed. The last check passes when no Pod object of that name is stored.

</details>

### Task 2. Compare a Deployment that uses the same container

Predict whether `dso-baseline` stores the Deployment object, and whether it stores a Pod for that Deployment.

**Hint.** Enforce applies to the Pod objects a controller creates.

**Next hint.** Wait until a ReplicaSet exists, and keep checking that no Pod name is stored.

<details><summary>Solution and verification</summary>

```bash
cat > "${DSO_DIR:?Complete Setup first}/insecure-deploy.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: dso-insecure
  namespace: dso-baseline
spec:
  replicas: 1
  selector:
    matchLabels:
      app: dso-insecure
  template:
    metadata:
      labels:
        app: dso-insecure
    spec:
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
        command: ["sleep", "3600"]
        securityContext:
          privileged: true
EOF
dso_kubectl apply -f "$DSO_DIR/insecure-deploy.yaml"
test -n "$(dso_kubectl get deployment dso-insecure -n dso-baseline -o name)"
dso_insecure_absent() {
  local i pods
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    pods=$(dso_kubectl get pods -n dso-baseline -l app=dso-insecure --ignore-not-found -o name)
    if [[ -n $pods ]]; then
      echo 'baseline namespace stored a pod for the insecure deployment' >&2
      return 1
    fi
    if dso_kubectl get rs -n dso-baseline -o name | grep -q .; then
      return 0
    fi
    sleep 5
  done
  echo 'no ReplicaSet appeared for the insecure deployment' >&2
  return 1
}
dso_insecure_absent
```

The Deployment object is stored. The function returns successfully when a ReplicaSet is present and no Pod with the insecure label is stored. Twelve tries, five seconds apart, give the controller time to create the ReplicaSet.

</details>

### Task 3. Run a restricted Deployment

Predict which restricted fields the manifest must set so a Pod in `dso-restricted` can be created. Then check that the Deployment controller reports the rollout done.

**Hint.** Set `allowPrivilegeEscalation` to false, drop `ALL`, run as a non-zero user, and set seccomp.

**Next hint.** The container `command` overrides the image command. This manifest runs `sleep`, not the image's default server.

<details><summary>Solution and verification</summary>

```bash
cat > "${DSO_DIR:?Complete Setup first}/secure-deploy.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: dso-secure
  namespace: dso-restricted
spec:
  replicas: 1
  selector:
    matchLabels:
      app: dso-web
  template:
    metadata:
      labels:
        app: dso-web
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile:
          type: RuntimeDefault
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
        command: ["sleep", "3600"]
        securityContext:
          allowPrivilegeEscalation: false
          capabilities:
            drop: ["ALL"]
EOF
dso_kubectl apply -f "$DSO_DIR/secure-deploy.yaml"
dso_kubectl rollout status deployment/dso-secure -n dso-restricted --timeout=180s
test -n "$(dso_kubectl get pod -n dso-restricted -l app=dso-web -o name)"
```

Pod-level `runAsNonRoot`, `runAsUser` 1000, and `seccompProfile.type` `RuntimeDefault` are restricted controls cited above. The container sets `allowPrivilegeEscalation` to false and drops `ALL`. The image reference includes a digest. `rollout status` is how this exercise waits. The last check passes when a Pod with the web label has a name.

**Lesson advice.** If the rollout times out, read the Pod before you change the digest in the manifest. Enforce rejects a Pod that violates the level. An image reference that includes a digest is pulled by that digest.

</details>

### Task 4. Store a NetworkPolicy and a narrow Role

Predict which connections the default-deny ingress example selects, and which permissions the Role names. This task does not send traffic and does not call `kubectl auth can-i`.

**Hint.** The example lists `Ingress` only. The Role names `get` and `list` on pods.

**Next hint.** Read the objects back from the restricted namespace.

<details><summary>Solution and verification</summary>

```bash
cat > "${DSO_DIR:?Complete Setup first}/netpol.yaml" <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF
cat > "${DSO_DIR:?Complete Setup first}/sa.yaml" <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: dso-reader
  namespace: dso-restricted
EOF
cat > "${DSO_DIR:?Complete Setup first}/role.yaml" <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: dso-pod-reader
  namespace: dso-restricted
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list"]
EOF
cat > "${DSO_DIR:?Complete Setup first}/binding.yaml" <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: dso-pod-reader
  namespace: dso-restricted
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: dso-pod-reader
subjects:
- kind: ServiceAccount
  name: dso-reader
  namespace: dso-restricted
EOF
dso_kubectl apply -n dso-restricted -f "$DSO_DIR/netpol.yaml"
dso_kubectl apply -f "$DSO_DIR/sa.yaml"
dso_kubectl apply -f "$DSO_DIR/role.yaml"
dso_kubectl apply -f "$DSO_DIR/binding.yaml"
dso_kubectl get networkpolicy default-deny-ingress -n dso-restricted -o yaml | grep -F 'name: default-deny-ingress'
dso_kubectl get role dso-pod-reader -n dso-restricted -o yaml | grep -F 'pods'
dso_kubectl get rolebinding dso-pod-reader -n dso-restricted -o yaml | grep -F 'kind: Role'
```

The NetworkPolicy file matches the documentation example: an empty pod selector and a policyTypes list containing Ingress. The Role rules name get and list on pods. The RoleBinding file points its role reference at the Role named dso-pod-reader. The live read is checked for that name and for a Role kind. None of these checks send traffic or evaluate an impersonated identity.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon or node, stop and recover the original context before retrying.

```bash
dso_cleanup() {
  local clusters node expected temp_root file
  if [[ ! ${DSO_DIR##*/} =~ ^dojo-dso\.[[:alnum:]]{8}$ || -z ${DSO_DOCKER_ID:-} ]]; then
    echo 'No lab workspace recorded.' >&2
    return 1
  fi
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  if [[ $DSO_DIR != "${temp_root%/}"/dojo-dso.???????? ]]; then
    echo 'Lab workspace does not match the temporary directory used for Setup.' >&2
    return 1
  fi
  expected=dojo-dso-$(printf '%s' "${DSO_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  if [[ $DSO_CLUSTER != "$expected" || $DSO_CONFIG != "$DSO_DIR/kubeconfig" ]]; then
    echo 'Lab cluster or kubeconfig does not match the setup workspace.' >&2
    return 1
  fi
  dso_local_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$DSO_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$DSO_CLUSTER-control-plane") || return 1
    [[ -n ${DSO_NODE:-} && $node == "$DSO_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    for file in insecure-pod.yaml insecure-deploy.yaml secure-deploy.yaml netpol.yaml sa.yaml role.yaml binding.yaml; do
      if [[ -f $DSO_DIR/$file ]]; then
        dso_kubectl delete --ignore-not-found -f "$DSO_DIR/$file" || return 1
      fi
    done
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DSO_CLUSTER" --kubeconfig "$DSO_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$DSO_CONFIG" "$DSO_DIR"/insecure-pod.yaml "$DSO_DIR"/insecure-deploy.yaml "$DSO_DIR"/secure-deploy.yaml "$DSO_DIR"/netpol.yaml "$DSO_DIR"/sa.yaml "$DSO_DIR"/role.yaml "$DSO_DIR"/binding.yaml; do
    if [[ -f $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$DSO_DIR" || return 1
  printf 'Lab cluster and workspace removed: %s\n' "$DSO_CLUSTER"
  unset DSO_CLUSTER DSO_DIR DSO_CONFIG DSO_NODE DSO_DOCKER_ID
}

dso_cleanup
```

### Transfer

The Compare outcome asks you to match one failure to the snapshot row whose README describes that kind of check.

A restricted Deployment is running. An hour later the process starts a shell you did not put in the container command. The image digest has not changed. Which snapshot row describes a tool that observes runtime events such as syscalls, and which rows describe checks that could have run before the Pod was admitted? Say what each of those earlier checks would not have seen in this scenario.

<details><summary>Check your reasoning</summary>

**Lesson advice.** Falco's README describes real-time detection of abnormal behavior and says Falco observes events such as syscalls. Trivy and KubeLinter describe earlier checks: known vulnerabilities, secrets, misconfigurations, and static YAML. Gatekeeper and Kyverno describe policy objects. None of those earlier rows say they observe a syscall from a process that was already admitted. Re-read the pinned README before you treat a row as a command you can run.

</details>

### Success criteria

- [ ] In `dso-baseline`, confirm the privileged Pod apply does not leave a Pod object named `dso-insecure`.
- [ ] Confirm the insecure Deployment object is stored, a ReplicaSet appears, and no Pod with label `app=dso-insecure` is stored.
- [ ] Confirm `rollout status` for `dso-secure` finishes and a Pod labelled `app=dso-web` has a name.
- [ ] Read back the NetworkPolicy named default-deny-ingress and the RoleBinding. Do not claim that traffic changed.
- [ ] Confirm the lab cluster is gone and the private workspace has been removed.

## Sources

- [Container images](https://kubernetes.io/docs/concepts/containers/images/)
- [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/)
- [Security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Define a command and arguments](https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/)
- [SLSA v1.1 levels at tag v1.2](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md)
- [in-toto Attestation Framework v1.2.0](https://raw.githubusercontent.com/in-toto/attestation/v1.2.0/README.md)
- [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)
- [OPA Gatekeeper v3.23.1 README](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md)
- [Kyverno v1.20.0 README](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md)
- [Falco 0.45.2 README](https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md)
- [KubeLinter v0.8.3 README](https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md)
- [Kubescape v4.0.21 README](https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md)
- [Sealed Secrets v0.41.2 README](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md)
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Kubernetes v1.37.3 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md)
- [Install kubectl on Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/)

## Next Module

[Module 0.1: Cluster Setup](/k8s/cka/part0-environment/module-0.1-cluster-setup/)
