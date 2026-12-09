# Modern DevOps 1.6 guidance claims, second writer (#2278)

Every `author_guidance` claim the seed proposes, by ID. Each premise is a verbatim sentence or phrase from a captured candidate outside the lesson; the seed carries the candidates and their snapshot digests. This file is a proposal for the editorial reviewer and the round verifier, not an approval. It replaces the earlier preparation's file of the same name.

## MD16-G001 (page lines 29–29)

Claim text:

> **Lesson advice.** Pin the image by digest, because a tag can move and a digest is fixed. Let the namespace's enforce label reject the privileged Pod, because enforce rejects a Pod that violates the level. Narrow the pipeline's list access, because list access to Secrets fetches their contents. None of the three watches what a process does after it starts; that job belongs to a runtime detector, which observes events such as syscalls.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | observes events, such as syscalls |

Candidates: `https://kubernetes.io/docs/concepts/containers/images/`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://kubernetes.io/docs/concepts/security/secrets-good-practices/`, `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`

## MD16-G002 (page lines 55–55)

Claim text:

> **Lesson advice.** Put each check in the earliest phase that can see the problem, and keep a check in the later phases for what the earlier ones cannot see. When a check blocks a change, make its failure tell the developer what to change, so the check moves the project forward instead of only stopping it.

| Premise | Text |
| --- | --- |
| P1 | Shift Left is the practice of implementing tests, security, or other development practices early in the software development lifecycle rather than towards the end. |
| P2 | teams can implement testing and security throughout the development lifecycle. |
| P3 | The goal is not to be a blocker but to enforce security policies while giving users accurate information on how to move their project forward. |

Candidates: `https://glossary.cncf.io/shift-left/index.md`, `https://glossary.cncf.io/devsecops/index.md`

## MD16-G003 (page lines 61–61)

Claim text:

> **Lesson advice.** The moving tag is a distribute question about the image you execute. The privileged container is a deploy question about what can be deployed in that namespace. The pipeline identity's list access to Secrets is a runtime access question about authorization for the API. The Kubernetes page files Pod Security Standards under runtime compute; this lesson practices them at the moment the API receives a Pod.

| Premise | Text |
| --- | --- |
| P1 | Ensure the security of the supply chain for container images you execute. |
| P2 | Ensure appropriate restrictions on what can be deployed, who can deploy it, and where it can be deployed. |
| P3 | implementing effective authentication and authorization for API access. |
| P4 | Enforce Pod Security Standards for applications to help ensure they run with only the necessary privileges. |
| P5 | Pod security restrictions are applied at the namespace level when pods are created. |
| P6 | Tags can be moved to point to different images, but digests are fixed. |

Candidates: `https://kubernetes.io/docs/concepts/security/cloud-native-security/`, `https://kubernetes.io/docs/concepts/containers/images/`, `https://kubernetes.io/docs/concepts/security/pod-security-standards/`, `https://kubernetes.io/docs/concepts/security/secrets-good-practices/`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`

## MD16-G004 (page lines 77–77)

Claim text:

> **Lesson advice.** Pin a digest when the bits a container runs must stay fixed. Do not describe a moved tag as a restart: a pull happens when the kubelet launches a container, not when a registry moves a tag.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. |

Candidates: `https://kubernetes.io/docs/concepts/containers/images/`

## MD16-G005 (page lines 83–83)

Claim text:

> **Lesson advice.** A digest is a hash of the image's content, so it fixes which bits a pull uses. It says nothing about who built those bits or from which inputs. Build provenance answers that second question, and the levels in this section say how hard that provenance is to forge.

| Premise | Text |
| --- | --- |
| P1 | Digests are hashes of the image's content, and are immutable. |
| P2 | Provenance describes what entity built the artifact, what process they used, and what the inputs were |
| P3 | but is trivial to bypass or forge. |

Candidates: `https://kubernetes.io/docs/concepts/containers/images/`, `https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md`

## MD16-G006 (page lines 98–98)

Claim text:

> **Lesson advice.** Ask which build level a team can meet today, and name what that level leaves open. Even L3 speaks of most adversaries, not every adversary.

| Premise | Text |
| --- | --- |
| P1 | vulnerability that is beyond the capabilities of most adversaries. |

Candidates: `https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md`

## MD16-G007 (page lines 186–193)

Claim text:

> flowchart LR
>   Apply["Apply a manifest"] --> Kind{"Which object did you apply?"}
>   Kind -->|A bare Pod| PodStored{"Was the Pod stored?"}
>   Kind -->|A Deployment| Dep["The Deployment can be stored; enforce checks the Pods its ReplicaSet creates"]
>   Dep --> RS["Read the ReplicaSet and the namespace events"]
>   PodStored -->|No| None["No Pod object exists to describe"]
>   PodStored -->|Yes| Pending["Pending: waiting to be scheduled or downloading images"]
>   Pending --> Watch["Once a container runs, a runtime detector can observe its syscalls"]

