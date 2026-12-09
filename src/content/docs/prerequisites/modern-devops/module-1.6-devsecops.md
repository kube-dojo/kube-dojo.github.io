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

- **Design** a delivery sequence that places image identity, admission policy, secret handling, supply-chain build levels, and runtime detection where the cited sources say each check can act.
- **Evaluate** privileged containers, hostPath volumes, Secrets stored unencrypted, cluster-admin bindings, and pods that start non-isolated for ingress and egress.
- **Implement** Pod Security Admission labels, a NetworkPolicy, and a namespace Role with a RoleBinding, using the Kubernetes v1.37 documentation cited below.
- **Compare** Trivy, OPA Gatekeeper, Kyverno, Falco, KubeLinter, Kubescape, and Sealed Secrets by the job each cited release describes.
- **Debug** a privileged Pod and a privileged Deployment under baseline enforcement, then run a Deployment that sets the restricted controls cited below.

## Why This Module Matters

**Hypothetical scenario:** A pipeline publishes an image by tag, a namespace admits a privileged container, and a pipeline identity has list access to Secrets. The tag can move, the privileged container disables most security mechanisms, and Secret objects are stored unencrypted by default. Which of those three do you stop by pinning an image, which by rejecting a Pod, and which by narrowing list access?

<details><summary>Where each of the three checks acts</summary>

**Lesson advice.** Pin the image by digest when the running bits must stay fixed. Reject the Pod when the namespace enforce label says violations are rejected. Narrow list access to Secrets. That access fetches their contents. Use a runtime detector for behavior that those earlier checks do not describe.

</details>

```mermaid
flowchart LR
  Image["Image: a tag can move and a digest is fixed"] --> Admit["Admission: enforce rejects a violating Pod"]
  Admit --> Secret["Secrets: list access fetches contents"]
  Secret --> Runtime["Runtime: Falco observes events such as syscalls"]
```

**Lesson advice.** Start with the image name on this page. A tag can move and a digest is fixed. Read that name beside [Module 1.3: CI/CD Pipelines](/prerequisites/modern-devops/module-1.3-cicd-pipelines/).

## Image identity

