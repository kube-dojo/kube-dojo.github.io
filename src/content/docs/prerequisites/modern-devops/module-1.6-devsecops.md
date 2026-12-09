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

- **Design** a delivery sequence that places threat modelling, image scanning and pinning, build provenance, admission policy, Secret handling, and runtime detection in the develop, distribute, deploy, and runtime phases.
- **Evaluate** privileged containers, hostPath volumes, Secrets stored unencrypted or committed as base64 manifests, cluster-admin bindings, and pods that start non-isolated for ingress and egress.
- **Implement** Pod Security Admission labels, a NetworkPolicy, and a namespace Role with a RoleBinding, using the Kubernetes documentation cited below.
- **Compare** Trivy, OPA Gatekeeper, Kyverno, Falco, KubeLinter, Kubescape, and Sealed Secrets by the job each cited release describes.
- **Debug** a privileged Pod and a privileged Deployment under baseline enforcement, then run a Deployment that sets the restricted controls cited below.

## Why This Module Matters

**Hypothetical scenario:** A pipeline publishes an image by tag, a namespace admits a privileged container, and a pipeline identity has list access to Secrets. The tag can move, the privileged container disables most security mechanisms, and list access to Secrets lets that identity fetch their contents. Which of those three do you stop by pinning an image, which by rejecting a Pod, and which by narrowing list access? Secret objects are also stored unencrypted by default; the Secrets guide answers that storage risk with a separate control, encryption at rest.

<details><summary>Where each of the three checks acts</summary>

**Lesson advice.** Pin the image by digest, because a tag can move and a digest is fixed. Set the namespace's enforce label to `baseline` and let it reject the privileged Pod, because baseline disallows privileged Pods and enforce rejects a non-exempt Pod that violates the level. Narrow the pipeline's list access, because list access to Secrets fetches their contents. None of the three watches what a process does after it starts; that job belongs to a runtime detector, which observes events such as syscalls.

</details>

## Security across the delivery lifecycle