| Premise | Text |
| --- | --- |
| P1 | enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | This includes time a Pod spends waiting to be scheduled as well as the time spent downloading container images over the network. |
| P5 | observes events, such as syscalls |
| P6 | Pods follow a defined lifecycle, starting in the Pending phase |
| P7 | It creates a ReplicaSet to bring up three nginx Pods |

Candidates: `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/`, `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`, `https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/`, `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`

## MD16-G008 (page lines 183–183)

Claim text:

> **Lesson advice.** When you want a create to fail visibly, send a Pod, not a Deployment. After a Deployment apply, check whether any Pod exists, and read the ReplicaSet its controller created and the namespace events. A missing Pod is not, by itself, proof that enforce was the only check.

| Premise | Text |
| --- | --- |
| P1 | enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | Your Deployment may get stuck trying to deploy its newest ReplicaSet without ever completing. |
| P5 | Insufficient quota |

Candidates: `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/`, `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`

## MD16-G009 (page lines 253–253)

Claim text:

> **Lesson advice.** Give a pipeline its own ServiceAccount, and do not bind `cluster-admin` to it. Write a Role whose rules name the verbs and resources that identity needs, so a leaked pipeline credential can do only those things.

| Premise | Text |
| --- | --- |
| P1 | Use ServiceAccounts to provide and manage security identities for workloads and cluster components. |
| P2 | Allows super-user access to perform any action on any resource. |
| P3 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |
| P4 | Permissions are purely additive (there are no "deny" rules). |

Candidates: `https://kubernetes.io/docs/concepts/security/cloud-native-security/`, `https://kubernetes.io/docs/reference/access-authn-authz/rbac/`

## MD16-G010 (page lines 297–297)

Claim text:

> **Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | it is implementation defined as to whether the change will take effect for that existing connection or not. |

Candidates: `https://kubernetes.io/docs/concepts/services-networking/network-policies/`

## MD16-G011 (page lines 335–349)

Claim text:

> **Lesson advice.** When a review names a risk, start from the risk, not the tool. This map sends each risk this lesson covers to the check that acts on it.
>
> ```mermaid
> flowchart TD
>   Start["What are you checking?"]
>   Start --> Image["A tag and no digest"]
>   Start --> Pod["A privileged container or a HostPath volume"]
>   Start --> Secret["Base64 in a Secret, or list access"]
>   Start --> Net["A pod open to every connection"]
>   Start --> Run["A new process after the Pod is running"]
>   Image --> Pin["Pin a digest"]
>   Pod --> Level["Baseline forbids privileged and HostPath. Enforce rejects the Pod."]
>   Secret --> Enc["Base64 is not encryption. List access fetches contents."]
>   Net --> Pol["A NetworkPolicy isolates a direction only when the network plugin implements it"]
>   Run --> Falco["Falco observes events such as syscalls"]

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Privileged Pods disable most security mechanisms and must be disallowed. |
| P3 | HostPath volumes must be forbidden. |
| P4 | Policy violations will cause the pod to be rejected. |
| P5 | Base64 encoding is not an encryption method, it provides no additional confidentiality over plain text. |
| P6 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P7 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P8 | observes events, such as syscalls |

Candidates: `https://kubernetes.io/docs/concepts/containers/images/`, `https://kubernetes.io/docs/concepts/security/pod-security-standards/`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://kubernetes.io/docs/concepts/security/secrets-good-practices/`, `https://kubernetes.io/docs/concepts/services-networking/network-policies/`, `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`

## MD16-G012 (page lines 314–328)

Claim text:

> flowchart LR
>   subgraph Before ["Before deploy: read an artifact"]
>     Img["Trivy: images, filesystems, repositories, Kubernetes"]
>     Yaml["KubeLinter: YAML, Helm charts, Kustomize"]
>   end
>   subgraph Admission ["When the API receives an object"]
>     Policy["Gatekeeper or Kyverno: a policy object"]
>     Admit["Enforce label: reject a violating Pod"]
>   end
>   subgraph Running ["While a process runs"]
>     Live["Falco: detects and alerts on abnormal behavior, observes syscalls"]
>   end
>   Before --> Admission --> Running
>   Span["Kubescape: hardening, posture, and runtime security across development and deployment"] -.-> Before
>   Span -.-> Running