[Image names](https://kubernetes.io/docs/concepts/containers/images/) use a tag or a digest. Tags identify different versions of the same series of images. Digests are a unique identifier for a specific version of an image. Digests are hashes of the image's content, and are immutable. Tags can be moved to point to different images, but digests are fixed. If you do not specify a tag, Kubernetes assumes you mean the tag `latest`. An image name with both a tag and a digest is pulled by the digest only: only the digest is used for pulling. Avoid the `:latest` tag when deploying containers in production, because it is harder to track which version of the image is running and more difficult to roll back. Specify a meaningful tag, a digest, or both.

When you omit `imagePullPolicy` and the tag is `:latest`, or you omit the tag, Kubernetes sets `imagePullPolicy` to `Always`. `Always` means that every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. When you omit `imagePullPolicy` and the tag is not `:latest`, Kubernetes sets `imagePullPolicy` to `IfNotPresent`. That policy causes the kubelet to skip pulling an image if it already exists. The same `IfNotPresent` default applies when the reference includes a digest. Kubernetes sets `imagePullPolicy` when the object is first created, and does not update that field if the image's tag or digest later changes.

**Pause and predict:** A Deployment stores `nginx:1.30.8-alpine` and no digest. The registry later moves that tag. A second object stores that same tag and a digest. Which reference can pull different bits, and which pull stays on one digest?

<details><summary>Moved tag versus a digest</summary>

Tags can be moved to point to different images. Digests are fixed. Only the digest is used for pulling when the name stores both. `nginx:1.30.8-alpine` is not `:latest`. When you omit `imagePullPolicy` and the tag is not `:latest`, Kubernetes sets `imagePullPolicy` to `IfNotPresent`. That policy causes the kubelet to skip pulling an image if it already exists. `Always`, the `:latest` default, pulls when the kubelet launches a container. Kubernetes sets `imagePullPolicy` when the object is first created and does not update it if the tag later changes.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: when `imagePullPolicy` is `Always`, a pull runs when the kubelet launches a container.

</details>

## Pod Security Standards

The [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) define three policies. They are cumulative and range from highly-permissive to highly-restrictive.

[Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md), [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md), and Kubewarden are separate projects that can enforce policy. The Pod Security Standards list them alphabetically. The Kubernetes project authors aren't responsible for these projects.

**Lesson advice.** Use these three levels when you choose what a namespace will reject. Read the namespace label in the next section beside [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/).

| Profile | Policy |
| --- | --- |
| Privileged | Unrestricted policy, providing the widest possible level of permissions. This policy allows for known privilege escalations. |
| Baseline | Minimally restrictive policy which prevents known privilege escalations. Allows the default (minimally specified) Pod configuration. |
| Restricted | Heavily restricted policy, following current Pod hardening best practices. |

Baseline, for privileged and HostPath:

- Privileged Pods disable most security mechanisms and must be disallowed. The `privileged` field on containers, init containers, and ephemeral containers must be undefined or false. Under the Privileged policy, a Pod can bypass typical container isolation mechanisms. Baseline is the level that disallows that field.
- HostPath volumes must be forbidden. `spec.volumes[*].hostPath` must be undefined. A set `hostPath` field is a baseline violation on its own, even when `privileged` is false.

Restricted includes the baseline controls and, on Linux from v1.25 onward, these controls for capabilities, privilege escalation, and seccomp:

- Linux capabilities give a process some privileges, but not all the privileges of the root user. Containers must drop `ALL` capabilities, and may add back only `NET_BIND_SERVICE`, or leave `add` undefined.
- `allowPrivilegeEscalation` must be false. That field controls whether a process can gain more privileges than its parent process. When the field is unset on a container, it defaults to true. `false` cannot be combined with a privileged container or with `CAP_SYS_ADMIN`.
- Containers must be required to run as non-root users. Container-level `runAsNonRoot` may be undefined when the pod-level value is true.
- Containers must not set `runAsUser` to 0. Any non-zero value, or leaving it undefined, is an allowed value. The security-context example uses 1000. Restricted allows any non-zero value.
- Seccomp filters a process's system calls. The seccomp profile must be explicitly set to `RuntimeDefault` or `Localhost`. Both the `Unconfined` profile and the absence of a profile are prohibited. Container-level fields may be undefined when the pod-level type is set to an allowed value.
- Every volume must be one of `configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `persistentVolumeClaim`, `projected`, or `secret`.

`readOnlyRootFilesystem` mounts the container's root filesystem as read-only. It is a [security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) setting. The restricted policy's required controls are the ones named above.

Pod-level fields and container-level fields are different objects. This manifest places `runAsNonRoot`, `runAsUser`, and `seccompProfile` on the pod, and `allowPrivilegeEscalation` plus `capabilities` on the container:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: restricted-fields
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
```

**Pause and predict:** A baseline namespace receives a Pod whose only extra field is `spec.volumes[*].hostPath`. `privileged` is false. Does baseline allow that volume?

<details><summary>HostPath under baseline</summary>

HostPath volumes must be forbidden. `spec.volumes[*].hostPath` must be undefined. A false `privileged` field does not make that volume allowed.

</details>

## Pod Security Admission

[Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) is stable since Kubernetes v1.25. These rules are the Kubernetes v1.37 documentation. Pod security restrictions are applied at the namespace level when pods are created. The built-in admission controller enforces the three Pod Security Standards levels.

A namespace selects a level with `pod-security.kubernetes.io/<MODE>: <LEVEL>`. `MODE` is `enforce`, `audit`, or `warn`. `LEVEL` is `privileged`, `baseline`, or `restricted`. An optional label `pod-security.kubernetes.io/<MODE>-version: <VERSION>` pins the policy to the version that shipped with a Kubernetes minor, or to `latest`. The documented example minor is v1.37.

| Mode | Effect |
| --- | --- |
| enforce | Policy violations will cause the pod to be rejected. |
| audit | Policy violations add an audit annotation to the event recorded in the audit log, and are otherwise allowed. |
| warn | Policy violations trigger a user-facing warning, and are otherwise allowed. |

Pods are often created by a workload object such as a Deployment. The workload object defines a Pod template, and a controller creates Pods from that template. Audit and warn are applied to those workload resources. Enforce mode is not applied to workload resources, only to the resulting pod objects.

**Pause and predict:** You set `pod-security.kubernetes.io/enforce=baseline` on a namespace and apply a Deployment whose Pod template sets `privileged: true`. Which object can be stored, and which object is rejected?

<details><summary>Enforce on a Deployment and on a Pod</summary>

Enforce mode is not applied to the Deployment. It is applied to the resulting Pod objects. Policy violations cause the Pod to be rejected. Audit and warn, when those labels are also set, are applied to the workload object.

</details>

**Lesson advice.** When you want a create to fail, send a Pod. Policy violations cause that Pod to be rejected. A Deployment can still be stored. Check that no Pod name exists, and read the ReplicaSet the controller created. Do not describe a missing Pod as a digest problem. A missing Pod is not, by itself, proof that enforce was the only check.

```mermaid
flowchart LR
  Manifest["Manifest"] --> Apply["Apply"]
  Apply --> Stored{"Was a Pod stored?"}
  Stored -->|No| Reject["No Pod object was stored"]
  Reject --> Read["Read the ReplicaSet"]
  Stored -->|Yes| Running["A process is running"]
  Running --> Watch["Falco can observe syscalls"]
```

**Lesson advice.** Place the check where it can still change the outcome. A digest fixes the bits that a pull uses. Enforce rejects a violating Pod and is not applied to the Deployment. List access fetches Secret contents. Falco observes a process that is already running.

## Secrets and RBAC

[Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) state that Secret values are encoded as base64 strings and are stored unencrypted by default, but can be configured to be encrypted at rest. Secret objects are stored unencrypted in etcd. Configure encryption of Secret data in etcd when that data must be encrypted. Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. A user who can create a Pod that uses a Secret can also see the value of that Secret.

Restrict Secret access to specific containers. Third-party Secrets store providers can keep confidential data outside the cluster. The Kubernetes Secrets Store CSI Driver is a DaemonSet that lets the kubelet retrieve Secrets from external stores and mount them into specific Pods. [Sealed Secrets](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md) encrypts a Secret into a SealedSecret, which is safe to store even in a public repository.

```mermaid
flowchart TD
  S["Secret values"]
  S --> B64["Encoded as base64 and stored unencrypted by default"]
  S --> Etcd["Secret objects are stored unencrypted in etcd"]
  S --> Rest["Configure encryption of Secret data in etcd"]
  S --> List["List access fetches the contents"]
  S --> Seal["Sealed Secrets: an encrypted object stored in git"]
  S --> Csi["Secrets Store CSI Driver: the kubelet mounts an external Secret"]
```

A [Role or a ClusterRole](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) contains rules that represent a set of permissions. A Role is namespaced. A ClusterRole is not. A RoleBinding grants the referenced permissions within one namespace. A ClusterRoleBinding applies cluster-wide. Subjects can be users, groups, or ServiceAccounts. The user-facing role `cluster-admin` allows super-user access to perform any action on any resource. When used in a ClusterRoleBinding, it gives full control over every resource in the cluster and in all namespaces. When used in a RoleBinding, it gives full control over every resource in the role binding's namespace, including the namespace itself.

A Role names verbs and resources. A RoleBinding's `subjects` list points at who receives those rules, and `roleRef` points at the Role. This binding grants `get` and `list` on pods to one ServiceAccount:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: example
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader
  namespace: example
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: pod-reader
subjects:
- kind: ServiceAccount
  name: reader
  namespace: example
```

**Lesson advice.** Do not bind `cluster-admin` to a pipeline identity. Write a Role whose rules name the verbs and resources that identity needs.

## NetworkPolicy

A cluster must use a [network plugin that supports NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/). Network policies are implemented by the network plugin. Creating a NetworkPolicy resource without a controller that implements it will have no effect.

By default, a pod is non-isolated for egress and for ingress. All outbound connections are allowed, and all inbound connections are allowed. A pod becomes isolated for a direction when any policy selects it and lists that direction in `policyTypes`. The allow rules that apply then combine additively. Policies do not conflict. If no policies exist in a namespace, all ingress and egress traffic is allowed to and from pods in that namespace.

The default-deny ingress example selects all pods, lists only `Ingress` in `policyTypes`, and does not allow any ingress. That policy does not affect isolation for egress from any pod. When a pod is isolated for ingress, the only allowed connections into the pod are those from the pod's node and those allowed by the ingress list of some NetworkPolicy that applies to the pod for ingress. The effects of those ingress lists combine additively. Network policies do not conflict; they are additive.

That documented example is:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
```

When the set of NetworkPolicies that applies to an existing connection changes, it is implementation defined whether the change will take effect for that existing connection. It is recommended not to modify policies, pods, or namespaces in ways that might affect existing connections.

**Pause and predict:** You create a NetworkPolicy, and the cluster's network plugin does not implement NetworkPolicy. What changes for existing packets?

<details><summary>A policy with no implementation</summary>

Creating the resource without a controller that implements it has no effect. Posting a policy has no effect unless the chosen networking solution supports NetworkPolicy.

</details>

**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

```mermaid
flowchart TD
  Start["What are you checking?"]
  Start --> Image["A tag and no digest"]
  Start --> Pod["A privileged container or a HostPath volume"]
  Start --> Secret["Base64 in a Secret, or list access"]
  Start --> Net["A pod open to every connection"]
  Start --> Run["A new process after the Pod is running"]
  Image --> Pin["Pin a digest"]
  Pod --> Level["Baseline forbids privileged and HostPath. Enforce rejects the Pod."]
  Secret --> Enc["Base64 is not encryption. List access fetches contents."]
  Net --> Pol["Isolate a direction only when a controller implements NetworkPolicy"]
  Run --> Falco["Falco observes events such as syscalls"]
```

## Supply-chain levels and attestations

**Lesson advice.** The image digest above fixes the bits a pull uses. The levels in this section say what forging a build record takes. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build.

[SLSA v1.1 levels](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md), at tag v1.2, organize SLSA into a series of levels that provide increasing supply chain security guarantees. Levels are split into tracks. On the build track, provenance describes what entity built the artifact, what process they used, and what the inputs were.

| Build level | Requirements | Focus |
| --- | --- | --- |
| L0 | No requirements. L0 represents the lack of SLSA. | Not applicable |
| L1 | Provenance showing how the package was built. The L1 summary says this can prevent mistakes but is trivial to bypass or forge. | Mistakes, documentation |
| L2 | Signed provenance, generated by a hosted build platform. The L2 summary says forging it requires an explicit attack. | Tampering after the build |
| L3 | Hardened build platform. The L3 summary says forging it requires exploiting a vulnerability that is beyond the capabilities of most adversaries. | Tampering during the build |

The [in-toto Attestation Framework](https://raw.githubusercontent.com/in-toto/attestation/v1.2.0/README.md) at v1.2.0 provides a specification for generating verifiable claims about any aspect of how a piece of software is produced. Consumers or users of software can then validate the origins of the software and establish trust in its supply chain, using in-toto attestations.

**Lesson advice.** Ask which build level a team can meet today, and say what that level does not stop. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build and still describes most adversaries, not every adversary.

## Security-tool snapshot — as of 2026-12-09

Security-tool release tags used as examples are in this table, as of 2026-12-09. Each row is one peer example, not a ranking. The exercise later pins its own kind and kubectl releases.

| Project | Tag | Job at that tag |
| --- | --- | --- |
| [Trivy](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) | v0.77.0 | A comprehensive and versatile security scanner. Targets include container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Scanners include OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md) | v3.23.1 | Native Kubernetes CRDs for instantiating a policy library (constraints), for extending that library (constraint templates), and for mutation. Also audit functionality and external data support. |
| [Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md) | v1.20.0 | A Kubernetes-native policy engine. It can validate, mutate, generate, and clean up resources, and it can verify container image signatures. It does not replace RBAC. It does not replace `ValidatingAdmissionPolicies` or `MutatingAdmissionPolicies`. The README calls it a CNCF incubating project. |
| [Falco](https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md) | 0.45.2 | A cloud native runtime security tool for Linux operating systems, designed to detect and alert on abnormal behavior and potential security threats in real-time. It observes events, such as syscalls. The README calls it a graduated CNCF project. |
| [KubeLinter](https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md) | v0.8.3 | Analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests, and checks them against a variety of best practices, with a focus on production readiness and security. When a lint check fails, it reports recommendations and returns a non-zero exit code. |
| [Kubescape](https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md) | v4.0.21 | An open-source Kubernetes security platform for hardening, posture management, and runtime security across development and deployment. The README calls it a CNCF incubating project. |
| [Sealed Secrets](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md) | v0.41.2 | Encrypt a Secret into a SealedSecret, which is safe to store even in a public repository. The controller in the target cluster can decrypt it. Nobody else, not even the original author, can obtain the original Secret from the SealedSecret. |

**Lesson advice.** Order these checks by when each one can still change the outcome. Scan the image and the YAML first. Then apply a policy object. Enforce can still reject the Pod. Falco observes syscalls after a process is running.

```mermaid
flowchart LR
  Img["Trivy: image, packages, vulnerabilities, secrets"] --> Yaml["KubeLinter: Kubernetes YAML"]
  Yaml --> Posture["Kubescape: hardening and posture"]
  Posture --> Policy["Gatekeeper or Kyverno: a policy object"]
  Policy --> Admit["Enforce: reject a violating Pod"]
  Admit --> Live["Falco: syscalls from a running process"]
```

```mermaid
flowchart TD
  subgraph Detect ["While the process runs"]
    F["Falco observes events such as syscalls"]
    F --> Alert["Detects and alerts on abnormal behavior"]
  end
  E["Enforce rejects the Pod"]
  K["Kyverno validates, mutates, generates, and cleans up using admission controls and background scans"]
  G["Gatekeeper instantiates constraints and has audit functionality"]
```

**Lesson advice.** Match the failure to the row that describes that kind of check. Use Trivy when the question is about packages, known vulnerabilities, misconfigurations, or secrets in a target it lists. Use KubeLinter when the question is about static Kubernetes YAML. Use Kubescape when the question is hardening, posture management, or runtime security across development and deployment. Use Gatekeeper or Kyverno when the question is about a policy object the cluster will apply, and keep RBAC for access. Use Falco when the question is about runtime behavior, including syscalls. Use Sealed Secrets when the question is how to store an encrypted Secret object in git. Open the pinned README before you rely on a command flag.

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating base64 as encryption | Base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Configure encryption of Secret data in etcd when that data must be encrypted. |
| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment. Policy violations cause the Pod to be rejected. Check that no Pod name exists, and read the ReplicaSet. |
| Adding a HostPath volume under baseline | HostPath volumes must be forbidden. `spec.volumes[*].hostPath` must be undefined. |
| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |
| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |
| Calling `:latest` a pinned release | An omitted tag means `latest`, and tags can move. |

## Quiz

**Q1.** A manifest sets `image: api:latest` and no digest. The Pod is already running. A teammate says the node will keep yesterday's bits the next time the kubelet launches that container. What does `Always` do on that launch, and what changes if the reference also stores a digest?

<details><summary>Answer</summary>

The manifest's tag is `:latest`. If you omit `imagePullPolicy`, Kubernetes sets it to `Always`. `Always` means that every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. Kubernetes sets `imagePullPolicy` when the object is first created and does not update that field if the tag or digest later changes. When the name stores both a tag and a digest, only the digest is used for pulling.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: when `imagePullPolicy` is `Always`, a pull runs when the kubelet launches a container.

</details>

**Q2.** A namespace has `pod-security.kubernetes.io/enforce=restricted`. Someone applies a Deployment whose container leaves `allowPrivilegeEscalation` unset, and the Deployment object is stored. What happens to the Pod the controller creates, and which default decides the unset field?

<details><summary>Answer</summary>

Restricted `allowPrivilegeEscalation` must be false. An unset container value defaults to true. Enforce does not apply to the Deployment object. It applies to the Pods the controller creates, and policy violations cause those Pods to be rejected.

</details>

**Q3.** A Secret manifest stores a long base64 string. A reviewer says that encoding means the value is encrypted at rest. What is true about that encoding, and what do you configure when Secret data in etcd must be encrypted?

<details><summary>Answer</summary>

Secret values are encoded as base64 strings and are stored unencrypted by default. Base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Configure encryption of Secret data in etcd. That configuration is separate from the base64 encoding.

</details>

**Q4.** A CI job is bound to `cluster-admin` with a RoleBinding in one namespace. Someone says the blast radius is the whole cluster because the role name contains "cluster". What does that RoleBinding control, and what would a ClusterRoleBinding change?

<details><summary>Answer</summary>

When used in a RoleBinding, `cluster-admin` gives full control over every resource in the role binding's namespace, including the namespace itself. When used in a ClusterRoleBinding, it gives full control over every resource in the cluster and in all namespaces. The binding's scope is the difference. Either binding is still super-user access inside its scope.

**Lesson advice.** Prefer a Role whose rules list the job's verbs and resources.

</details>

**Q5.** You apply the default-deny ingress policy. An existing connection into a selected pod is still open. A teammate says that connection will close without a restart. What is defined about that existing connection?

<details><summary>Answer</summary>

It is implementation defined whether a policy change takes effect for an existing connection. It is recommended not to modify policies, pods, or namespaces in ways that might affect existing connections.

**Lesson advice.** An open connection is not evidence that the policy object is missing. Whether that existing connection changes is implementation defined.

</details>

**Q6.** A build record shows who built an artifact, which process they used, and what the inputs were. Which build level says that record is trivial to bypass or forge, and which levels aim at tampering after the build and during the build?

<details><summary>Answer</summary>

L1 provenance shows how the package was built, and the L1 summary says this can prevent mistakes but is trivial to bypass or forge. L2 is signed provenance from a hosted build platform, and its focus is tampering after the build. L3 is a hardened build platform, and its focus is tampering during the build.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team is about to run a small web container on a private cluster. One manifest sets a privileged container. A second manifest is a Deployment with the same setting. A third manifest sets the restricted controls above and replaces the image command with `sleep`. A [command in the configuration](https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/) overrides the image's default command. Predict which API objects will be stored before you open each solution.

This exercise does not install the Secrets Store CSI Driver.

The NetworkPolicy manifest copies the default-deny ingress example and is applied in the lab namespace. The Pod, Deployment, Role, and RoleBinding manifests are the exercise files.

**Lab tool snapshot — as of 2026-12-09.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and [kubectl v1.37.3](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest used below. The web image is pinned by digest. Allow registry access for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, a private kubeconfig, and two namespaces. `dso_kubectl` calls `kubectl` with that kubeconfig and context. You pass the namespace on each command. Setup records the Docker daemon and node identities. Cleanup checks those identities.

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
  dso_kubectl create namespace dso-restricted
}

dso_setup
```

</details>

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

### Task 1. Ask baseline enforcement about a privileged Pod

In namespace `dso-baseline`, set `pod-security.kubernetes.io/enforce=baseline`. Apply a Pod named `dso-insecure` whose container uses the nginx digest from the worked manifest, `command: ["sleep", "3600"]`, and `privileged: true`. Predict whether that Pod object is stored.

<details><summary>Hint</summary>

Read the enforce row and the baseline rule for a privileged container before you decide.

</details>

<details><summary>Next hint</summary>

The verification reads the Pod name in `dso-baseline`.

</details>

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
dso_kubectl label namespace dso-baseline pod-security.kubernetes.io/enforce=baseline
dso_kubectl get namespace dso-baseline -o yaml | grep -F 'pod-security.kubernetes.io/enforce: baseline'
if dso_kubectl apply -f "$DSO_DIR/insecure-pod.yaml"; then
  echo 'baseline namespace stored the privileged pod' >&2
  false
fi
pod_name=$(dso_kubectl get pod dso-insecure -n dso-baseline --ignore-not-found -o name)
if [[ -n $pod_name ]]; then
  echo 'baseline namespace stored the privileged pod' >&2
  false
fi
echo 'no privileged pod stored'
```

You set the baseline enforce label, then read it back. The Pod sets `privileged: true`, which baseline disallows. The apply check passes when that apply does not succeed. The name check passes when no Pod object of that name is stored. This exercise sets the baseline enforce label. Policy violations cause the Pod to be rejected. Do not describe a Pod object that was not stored.

</details>

### Task 2. Compare a Deployment that uses the same container

Apply a Deployment named `dso-insecure` in `dso-baseline` with one replica, label `app=dso-insecure`, and the same privileged container as Task 1. Predict which object is stored, and which object you would read for a rejection.

<details><summary>Hint</summary>

The mode table says which objects enforce applies to, and which objects audit and warn apply to.

</details>

<details><summary>Next hint</summary>

Wait until a ReplicaSet name exists, then read the namespace events and that ReplicaSet. The check also looks for a Pod name.

</details>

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
deploy_name=$(dso_kubectl get deployment dso-insecure -n dso-baseline -o name)
if [[ -z $deploy_name ]]; then
  echo 'baseline namespace did not store the deployment' >&2
  false
fi
echo "stored ${deploy_name}"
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
dso_kubectl get events -n dso-baseline
dso_kubectl get rs -n dso-baseline
```

The Deployment object is stored. After the function returns, read the lines `kubectl get events` prints, and read the ReplicaSet. Policy violations cause the Pod to be rejected. The function returns successfully when a ReplicaSet is present and no Pod with the insecure label is stored. Twelve tries, five seconds apart, give the controller time to create the ReplicaSet.

**Lesson advice.** Do not describe a Pod that was not stored. Policy violations cause the Pod to be rejected. A missing Pod is not, by itself, proof that enforce was the only check.

</details>

### Task 3. Run a restricted Deployment

In namespace `dso-restricted`, set `pod-security.kubernetes.io/enforce=restricted`. Apply a Deployment named `dso-secure` with one replica and label `app=dso-web`. On the pod set `runAsNonRoot: true`, `runAsUser: 1000`, and `seccompProfile.type: RuntimeDefault`. On the container set `allowPrivilegeEscalation: false`, drop `ALL`, use the same nginx digest, and set `command` to `sleep` and `3600`. Predict whether a Pod is stored after `kubectl rollout status` reports the rollout done.

<details><summary>Hint</summary>

The restricted list above names those controls. The worked manifest shows which fields sit on the pod and which sit on the container.

</details>

<details><summary>Next hint</summary>

The container `command` overrides the image command. This manifest runs `sleep`, not the image's default server.

</details>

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
dso_kubectl label namespace dso-restricted pod-security.kubernetes.io/enforce=restricted
dso_kubectl get namespace dso-restricted -o yaml | grep -F 'pod-security.kubernetes.io/enforce: restricted'
dso_kubectl apply -f "$DSO_DIR/secure-deploy.yaml"
dso_kubectl rollout status deployment/dso-secure -n dso-restricted --timeout=180s
web_pod=$(dso_kubectl get pod -n dso-restricted -l app=dso-web -o name)
if [[ -z $web_pod ]]; then
  echo 'restricted namespace stored no web pod' >&2
  false
fi
echo "stored ${web_pod}"
```

You set the restricted enforce label, then read it back. Pod-level `runAsNonRoot`, `runAsUser` 1000, and `seccompProfile.type` `RuntimeDefault` are restricted controls cited above. The container sets `allowPrivilegeEscalation` to false and drops `ALL`. The image reference includes a digest. `rollout status` watches the rollout until it finishes. The name check passes when a Pod with the web label has a name.

**Lesson advice.** If the rollout times out, check whether a Pod was stored. If no Pod exists, read the ReplicaSet before you change the digest. A missing Pod is not, by itself, proof that enforce was the only check. Enforce rejects a violating Pod. If a Pod exists, read that Pod. An image reference that includes a digest is pulled by that digest.

</details>

### Task 4. Store a NetworkPolicy and a narrow Role

In namespace `dso-restricted`, store a NetworkPolicy named `default-deny-ingress` with an empty pod selector and `policyTypes` listing `Ingress` only. Store a ServiceAccount named `dso-reader`, a Role named `dso-pod-reader` whose rules grant `get` and `list` on pods, and a RoleBinding of that Role to that ServiceAccount. Predict what omitting `Ingress` from `policyTypes` would change, and what binding `cluster-admin` would grant instead. This task does not send traffic and does not call `kubectl auth can-i`.

<details><summary>Hint</summary>

`policyTypes` decides which direction is isolated. A Role's rules name the verbs and the resources.

</details>

<details><summary>Next hint</summary>

Read the objects back from the restricted namespace. Compare the stored `policyTypes` list with the default-deny example.

</details>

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

The NetworkPolicy file matches the default-deny ingress example: an empty pod selector and a policyTypes list containing Ingress. That policy does not isolate egress. The Role rules name get and list on pods. The RoleBinding file points its role reference at the Role named dso-pod-reader. The live read is checked for that name and for a Role kind. None of these checks send traffic or evaluate an impersonated identity.

**What would break:** If `policyTypes` omitted `Ingress`, that policy would not isolate the selected pods for ingress. If the RoleBinding used `cluster-admin`, the ServiceAccount would have full control over every resource in the role binding's namespace, including the namespace itself. The files you applied do neither.

</details>

### Transfer: match one running-process failure to the snapshot

Match one failure to the snapshot row whose README describes that kind of check.

A restricted Deployment is running. An hour later the process starts a shell you did not put in the container command. The image digest has not changed. Which snapshot row names events such as syscalls, which row names runtime security across development and deployment, and which rows describe checks that run before the Pod is admitted?

<details><summary>Check your reasoning</summary>

**Lesson advice.** Falco detects and alerts on abnormal behavior in real-time and observes events such as syscalls. Kubescape describes hardening, posture management, and runtime security across development and deployment. Trivy names container images and Kubernetes among its targets, and it names known vulnerabilities, secrets, and misconfigurations. KubeLinter analyzes Kubernetes YAML files. Gatekeeper and Kyverno describe policy objects. Use Falco when the failure is a syscall from a process that is already running. Use Kubescape when the failure is posture across that lifecycle. Open the pinned README before you treat a row as a command you can run.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon, or `docker inspect` on the lab node does not match the node recorded at setup, stop and recover the original context before retrying.

<details><summary>Cleanup commands</summary>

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
    if [[ -f $DSO_DIR/netpol.yaml ]]; then
      dso_kubectl delete --ignore-not-found -n dso-restricted -f "$DSO_DIR/netpol.yaml" || return 1
    fi
    for file in insecure-pod.yaml insecure-deploy.yaml secure-deploy.yaml sa.yaml role.yaml binding.yaml; do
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

</details>

### Success criteria

- [ ] In `dso-baseline`, confirm the privileged Pod apply does not leave a Pod object named `dso-insecure`.
- [ ] Confirm the insecure Deployment object is stored, a ReplicaSet appears, and no Pod with label `app=dso-insecure` is stored.
- [ ] Confirm the baseline namespace label is `pod-security.kubernetes.io/enforce=baseline` and the restricted namespace label is `pod-security.kubernetes.io/enforce=restricted`.
- [ ] Confirm `rollout status` for `dso-secure` finishes and a Pod labelled `app=dso-web` has a name.
- [ ] Read back the NetworkPolicy named default-deny-ingress and the RoleBinding. Do not treat that read as evidence that packets changed.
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