The CNCF glossary defines [DevSecOps](https://glossary.cncf.io/devsecops/index.md) as a cultural merger of the development, operational, and security responsibilities. It extends the DevOps approach to include security priorities with minimal to no disruption in the developer and operational workflow. In the glossary's words, the goal is not to be a blocker but to enforce security policies while giving users accurate information on how to move their project forward.

[Shift Left](https://glossary.cncf.io/shift-left/index.md) is the practice of implementing tests, security, or other development practices early in the software development lifecycle rather than towards the end. The glossary gives the reason: security issues, bugs, and software defects can be more difficult and expensive to fix if they are discovered late in the development cycle or after deployment. It also says that with a Shift Left mindset, teams can implement testing and security throughout the development lifecycle.

The Kubernetes page [Cloud Native Security and Kubernetes](https://kubernetes.io/docs/concepts/security/cloud-native-security/) says Kubernetes draws on advice from the CNCF about good practices for cloud native information security. It points to the CNCF white paper on cloud native security, which defines security controls and practices that are appropriate to different lifecycle phases, and it describes four phases:

| Phase | What the Kubernetes page asks for |
| --- | --- |
| Develop | Ensure the integrity of development environments. Build a threat model of your system or application that identifies trust boundaries, and define a code review process that considers security concerns. |
| Distribute | Ensure the security of the supply chain for container images you execute. Scan container images and other artifacts for known vulnerabilities, and use validation mechanisms such as digital certificates for supply chain assurance. |
| Deploy | Ensure appropriate restrictions on what can be deployed, who can deploy it, and where it can be deployed. You can enforce measures from the distribute phase, such as verifying the cryptographic identity of container image artifacts. |
| Runtime | Protect access, compute, and storage: authentication and authorization for API access, ServiceAccounts as security identities for workloads, Pod Security Standards, and encryption at rest for API objects. |

Within the runtime phase, after the access, compute, and storage areas, a Networking and security section asks you to consider network security measures, such as NetworkPolicy or a service mesh.

```mermaid
flowchart LR
  Develop["Develop: a threat model with trust boundaries"] --> Distribute["Distribute: scan images, validate with digital certificates"]
  Distribute --> Deploy["Deploy: restrict what, who, and where"]
  Deploy --> Runtime["Runtime: API access, Pod Security Standards, encryption at rest"]
  Runtime -.-> Net["Runtime, networking and security: NetworkPolicy or a service mesh"]
```

**Lesson advice.** Put each check in the earliest phase that can see the problem, and keep checks in the later phases as well, because the Shift Left entry describes implementing testing and security throughout the development lifecycle. When a check blocks a change, make its failure tell the developer what to change, so the check moves the project forward instead of only stopping it.

**Pause and predict:** Map the three choices in the opening scenario to phases. Which one could a check in the distribute phase stop, which one is a deploy-time restriction on what can run, and which one is a runtime access question?

<details><summary>Three choices, three phases</summary>

**Lesson advice.** The moving tag is a distribute question about the image you execute. The privileged container is a deploy question about what can be deployed in that namespace. The pipeline identity's list access to Secrets is a runtime access question about authorization for the API. The Kubernetes page files Pod Security Standards under runtime compute; this lesson practices them at the moment the API receives a Pod.

</details>

## Distribute: image identity

[Image names](https://kubernetes.io/docs/concepts/containers/images/) use a tag or a digest. Tags identify different versions of the same series of images. Digests are a unique identifier for a specific version of an image. Digests are hashes of the image's content, and are immutable. Tags can be moved to point to different images, but digests are fixed. If you specify neither a tag nor a digest, Kubernetes assumes you mean the tag `latest`. When an image name includes both a tag and a digest, only the digest is used for pulling. Avoid the `:latest` tag when deploying containers in production, because it is harder to track which version of the image is running and more difficult to roll back. Specify a meaningful tag, a digest, or both.

When you omit `imagePullPolicy` and the reference has a digest and no tag, Kubernetes sets `imagePullPolicy` to `IfNotPresent`. When you omit it and the tag is `:latest`, or you specify neither a tag nor a digest, Kubernetes sets it to `Always`. With `Always`, every time the kubelet launches a container, the kubelet requests the container runtime to pull the image; the container runtime contacts the registry and resolves the image tag or name to a digest. When you omit `imagePullPolicy` and the tag is not `:latest`, Kubernetes sets it to `IfNotPresent`. With `IfNotPresent`, the image is pulled only if it is not already present locally, with one exception: image pull credential verification (beta and enabled by default since v1.35) can require an image that needs credentials to be pulled from the registry again, even when it is already present on the node, if it was not successfully pulled with the provided credentials. A kubelet configuration field chooses which images have their credentials verified. Kubernetes sets `imagePullPolicy` when the object is first created, and does not update that field if the image's tag or digest later changes.

**Pause and predict:** A Deployment stores `nginx:1.30.8-alpine` and no digest. The registry later moves that tag. A second object stores that same tag and a digest. Which reference can pull different bits, and which pull stays on one digest?

<details><summary>Moved tag versus a digest</summary>

The second object stays on one digest: only the digest is used for pulling when the name stores both, and digests are fixed. The first object names only a tag, and tags can be moved to point to different images. Its tag is not `:latest`, so its pull policy defaults to `IfNotPresent`, and a node that pulls it by that tag after the move can get a different image.

**Lesson advice.** Pin a digest when the bits a container runs must stay fixed, because tags can be moved to point to different images and digests are fixed.

</details>

## Distribute: build levels and attestations

**Lesson advice.** A digest is a hash of the image's content, so it fixes which bits a pull uses. It says nothing about who built those bits or from which inputs. Build provenance answers that second question, and the levels in this section say how hard that provenance is to forge.

[SLSA v1.1 levels](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md), at tag v1.2, organize SLSA into a series of levels that provide increasing supply chain security guarantees. Levels are split into tracks. On the build track, provenance describes what entity built the artifact, what process they used, and what the inputs were.

| Build level | Requirements | Focus |
| --- | --- | --- |
| L0 | No requirements. L0 represents the lack of SLSA. | Not applicable |
| L1 | Provenance showing how the package was built. The L1 summary says this can prevent mistakes but is trivial to bypass or forge. | Mistakes, documentation |
| L2 | Signed provenance, generated by a hosted build platform. The L2 summary says forging it requires an explicit attack. | Tampering after the build |
| L3 | Hardened build platform. The L3 summary says forging it requires exploiting a vulnerability that is beyond the capabilities of most adversaries. | Tampering during the build |

The [in-toto Attestation Framework](https://raw.githubusercontent.com/in-toto/attestation/v1.2.0/README.md) at v1.2.0 provides a specification for generating verifiable claims about any aspect of how a piece of software is produced. Consumers or users of software can then validate the origins of the software and establish trust in its supply chain, using in-toto attestations.

The deploy phase can enforce measures from the distribute phase. The Kubernetes page gives verifying the cryptographic identity of container image artifacts as its example, and the Kyverno row in the tool snapshot below says Kyverno can verify container image signatures.

**Lesson advice.** Ask which build level a team can meet today, and name what that level leaves open. Even L3 speaks of most adversaries, not every adversary.

## Deploy: Pod Security Standards

The [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) define three different policies to broadly cover the security spectrum. They are cumulative and range from highly-permissive to highly-restrictive.

| Profile | Policy |
| --- | --- |
| Privileged | Unrestricted policy, providing the widest possible level of permissions. This policy allows for known privilege escalations. |
| Baseline | Minimally restrictive policy which prevents known privilege escalations. Allows the default (minimally specified) Pod configuration. |
| Restricted | Heavily restricted policy, following current Pod hardening best practices. |

[Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md), [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md), and Kubewarden are separate projects that can enforce policy. The Pod Security Standards list them alphabetically. The Kubernetes project authors aren't responsible for these projects.

Baseline, for privileged and HostPath:

- Privileged Pods disable most security mechanisms and must be disallowed. The `privileged` field on containers, init containers, and ephemeral containers must be undefined or false. Under the Privileged policy, a Pod can bypass typical container isolation mechanisms. Baseline is the level that disallows that field.
- HostPath volumes must be forbidden. `spec.volumes[*].hostPath` must be undefined.

Restricted includes the baseline controls and, on Linux from v1.25 onward, these controls for capabilities, privilege escalation, and seccomp:

- Linux capabilities give a process some privileges, but not all the privileges of the root user. Containers must drop `ALL` capabilities, and may add back only `NET_BIND_SERVICE`, or leave `add` undefined.
- `allowPrivilegeEscalation` must be false. That field controls whether a process can gain more privileges than its parent process. When the field is unset on a container, it defaults to true. `false` cannot be combined with a privileged container or with `CAP_SYS_ADMIN`.
- Containers must be required to run as non-root users. Container-level `runAsNonRoot` may be undefined when the pod-level value is true.
- Containers must not set `runAsUser` to 0. Any non-zero value, or leaving it undefined, is an allowed value. The security-context example uses 1000.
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

No. HostPath volumes must be forbidden, and `spec.volumes[*].hostPath` must be undefined. A false `privileged` field does not make that volume allowed.

</details>

## Deploy: Pod Security Admission

[Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) is stable since Kubernetes v1.25. These rules are the Kubernetes v1.37 documentation. Pod security restrictions are applied at the namespace level when pods are created. The built-in admission controller enforces the three Pod Security Standards levels.

A namespace selects a level with `pod-security.kubernetes.io/<MODE>: <LEVEL>`. `MODE` is `enforce`, `audit`, or `warn`. `LEVEL` is `privileged`, `baseline`, or `restricted`. An optional label `pod-security.kubernetes.io/<MODE>-version: <VERSION>` pins the policy to the version that shipped with a Kubernetes minor, or to `latest`. The documented example minor is v1.37.

| Mode | Effect |
| --- | --- |
| enforce | Policy violations will cause the pod to be rejected. |
| audit | Policy violations add an audit annotation to the event recorded in the audit log, and are otherwise allowed. |
| warn | Policy violations trigger a user-facing warning, and are otherwise allowed. |

Pods are often created by a workload object such as a Deployment. The workload object defines a Pod template, and a controller creates Pods from that template. Audit and warn are applied to those workload resources. Enforce mode is not applied to workload resources, only to the resulting pod objects.

Exemptions must be explicitly enumerated in the admission controller configuration. A request that meets an exemption, by username, runtime class name or namespace, is ignored: enforce, audit and warn are all skipped. The rejections in this lesson apply to requests that meet no exemption.

**Pause and predict:** You set `pod-security.kubernetes.io/enforce=baseline` on a namespace and apply a Deployment whose Pod template sets `privileged: true`. Which object can be stored, and which object is rejected?

<details><summary>Enforce on a Deployment and on a Pod</summary>

The Deployment can be stored, because enforce mode is not applied to workload resources. The Pods the controller creates from its template are what enforce checks, and those are rejected unless an exemption applies. Audit and warn, when those labels are also set, are applied to the Deployment itself.

</details>

Two more facts explain what you see after an apply. A [Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) provides declarative updates for Pods and ReplicaSets; the documented example Deployment creates a ReplicaSet to bring up its Pods. And a stored Pod is not yet a running process: in the [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), Pods start in the `Pending` phase and move through `Running` if at least one of their primary containers starts OK. `Pending` includes time a Pod spends waiting to be scheduled as well as the time spent downloading container images over the network.

**Lesson advice.** When you want a create to fail visibly, send a Pod, not a Deployment. After a Deployment apply, check whether any Pod exists, and read the namespace's ReplicaSets and events. A missing Pod is not, by itself, proof that enforce was the only check.

```mermaid
flowchart LR
  Apply["Apply a manifest"] --> Kind{"Which object did you apply?"}
  Kind -->|A bare Pod| PodStored{"Was the Pod stored?"}
  Kind -->|A Deployment| Dep["The Deployment can be stored; enforce checks the Pods its ReplicaSet creates"]
  Dep --> RS["Read the ReplicaSet and the namespace events"]
  PodStored -->|No| None["No Pod object exists to describe"]
  PodStored -->|Yes| Pending["Pending: waiting to be scheduled or downloading images"]
  Pending --> Watch["Once a container runs, a runtime detector can observe its syscalls"]
```

## Runtime: Secrets and access

[Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) state that Secret values are encoded as base64 strings and are stored unencrypted by default, but can be configured to be encrypted at rest; the page tells cluster administrators to configure encryption of Secret data in etcd. Base64 encoding is not an encryption method; it provides no additional confidentiality over plain text. Outside the cluster, sharing a Secret manifest with base64 data, or checking it in to a source repository, means the secret is available to everyone who can read the manifest.

Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. A user who can create a Pod that uses a Secret can also see the value of that Secret. For developers, the page adds: restrict Secret access to specific containers.

Third-party Secrets store providers can keep confidential data outside the cluster; the Kubernetes Secrets Store CSI Driver is a DaemonSet that lets the kubelet retrieve Secrets from external stores and mount them as a volume into specific Pods that you authorize. [Sealed Secrets](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md) encrypts a Secret into a SealedSecret, which is safe to store even in a public repository.

```mermaid
flowchart TD
  S["A Secret value"]
  S --> B64["Encoded as base64: no confidentiality over plain text"]
  S --> Etcd["Stored unencrypted in etcd by default: configure encryption at rest"]
  S --> Repo["A base64 manifest in a repository: readable by everyone who can read the manifest"]
  S --> List["List access to Secrets fetches the contents"]
  S --> Seal["Sealed Secrets: an encrypted SealedSecret is safe in a public repository"]
  S --> Csi["Secrets Store CSI Driver: the kubelet mounts a Secret from an external store"]
```

**Pause and predict:** A teammate commits a Secret manifest to a private repository and says the base64 encoding keeps the password safe. Who can read the password?

<details><summary>A base64 Secret in a repository</summary>

Everyone who can read the manifest. Checking a Secret manifest in to a source repository means the secret is available to everyone who can read the manifest, and base64 encoding provides no additional confidentiality over plain text.

</details>

The runtime access area of the Kubernetes page asks for authentication and authorization for API access, and for ServiceAccounts to provide and manage security identities for workloads and cluster components. [Role-based access control](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) (RBAC) is a method of regulating access to computer or network resources based on the roles of individual users within your organization. A Role or a ClusterRole contains rules that represent a set of permissions. A Role is namespaced. A ClusterRole is not. A RoleBinding grants the referenced permissions within one namespace. A ClusterRoleBinding applies cluster-wide. Subjects can be users, groups, or ServiceAccounts. The user-facing role `cluster-admin` allows super-user access to perform any action on any resource. When used in a ClusterRoleBinding, it gives full control over every resource in the cluster and in all namespaces. When used in a RoleBinding, it gives full control over every resource in the role binding's namespace, including the namespace itself.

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

**Lesson advice.** Give a pipeline its own ServiceAccount, and do not bind `cluster-admin` to it. Write a Role whose rules name only the verbs and resources that identity needs. Leave out the `escalate` and `bind` verbs on roles: with permission to create or update roles or role bindings, they let a subject grant permissions it does not hold. The Role limits what this binding grants, not everything the account can do. Under the default RBAC policies, the account also has the permissions given by API discovery roles. RBAC permissions are additive, so another RoleBinding or ClusterRoleBinding to the account adds its rules. A cluster that runs another authorizer beside RBAC, such as ABAC, can also allow requests the Role does not.

## Networking and security: NetworkPolicy

A cluster must use a [network plugin that supports NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/). Network policies are implemented by the network plugin. Creating a NetworkPolicy resource without a controller that implements it will have no effect.

By default, a pod is non-isolated for egress and for ingress: all outbound connections are allowed, and all inbound connections are allowed. A pod is isolated for a direction if any NetworkPolicy both selects the pod and has that direction in its `policyTypes`. When a pod is isolated for ingress, the only allowed connections into the pod are those from the pod's node and those allowed by the ingress list of some NetworkPolicy that applies to the pod for ingress. When a pod is isolated for egress, the only allowed connections from the pod are those allowed by the egress list of some NetworkPolicy that applies to the pod for egress, apart from the node: the guide notes that traffic to and from the node where a Pod is running is always allowed. In both directions, reply traffic for allowed connections is also allowed. The guide also notes that a pod cannot block access to itself. Network policies do not conflict; they are additive: the connections their rules allow in a direction are the union of what the applicable policies allow. For a connection from one pod to another, both the egress policy on the source pod and the ingress policy on the destination pod need to allow it.

Each NetworkPolicy includes a `policyTypes` list which may include either `Ingress`, `Egress`, or both. If no `policyTypes` are specified on a NetworkPolicy, then by default `Ingress` will always be set, and `Egress` will be set if the NetworkPolicy has any egress rules.

```mermaid
flowchart TD
  Sel["A NetworkPolicy selects the pod"] --> Types{"What does policyTypes list?"}
  Types -->|Lists Ingress| In["Isolated for ingress: connections in only from the pod's node or allowed ingress rules, plus their replies; a pod cannot block access to itself"]
  Types -->|Lists Egress| Out["Isolated for egress: connections out only to the pod's node or allowed egress rules, plus their replies; a pod cannot block access to itself"]
  Types -->|Lists neither| Default["Ingress is set by default; Egress only if the policy has egress rules"]
  In --> Impl["No effect unless the network plugin implements NetworkPolicy"]
  Out --> Impl
  Default --> Impl
```

The documented default-deny ingress example selects all pods in its namespace but does not allow any ingress traffic to those pods through a policy rule; connections from each pod's own node stay allowed, and a pod cannot block access to itself. It does not affect isolation for egress from any pod:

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

**Pause and predict:** You create a NetworkPolicy, and the cluster's network plugin does not implement NetworkPolicy. What changes for traffic to the selected pods?

<details><summary>A policy with no implementation</summary>

Nothing. The network plugin implements network policies, so a policy that no controller implements has no effect on that traffic.

</details>

**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

## Security-tool snapshot — as of 2026-12-09

Security-tool release tags used as examples are in this table, as of 2026-12-09. Each row is one peer example, not a ranking, and describes the project's documentation at the tag shown. The exercise later pins its own kind and kubectl releases.

**Lesson advice.** Check the project's current release before relying on a row, because a row describes only the tag it names.

| Project | Tag | Job at that tag |
| --- | --- | --- |
| [Trivy](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) | v0.77.0 | A comprehensive and versatile security scanner. Targets include container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Scanners include OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| [OPA Gatekeeper](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md) | v3.23.1 | Native Kubernetes CRDs for instantiating a policy library (constraints), for extending that library (constraint templates), and for mutation. Also audit functionality and external data support. The [introduction](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/website/docs/intro.md) at that tag calls Gatekeeper a validating and mutating webhook, and says admission controller webhooks are executed whenever a resource is created, updated or deleted. |
| [Kyverno](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md) | v1.20.0 | A Kubernetes-native policy engine. It can validate, mutate, generate, and clean up resources using admission controls and background scans, and it can verify container image signatures. It does not replace RBAC. It does not replace `ValidatingAdmissionPolicies` or `MutatingAdmissionPolicies`. The README calls it a CNCF incubating project. |
| [Falco](https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md) | 0.45.2 | A cloud native runtime security tool for Linux operating systems, designed to detect and alert on abnormal behavior and potential security threats in real-time. It observes events, such as syscalls. The README calls it a graduated CNCF project. |
| [KubeLinter](https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md) | v0.8.3 | Analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests, and checks them against a variety of best practices, with a focus on production readiness and security. When a lint check fails, it reports recommendations and returns a non-zero exit code. |
| [Kubescape](https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md) | v4.0.21 | An open-source Kubernetes security platform for hardening, posture management, and runtime security across development and deployment. The README calls it a CNCF incubating project. |
| [Sealed Secrets](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md) | v0.41.2 | Encrypt a Secret into a SealedSecret, which is safe to store even in a public repository. The controller in the target cluster can decrypt it. Without that controller's sealing private key, nobody else, not even the original author, can obtain the original Secret from the SealedSecret; the README documents offline decryption with a backed-up sealing private key. |

```mermaid
flowchart LR
  subgraph Before ["Before deploy: read an artifact"]
    Img["Trivy: container images, filesystems, git repositories"]
    Yaml["KubeLinter: YAML, Helm charts, Kustomize"]
  end
  subgraph Admission ["When the API receives an object"]
    Policy["Gatekeeper: a validating and mutating webhook. Kyverno: admission controls"]
    Admit["Enforce label: reject a violating, non-exempt Pod"]
  end
  subgraph Running ["While a process runs"]
    Live["Falco: detects and alerts on abnormal behavior, observes syscalls"]
  end
  Cluster["Outside these groups: Trivy also lists Kubernetes as a scan target"]
  Before --> Admission --> Running
  Span["Kubescape: hardening, posture, and runtime security across development and deployment"] -.-> Before
  Span -.-> Running
```

**Lesson advice.** Pick a row by the question you are asking, not by the tool you already run. A question about what is inside an image or a manifest goes to a scanner or linter row. A question about what the cluster may accept goes to a policy engine row, while RBAC still decides who may act. A question about what a running process does goes to the runtime row. Keeping an encrypted Secret in a repository goes to the Sealed Secrets row. Open the pinned README before you rely on a command flag.

### Matching a risk to its check

**Lesson advice.** When a review names a risk, start from the risk, not the tool. This map sends each risk named in the Evaluate outcome and the opening scenario to a check that acts on it, and adds the runtime question.

```mermaid
flowchart LR
  Start["What are you checking?"]
  Start --> Image["A tag and no digest"]
  Start --> Pod["A privileged container or a HostPath volume"]
  Start --> Manifest["A base64 Secret manifest in a repository"]
  Start --> Etcd["Secret data stored in etcd"]
  Start --> List["List access to Secrets"]
  Start --> Admin["A cluster-admin binding"]
  Start --> Net["A pod open to every connection"]
  Start --> Run["What a running process does"]
  Image --> Pin["Pin a digest"]
  Pod --> Level["Baseline forbids privileged and HostPath. Enforce rejects a non-exempt Pod."]
  Manifest --> Seal["Base64 is not encryption. Use an external store or a SealedSecret."]
  Etcd --> Rest["Configure encryption at rest for Secret data in etcd"]
  List --> Narrow["List access fetches contents. Narrow the Role."]
  Admin --> Role["cluster-admin is super-user access. Name verbs and resources in a Role."]
  Net --> Pol["A NetworkPolicy isolates a direction only when the network plugin implements it"]
  Run --> Falco["Falco observes events such as syscalls"]
```

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating base64 as encryption | Base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Configure encryption of Secret data in etcd when that data must be encrypted. |
| Committing a Secret manifest with base64 data | Checking it in to a source repository makes the secret available to everyone who can read the manifest. Keep the value in an external store or commit a SealedSecret instead. |
| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment, only to the Pods its controller creates. Check whether any Pod exists, and read the ReplicaSet. |
| Adding a HostPath volume under baseline | HostPath volumes must be forbidden, even when `privileged` is false. |
| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |
| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |
| Calling `:latest` a pinned release | A reference with neither a tag nor a digest means `latest`, and tags can move. |

## Quiz

**Q1.** A manifest sets `image: api:latest` and no digest. The Pod is already running. A teammate says the node will keep yesterday's bits the next time the kubelet launches that container. What does `Always` do on that launch, and what changes if the reference also stores a digest?

<details><summary>Answer</summary>

The tag is `:latest` and `imagePullPolicy` is omitted, so Kubernetes set it to `Always` when the object was created. On every container launch, `Always` makes the kubelet request a pull from the container runtime, which contacts the registry and resolves the tag to a digest. If the tag has moved, that launch gets the image the tag names now, not yesterday's bits. When the name stores both a tag and a digest, only the digest is used for pulling, so the launch stays on that digest.

</details>

**Q2.** A namespace has `pod-security.kubernetes.io/enforce=restricted`. Someone applies a Deployment whose container leaves `allowPrivilegeEscalation` unset, and the Deployment object is stored. What happens to the Pod the controller creates, and which default decides the unset field?

<details><summary>Answer</summary>

Restricted requires `allowPrivilegeEscalation` to be false, and an unset container value defaults to true. Enforce does not apply to the Deployment object. It applies to the Pods the controller creates, and those Pods are rejected unless an exemption applies.

</details>

**Q3.** A Secret manifest stores a long base64 string. A reviewer says that encoding means the value is encrypted at rest. What is true about that encoding, and what do you configure when Secret data in etcd must be encrypted?

<details><summary>Answer</summary>

Secret values are encoded as base64 strings and are stored unencrypted by default. Base64 encoding is not an encryption method and provides no additional confidentiality over plain text. To encrypt Secret data in etcd, configure encryption at rest. That configuration is separate from the base64 encoding.

</details>

**Q4.** A CI job is bound to `cluster-admin` with a RoleBinding in one namespace. Someone says the blast radius is the whole cluster because the role name contains "cluster". What does that RoleBinding control, and what would a ClusterRoleBinding change?

<details><summary>Answer</summary>

When used in a RoleBinding, `cluster-admin` gives full control over every resource in the role binding's namespace, including the namespace itself. When used in a ClusterRoleBinding, it gives full control over every resource in the cluster and in all namespaces. The binding's scope is the difference; either binding is still super-user access inside its scope.

</details>

**Q5.** You apply the default-deny ingress policy. An existing connection into a selected pod is still open. A teammate says that connection will close without a restart. What is defined about that existing connection?

<details><summary>Answer</summary>

It is implementation defined whether a policy change takes effect for an existing connection, and the page recommends not modifying policies, pods, or namespaces in ways that might affect existing connections.

**Lesson advice.** Do not read the open connection as evidence that the policy object is missing; read the object back instead.

</details>

**Q6.** A build record shows who built an artifact, which process they used, and what the inputs were. Which build level says that record is trivial to bypass or forge, and which levels aim at tampering after the build and during the build?

<details><summary>Answer</summary>

L1 provenance shows how the package was built, and the L1 summary says this can prevent mistakes but is trivial to bypass or forge. L2 is signed provenance from a hosted build platform, and its focus is tampering after the build. L3 is a hardened build platform, and its focus is tampering during the build.

</details>

**Q7.** A team's only security check is a vulnerability scan of the running cluster after each release. A privileged Pod, an image pulled by a moved tag, and a committed base64 Secret manifest all passed through before that scan ran. Design where you would add checks, by lifecycle phase, and say whether you would keep the late scan.

<details><summary>Answer</summary>

**Lesson advice.** Shift Left means implementing security early in the lifecycle rather than towards the end, so add checks in the phases that can see each problem first. Review Secret manifests before they are checked in, because a committed base64 manifest is readable by everyone who can read it. In the distribute phase, pin the image by digest and scan it for known vulnerabilities. In the deploy phase, set the namespace's enforce label to `baseline` or `restricted` so a non-exempt privileged Pod is rejected; baseline disallows privileged Pods, and restricted includes the baseline controls. Keep the late scan too: the glossary says teams can implement security throughout the lifecycle, and Trivy's README lists Kubernetes among its scan targets and known vulnerabilities among its scanners.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team is about to run a small web container on a private cluster. One manifest sets a privileged container. A second manifest is a Deployment with the same setting. A third manifest sets the restricted controls above and replaces the image command with `sleep`. A [command in the configuration](https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/) overrides the image's default command. Predict which API objects will be stored before you open each solution.

This exercise does not install the Secrets Store CSI Driver.

The NetworkPolicy manifest copies the default-deny ingress example and is applied in the lab namespace. The Pod, Deployment, Role, and RoleBinding manifests are the exercise files.

**Lab tool snapshot — as of 2026-12-09.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and [kubectl v1.37.3](https://github.com/kubernetes/kubernetes/releases/tag/v1.37.3). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest used below. The web image is pinned by digest. Allow registry access for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, a private kubeconfig, and two namespaces. `dso_kubectl` calls `kubectl` with that kubeconfig and context. Commands take their namespace from the manifest they apply or delete, from `-n`, or, when the object is a namespace itself, from the namespace name they are given. Setup records the Docker daemon and node identities and prints `Setup complete` last. Cleanup checks those identities. If `kind create cluster` or the node lookup fails, Setup runs `kind delete cluster` for the cluster name it chose before it returns 1. If the name is in use or the cluster list cannot be searched, Setup removes its new, empty workspace directory instead and, once that succeeds, clears `DSO_DIR`, `DSO_CLUSTER` and `DSO_CONFIG`, so Setup can run again. When a new Setup run reports `Use Cleanup before repeating Setup.`, run Cleanup first. Each task below is one function that writes its manifests and then runs its checks. In a task function, a check is a command followed by `|| return 1`, or an `if` test that returns 1 when the check fails. Output that a task's check tests is first read into a variable, and the command that produced it must itself succeed, so no task check depends on the status of a pipeline. A failed check returns before the task's success line prints. Task 1 requires its apply to fail with a Pod Security rejection, and Task 2 repeats its Pod and ReplicaSet lookups up to twelve times; the explanation under each solution says what its checks require.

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

dso_node_id() {
  local rows row
  rows=$(docker ps -a --no-trunc --filter "name=$DSO_CLUSTER-control-plane" --format '{{.ID}} {{.Names}}') || return 1
  row=$(grep -Ex "[0-9a-f]{64} $DSO_CLUSTER-control-plane" <<<"$rows") || return 1
  [[ $row != *$'\n'* ]] || return 1
  printf '%s\n' "${row%% *}"
}

dso_setup() {
  local clusters client found kind_release temp_root
  [[ -z ${DSO_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  dso_local_docker || return 1
  DSO_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $DSO_DOCKER_ID ]] || return 1
  kind_release=$(kind version) || return 1
  grep -E '^(kind v)?0\.33\.0([[:space:]]|$)' <<<"$kind_release" || return 1
  client=$(command kubectl version --client) || return 1
  grep -Fx 'Client Version: v1.37.3' <<<"$client" || return 1
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  DSO_DIR=$(mktemp -d "${temp_root%/}/dojo-dso.XXXXXXXX") || return 1
  DSO_CLUSTER=dojo-dso-$(printf '%s' "${DSO_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  DSO_CONFIG=$DSO_DIR/kubeconfig
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$DSO_CLUSTER" "$DSO_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  found=0
  grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters" || found=$?
  if (( found != 1 )); then
    echo 'Cluster name in use, or the cluster list could not be searched.' >&2
    rmdir -- "$DSO_DIR" && unset DSO_DIR DSO_CLUSTER DSO_CONFIG
    return 1
  fi
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DSO_CLUSTER" \
    --kubeconfig "$DSO_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DSO_CLUSTER" --kubeconfig "$DSO_CONFIG"
    return 1
  fi
  if ! DSO_NODE=$(dso_node_id); then
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DSO_CLUSTER" --kubeconfig "$DSO_CONFIG"
    return 1
  fi
  dso_kubectl create namespace dso-baseline || return 1
  dso_kubectl create namespace dso-restricted || return 1
  printf 'Setup complete: %s\n' "$DSO_CLUSTER"
}

dso_setup
```

</details>

**Lesson advice.** If setup refuses a Docker endpoint, unset `DOCKER_HOST` and `DOCKER_CONTEXT`, because either environment variable overrides the active context, then select a local Unix-socket context with `docker context use` and run Setup again. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

### Task 1. Ask baseline enforcement about a privileged Pod

Write a Pod named `dso-insecure` in namespace `dso-baseline` whose container uses the nginx digest from the worked manifest, `command: ["sleep", "3600"]`, and `privileged: true`. Submit it once as a server-side dry run, then set `pod-security.kubernetes.io/enforce=baseline` on the namespace and apply it. Start from a namespace without the enforce label: if an earlier run of Task 1 stopped after setting the label, run Cleanup and then Setup first. Predict whether that Pod object is stored.

<details><summary>Hint</summary>

Read the enforce row and the baseline rule for a privileged container before you decide.

</details>

<details><summary>Next hint</summary>

The verification reads the Pod name in `dso-baseline`.

</details>

<details><summary>Solution and verification</summary>

```bash
dso_task1() {
  local apply_output namespace pod_name
  cat > "${DSO_DIR:?Complete Setup first}/insecure-pod.yaml" <<'EOF' || return 1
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
  dso_kubectl apply --dry-run=server -f "$DSO_DIR/insecure-pod.yaml" || return 1
  dso_kubectl label namespace dso-baseline pod-security.kubernetes.io/enforce=baseline || return 1
  namespace=$(dso_kubectl get namespace dso-baseline -o yaml) || return 1
  grep -F 'pod-security.kubernetes.io/enforce: baseline' <<<"$namespace" || return 1
  if apply_output=$(dso_kubectl apply -f "$DSO_DIR/insecure-pod.yaml" 2>&1); then
    echo 'baseline namespace stored the privileged pod' >&2
    return 1
  fi
  if ! grep -F 'violates PodSecurity' <<<"$apply_output"; then
    printf '%s\n' "$apply_output" >&2
    echo 'the apply failed without a Pod Security rejection' >&2
    return 1
  fi
  pod_name=$(dso_kubectl get pod dso-insecure -n dso-baseline --ignore-not-found -o name) || return 1
  if [[ -n $pod_name ]]; then
    echo 'baseline namespace stored the privileged pod' >&2
    return 1
  fi
  echo 'no privileged pod stored'
}
dso_task1
```

You set the baseline enforce label and read it back. The Pod sets `privileged: true`, which baseline disallows. The function returns 1 at the first check that fails, in this order: the manifest must be written, a server-side dry run of the apply must succeed before the label is set, the label command must succeed, the namespace read must succeed and its output must contain the enforce label line, the apply must fail and its output must contain `violates PodSecurity`, and the Pod lookup must itself succeed and print no Pod object of that name. Only then does it print `no privileged pod stored`. A server-side dry run submits the request without persisting the Pod, so the enforce label is the one change the task makes between the accepted dry run and the failed apply. The [Pod Security admission source](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go) at Kubernetes v1.37.0 formats an enforce rejection as `violates PodSecurity` followed by the enforced policy and the details. `grep` prints the matching error line; an apply that fails without that text prints its output and returns 1.

**Lesson advice.** Do not describe a Pod object that was not stored; there is none to read.

</details>

### Task 2. Compare a Deployment that uses the same container

Apply a Deployment named `dso-insecure` in `dso-baseline` with one replica, label `app=dso-insecure`, and the same privileged container as Task 1. Predict which object is stored, and which object you would read for a rejection.

<details><summary>Hint</summary>

The paragraph under the mode table says which objects enforce applies to, and which objects audit and warn apply to.

</details>

<details><summary>Next hint</summary>

On each try the verification first checks that no Pod with the insecure label exists, then looks for a ReplicaSet whose name is the Deployment name, a dash and a hash, and whose `pod-template-hash` label is that hash. When one appears, it reads the namespace events and the ReplicaSets.

</details>

<details><summary>Solution and verification</summary>

```bash
dso_task2() {
  local deploy_name i match pods rows
  cat > "${DSO_DIR:?Complete Setup first}/insecure-deploy.yaml" <<'EOF' || return 1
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
  dso_kubectl apply -f "$DSO_DIR/insecure-deploy.yaml" || return 1
  deploy_name=$(dso_kubectl get deployment dso-insecure -n dso-baseline -o name) || return 1
  echo "stored ${deploy_name}" || return 1
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    pods=$(dso_kubectl get pods -n dso-baseline -l app=dso-insecure -o name) || return 1
    if [[ -n $pods ]]; then
      echo 'baseline namespace stored a pod labelled app=dso-insecure' >&2
      return 1
    fi
    rows=$(dso_kubectl get rs -n dso-baseline -o jsonpath='{range .items[*]}{.metadata.name} {.metadata.labels.pod-template-hash}{"\n"}{end}') || return 1
    match=0
    grep -E '^dso-insecure-([[:alnum:]]+) \1$' <<<"$rows" || match=$?
    if (( match > 1 )); then
      echo 'grep could not search the ReplicaSet list' >&2
      return 1
    fi
    if (( match == 0 )); then
      dso_kubectl get events -n dso-baseline || return 1
      dso_kubectl get rs -n dso-baseline || return 1
      echo 'no pod stored; a ReplicaSet in the Deployment name-and-hash format exists' || return 1
      return 0
    fi
    if (( i < 12 )); then
      sleep 5 || return 1
    fi
  done
  echo 'no ReplicaSet row matched the Deployment name-and-hash format' >&2
  return 1
}
dso_task2
```

The Deployment object is stored. The function returns 1 if the manifest write, the apply, the Deployment read or the `stored` line fails. On each of up to twelve tries, five seconds apart with no wait after the last, it requires the Pod lookup to succeed and find no Pod with the insecure label, and the ReplicaSet read to succeed. It then runs `grep` on that ReplicaSet list for a name in the `[DEPLOYMENT-NAME]-[HASH]` format the Deployment page documents whose `pod-template-hash` label equals that HASH. A match ends the loop, no match starts the next try, and a `grep` error (status 2) returns 1. Earlier ReplicaSets from a retried template also match. The check reads names and labels only, so it shows that a ReplicaSet in that format exists, not which object created it. On a match, the function reads the namespace events and the ReplicaSets, returning 1 if either read fails, then prints the success line. Twelve tries without a match return 1. Read the lines `kubectl get events` prints, and read the ReplicaSet.

**Lesson advice.** A missing Pod is not, by itself, proof that enforce was the only check. Read the events and the ReplicaSet before you name a cause.

</details>

### Task 3. Run a restricted Deployment

In namespace `dso-restricted`, set `pod-security.kubernetes.io/enforce=restricted`. Apply a Deployment named `dso-secure` with one replica and label `app=dso-web`. On the pod set `runAsNonRoot: true`, `runAsUser: 1000`, and `seccompProfile.type: RuntimeDefault`. On the container set `allowPrivilegeEscalation: false`, drop `ALL`, use the same nginx digest, and set `command` to `sleep` and `3600`. Predict whether a Pod is stored after `kubectl rollout status` reports the rollout done.

<details><summary>Hint</summary>

The restricted list above names those controls. The worked manifest shows which fields sit on the pod and which sit on the container.

</details>

<details><summary>Next hint</summary>

The `command` you define in the manifest overrides the default command that the container image provides. Here that command is `sleep` with `3600`.

</details>

<details><summary>Solution and verification</summary>

```bash
dso_task3() {
  local namespace web_pod
  cat > "${DSO_DIR:?Complete Setup first}/secure-deploy.yaml" <<'EOF' || return 1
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
  dso_kubectl label namespace dso-restricted pod-security.kubernetes.io/enforce=restricted || return 1
  namespace=$(dso_kubectl get namespace dso-restricted -o yaml) || return 1
  grep -F 'pod-security.kubernetes.io/enforce: restricted' <<<"$namespace" || return 1
  dso_kubectl apply -f "$DSO_DIR/secure-deploy.yaml" || return 1
  dso_kubectl rollout status deployment/dso-secure -n dso-restricted --timeout=180s || return 1
  web_pod=$(dso_kubectl get pod -n dso-restricted -l app=dso-web -o name) || return 1
  if [[ -z $web_pod ]]; then
    echo 'restricted namespace stored no web pod' >&2
    return 1
  fi
  echo "stored ${web_pod}"
}
dso_task3
```

You set the restricted enforce label, then read it back. Pod-level `runAsNonRoot`, `runAsUser` 1000, and `seccompProfile.type` `RuntimeDefault` are restricted controls cited above. The container sets `allowPrivilegeEscalation` to false and drops `ALL`. The image reference includes a digest. `rollout status` watches the rollout until it finishes, and fails when the 180-second timeout ends the watch first. The function returns 1 at the first check that fails, in this order: the manifest write, the label command, the namespace read, the `grep` for the enforce label line in that read's output, the apply, the rollout watch, and the Pod lookup, which must also find a Pod with the web label. Only then does it print the stored Pod name.

**Lesson advice.** If the rollout times out, check whether a Pod was stored before you change the digest. If no Pod exists, read the ReplicaSet and the events. If a Pod exists, read that Pod: a stored Pod can still be Pending while it waits to be scheduled or for its image to download.

</details>

### Task 4. Store a NetworkPolicy and a narrow Role

In namespace `dso-restricted`, store a NetworkPolicy named `default-deny-ingress` with an empty pod selector and `policyTypes` listing `Ingress` only. Store a ServiceAccount named `dso-reader`, a Role named `dso-pod-reader` whose rules grant `get` and `list` on pods, and a RoleBinding of that Role to that ServiceAccount. Predict what replacing `Ingress` with `Egress` in `policyTypes` would change for the pods in this namespace, and what binding `cluster-admin` would grant instead of the narrow Role. This task does not send traffic and does not call `kubectl auth can-i`.

<details><summary>Hint</summary>

Reread the `policyTypes` paragraph: a listed value isolates only the direction it names, and the default applies only when no `policyTypes` are specified.

</details>

<details><summary>Next hint</summary>

The checks read three stored values: the NetworkPolicy's `policyTypes`, the Role's verbs and resources, and the RoleBinding's subject.

</details>

<details><summary>Solution and verification</summary>

```bash
dso_task4() {
  local types rule subject
  cat > "${DSO_DIR:?Complete Setup first}/netpol.yaml" <<'EOF' || return 1
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF
  cat > "$DSO_DIR/sa.yaml" <<'EOF' || return 1
apiVersion: v1
kind: ServiceAccount
metadata:
  name: dso-reader
  namespace: dso-restricted
EOF
  cat > "$DSO_DIR/role.yaml" <<'EOF' || return 1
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
  cat > "$DSO_DIR/binding.yaml" <<'EOF' || return 1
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
  dso_kubectl apply -n dso-restricted -f "$DSO_DIR/netpol.yaml" || return 1
  dso_kubectl apply -f "$DSO_DIR/sa.yaml" || return 1
  dso_kubectl apply -f "$DSO_DIR/role.yaml" || return 1
  dso_kubectl apply -f "$DSO_DIR/binding.yaml" || return 1
  types=$(dso_kubectl get networkpolicy default-deny-ingress -n dso-restricted -o jsonpath='{.spec.policyTypes[*]}') || return 1
  if [[ $types != Ingress ]]; then
    echo "stored policyTypes: ${types}" >&2
    return 1
  fi
  rule=$(dso_kubectl get role dso-pod-reader -n dso-restricted -o jsonpath='{.rules[0].verbs[*]}/{.rules[0].resources[*]}') || return 1
  if [[ $rule != 'get list/pods' ]]; then
    echo "stored role rule: ${rule}" >&2
    return 1
  fi
  subject=$(dso_kubectl get rolebinding dso-pod-reader -n dso-restricted -o jsonpath='{.subjects[0].kind}/{.subjects[0].name}') || return 1
  if [[ $subject != ServiceAccount/dso-reader ]]; then
    echo "stored binding subject: ${subject}" >&2
    return 1
  fi
  echo "policyTypes ${types}; rule ${rule}; subject ${subject}"
}
dso_task4
```

The function returns at the first failed command, so the summary line prints only when every manifest write, apply and read-back succeeded and matched. The NetworkPolicy file matches the default-deny ingress example: an empty pod selector and a `policyTypes` list containing `Ingress`. The checks use [JSONPath](https://kubernetes.io/docs/reference/kubectl/jsonpath/) templates, where the `*` wildcard gets all objects in a list, to read back the stored `policyTypes`, the Role's verbs and resources, and the RoleBinding's subject. None of these checks send traffic or evaluate an impersonated identity.

**What would break:** With `Egress` in place of `Ingress`, the file would have the same pod selector and `policyTypes` as the documented default-deny egress example. In a cluster whose network plugin implements NetworkPolicy, the selected pods would not be allowed egress traffic through a policy rule, apart from traffic to their own node and replies on allowed connections (a pod cannot block access to itself). That policy would not change the ingress isolation behavior of any pod, so the swap would also remove the ingress isolation this policy gave, unless another NetworkPolicy that selects those pods has `Ingress` in its `policyTypes`. The page cautions that a default deny-all egress policy also blocks DNS traffic. Deleting the `policyTypes` field instead would not lift ingress isolation, because `Ingress` is set by default when no `policyTypes` are specified, and this policy has no egress rules. If the RoleBinding used `cluster-admin`, the ServiceAccount would have full control over every resource in the role binding's namespace, including the namespace itself.

</details>

### Transfer: match one running-process failure to the snapshot

This transfer case practises the Compare outcome on the restricted Deployment from Task 3: match one failure to the snapshot row whose pinned documentation describes that kind of check.

A restricted Deployment is running. An hour later the process starts a shell you did not put in the container command. The image digest has not changed. Which snapshot row names events such as syscalls, which row names runtime security across development and deployment, and which rows describe checks that act before or when the Pod is admitted?

<details><summary>Check your reasoning</summary>

**Lesson advice.** Events such as syscalls: Falco, which detects and alerts on abnormal behavior in real-time. Runtime security across development and deployment: Kubescape, which also names hardening and posture management. Before or at admission: Trivy, which names container images among its targets; KubeLinter, which analyzes Kubernetes YAML files; Gatekeeper, which its introduction calls a validating and mutating webhook; Kyverno, which uses admission controls; and Kubescape again, because its README also lists admission control with Validating Admission Policies. A shell started an hour after admission is runtime behavior, so the first two rows are where to look. Open the pinned README before you treat a row as a command you can run.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon, or the lab node's container ID no longer matches the ID recorded at setup, stop and recover the original context before retrying.

<details><summary>Cleanup commands</summary>

```bash
dso_cleanup() {
  local clusters found node expected temp_root file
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
  found=0
  grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters" || found=$?
  if (( found > 1 )); then
    echo 'The cluster list could not be searched.' >&2
    return 1
  fi
  if (( found == 0 )); then
    node=$(dso_node_id) || return 1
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
  found=0
  grep -Fxq -- "$DSO_CLUSTER" <<<"$clusters" || found=$?
  if (( found != 1 )); then
    echo 'Lab cluster is still present, or the cluster list could not be searched.' >&2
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

- [ ] In `dso-baseline`, confirm the server-side dry run of the privileged Pod succeeds before the label is set, and the apply after the label fails with a `violates PodSecurity` error and does not leave a Pod object named `dso-insecure`.
- [ ] Confirm the insecure Deployment object is stored, a ReplicaSet named in the `[DEPLOYMENT-NAME]-[HASH]` format with a matching `pod-template-hash` label appears, and no Pod with label `app=dso-insecure` is stored.
- [ ] Confirm the baseline namespace label is `pod-security.kubernetes.io/enforce=baseline` and the restricted namespace label is `pod-security.kubernetes.io/enforce=restricted`.
- [ ] Confirm `rollout status` for `dso-secure` finishes and a Pod labelled `app=dso-web` has a name.
- [ ] Confirm the stored NetworkPolicy lists only `Ingress` in `policyTypes`, the Role grants `get` and `list` on pods, and the RoleBinding's subject is the `dso-reader` ServiceAccount. Do not treat that read as evidence that packets changed.
- [ ] Confirm the lab cluster is gone and the private workspace has been removed.

## Sources

- [DevSecOps (CNCF glossary)](https://glossary.cncf.io/devsecops/index.md)
- [Shift Left (CNCF glossary)](https://glossary.cncf.io/shift-left/index.md)
- [Cloud Native Security and Kubernetes](https://kubernetes.io/docs/concepts/security/cloud-native-security/)
- [Container images](https://kubernetes.io/docs/concepts/containers/images/)
- [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/)
- [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [JSONPath support](https://kubernetes.io/docs/reference/kubectl/jsonpath/)
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Define a command and arguments](https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/)
- [SLSA v1.1 levels at tag v1.2](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md)
- [in-toto Attestation Framework v1.2.0](https://raw.githubusercontent.com/in-toto/attestation/v1.2.0/README.md)
- [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)
- [OPA Gatekeeper v3.23.1 README](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md)
- [OPA Gatekeeper v3.23.1 introduction](https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/website/docs/intro.md)
- [Kyverno v1.20.0 README](https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md)
- [Falco 0.45.2 README](https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md)
- [KubeLinter v0.8.3 README](https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md)
- [Kubescape v4.0.21 README](https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md)
- [Sealed Secrets v0.41.2 README](https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md)
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Kubernetes v1.37.3 release](https://github.com/kubernetes/kubernetes/releases/tag/v1.37.3)
- [Install kubectl on Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/)

## Next Module

[Module 0.1: Cluster Setup](/k8s/cka/part0-environment/module-0.1-cluster-setup/)