| Premise | Text |
| --- | --- |
| P1 | Container Image - Filesystem - Git Repository (remote) - Virtual Machine Image - Kubernetes |
| P2 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P3 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P4 | Validate, mutate, generate, and clean up resources using Kubernetes admission controls and background scans. |
| P5 | Policy violations will cause the pod to be rejected. |
| P6 | detect and alert on abnormal behavior and potential security threats in real-time |
| P7 | observes events, such as syscalls |
| P8 | from left to right across the entire development and deployment lifecycle |
| P9 | hardening, posture management, and runtime security |

Candidates: `https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md`, `https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md`, `https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md`, `https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`, `https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md`

## MD16-G013 (page lines 331–331)

Claim text:

> **Lesson advice.** Pick a row by the question you are asking, not by the tool you already run. A question about what is inside an image or a manifest goes to a scanner or linter row. A question about what the cluster may accept goes to a policy engine row, while RBAC still decides who may act. A question about what a running process does goes to the runtime row. Keeping an encrypted Secret in a repository goes to the Sealed Secrets row. Open the pinned README before you rely on a command flag.

| Premise | Text |
| --- | --- |
| P1 | Known vulnerabilities (CVEs) |
| P2 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P3 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P4 | Kyverno does not replace, but works in conjunction with, Kubernetes RBAC |
| P5 | observes events, such as syscalls |
| P6 | safe to store - even inside a public repository. |

Candidates: `https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md`, `https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md`, `https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md`, `https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md`, `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`, `https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md`, `https://kubernetes.io/docs/reference/access-authn-authz/rbac/`

## MD16-G014 (page lines 357–357)

Claim text:

> | Committing a Secret manifest with base64 data | Checking it in to a source repository makes the secret available to everyone who can read the manifest. Keep the value in an external store or commit a SealedSecret instead. |

| Premise | Text |
| --- | --- |
| P1 | checking it in to a source repository means the secret is available to everyone who can read the manifest. |
| P2 | You can use third-party Secrets store providers to keep your confidential data outside your cluster |
| P3 | safe to store - even inside a public repository. |

Candidates: `https://kubernetes.io/docs/concepts/security/secrets-good-practices/`, `https://raw.githubusercontent.com/bitnami-labs/sealed-secrets/v0.41.2/README.md`

## MD16-G015 (page lines 358–358)

Claim text:

> | Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment, only to the Pods its controller creates. Check whether any Pod exists, and read the ReplicaSet. |

| Premise | Text |
| --- | --- |
| P1 | enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |

Candidates: `https://kubernetes.io/docs/concepts/security/pod-security-admission/`, `https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/`

## MD16-G016 (page lines 360–360)

Claim text:

> | Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | it is implementation defined as to whether the change will take effect for that existing connection or not. |

Candidates: `https://kubernetes.io/docs/concepts/services-networking/network-policies/`

## MD16-G017 (page lines 361–361)

Claim text:

> | Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |

| Premise | Text |
| --- | --- |
| P1 | Allows super-user access to perform any action on any resource. |
| P2 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |

Candidates: `https://kubernetes.io/docs/reference/access-authn-authz/rbac/`

## MD16-G025 (page lines 404–404)

Claim text:

> **Lesson advice.** Do not read the open connection as evidence that the policy object is missing; read the object back instead.

| Premise | Text |
| --- | --- |
| P1 | it is implementation defined as to whether the change will take effect for that existing connection or not. |

Candidates: `https://kubernetes.io/docs/concepts/services-networking/network-policies/`

## MD16-G018 (page lines 420–420)

Claim text:

> **Lesson advice.** Shift Left means implementing security early in the lifecycle rather than towards the end, so add checks in the phases that can see each problem first. Review Secret manifests before they are checked in, because a committed base64 manifest is readable by everyone who can read it. In the distribute phase, pin the image by digest and scan it for known vulnerabilities. In the deploy phase, set the namespace's enforce label so a privileged Pod is rejected. Keep the late scan too: the glossary says teams can implement security throughout the lifecycle, and the runtime phase still needs its own checks.

| Premise | Text |
| --- | --- |
| P1 | Shift Left is the practice of implementing tests, security, or other development practices early in the software development lifecycle rather than towards the end. |
| P2 | checking it in to a source repository means the secret is available to everyone who can read the manifest. |
| P3 | Tags can be moved to point to different images, but digests are fixed. |
| P4 | Scan container images and other artifacts for known vulnerabilities. |
| P5 | Policy violations will cause the pod to be rejected. |
| P6 | teams can implement testing and security throughout the development lifecycle. |

Candidates: `https://glossary.cncf.io/shift-left/index.md`, `https://kubernetes.io/docs/concepts/security/secrets-good-practices/`, `https://kubernetes.io/docs/concepts/containers/images/`, `https://kubernetes.io/docs/concepts/security/cloud-native-security/`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`

## MD16-G019 (page lines 485–485)

Claim text:

> **Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

| Premise | Text |
| --- | --- |
| P1 | you can use the docker context use <context-name> command to switch between them. |
| P2 | This command displays system wide information regarding the Docker installation. |
| P3 | Functions are executed in the context of the calling shell; there is no new process created to interpret them |

Candidates: `https://docs.docker.com/engine/manage-resources/contexts/`, `https://docs.docker.com/reference/cli/docker/system/info/`, `https://man7.org/linux/man-pages/man1/bash.1.html`

## MD16-G020 (page lines 536–536)

Claim text:

> **Lesson advice.** Do not describe a Pod object that was not stored; there is none to read.

| Premise | Text |
| --- | --- |
| P1 | Policy violations will cause the pod to be rejected. |

Candidates: `https://kubernetes.io/docs/concepts/security/pod-security-admission/`

## MD16-G021 (page lines 612–612)

Claim text:

> **Lesson advice.** A missing Pod is not, by itself, proof that enforce was the only check. Read the events and the ReplicaSet before you name a cause.

| Premise | Text |
| --- | --- |
| P1 | Your Deployment may get stuck trying to deploy its newest ReplicaSet without ever completing. |
| P2 | Insufficient quota |
| P3 | enforce mode is not applied to workload resources, only to the resulting pod objects. |

Candidates: `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`, `https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/`, `https://kubernetes.io/docs/concepts/security/pod-security-admission/`

## MD16-G022 (page lines 679–679)

Claim text:

> **Lesson advice.** If the rollout times out, check whether a Pod was stored before you change the digest. If no Pod exists, read the ReplicaSet and the events. If a Pod exists, read that Pod: a stored Pod can still be Pending while it waits to be scheduled or for its image to download.

| Premise | Text |
| --- | --- |
| P1 | rollout status' will watch the status of the latest rollout until it's done. |
| P2 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P3 | This includes time a Pod spends waiting to be scheduled as well as the time spent downloading container images over the network. |
| P4 | Only the digest will be used for pulling. |
| P5 | Your Deployment may get stuck trying to deploy its newest ReplicaSet without ever completing. |

Candidates: `https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/`, `https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/`, `https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/`, `https://kubernetes.io/docs/concepts/containers/images/`, `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`

## MD16-G023 (page lines 781–781)

Claim text:

> **Lesson advice.** Events such as syscalls: Falco, which detects and alerts on abnormal behavior in real-time. Runtime security across development and deployment: Kubescape, which also names hardening and posture management. Before or at admission: Trivy, which names container images and Kubernetes among its targets; KubeLinter, which analyzes Kubernetes YAML files; and Gatekeeper and Kyverno, which describe policy objects. A shell started an hour after admission is runtime behavior, so the first two rows are where to look. Open the pinned README before you treat a row as a command you can run.

| Premise | Text |
| --- | --- |
| P1 | detect and alert on abnormal behavior and potential security threats in real-time |
| P2 | observes events, such as syscalls |
| P3 | hardening, posture management, and runtime security |
| P4 | Container Image |
| P5 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P6 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P7 | Validate, mutate, generate, and clean up resources using Kubernetes admission controls and background scans. |

Candidates: `https://raw.githubusercontent.com/falcosecurity/falco/0.45.2/README.md`, `https://raw.githubusercontent.com/kubescape/kubescape/v4.0.21/README.md`, `https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md`, `https://raw.githubusercontent.com/stackrox/kube-linter/v0.8.3/README.md`, `https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/README.md`, `https://raw.githubusercontent.com/kyverno/kyverno/v1.20.0/README.md`

## MD16-G024 (page lines 787–787)

Claim text:

> **Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon, or `docker inspect` on the lab node does not match the node recorded at setup, stop and recover the original context before retrying.

| Premise | Text |
| --- | --- |
| P1 | This command displays system wide information regarding the Docker installation. |
| P2 | Print output using the given Go template. |
| P3 | To see all the clusters you have created, you can use the get clusters command. |
| P4 | Functions are executed in the context of the calling shell; there is no new process created to interpret them |
| P5 | you can use the docker context use <context-name> command to switch between them. |

Candidates: `https://docs.docker.com/reference/cli/docker/system/info/`, `https://docs.docker.com/reference/cli/docker/inspect/`, `https://docs.docker.com/engine/manage-resources/contexts/`, `https://kind.sigs.k8s.io/docs/user/quick-start/`, `https://man7.org/linux/man-pages/man1/bash.1.html`
