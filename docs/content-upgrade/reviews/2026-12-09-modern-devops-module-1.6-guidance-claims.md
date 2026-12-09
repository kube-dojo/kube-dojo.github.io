# Modern DevOps 1.6 guidance claims (#2278)

Author proposals for the labelled lesson-advice claims on the editorial-3 repair. This is not an approval. The confirmation editorial decides each claim ID.

Page SHA-256: `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58`

The local coverage run at `2026-12-09T06:57:11Z` reported 138 claims, 112 factual, 26 author_guidance, zero uncovered statements, and zero premise misses.

## MD16-G001

Lines 29-29.

```
**Lesson advice.** Pin the image by digest when the running bits must stay fixed. Reject the Pod when the namespace enforce label says violations are rejected. Narrow list access to Secrets. That access fetches their contents. Use a runtime detector for behavior that those earlier checks do not describe.
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | observes events, such as syscalls |

## MD16-G002

Lines 34-37.

```
flowchart LR
  Image["Image: a tag can move and a digest is fixed"] --> Admit["Admission: enforce rejects a violating Pod"]
  Admit --> Secret["Secrets: list access fetches contents"]
  Secret --> Runtime["Runtime: Falco observes events such as syscalls"]
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | observes events, such as syscalls |

## MD16-G003

Lines 40-40.

```
**Lesson advice.** Start with the image name on this page. A tag can move and a digest is fixed. Read that name beside [Module 1.3: CI/CD Pipelines](/prerequisites/modern-devops/module-1.3-cicd-pipelines/).
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |

## MD16-G004

Lines 54-54.

```
**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: when `imagePullPolicy` is `Always`, a pull runs when the kubelet launches a container.
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. |
| P3 | The value of imagePullPolicy of the container is always set when the object is first created, and is not updated if the image's tag or digest later changes. |

## MD16-G005

Lines 64-64.

```
**Lesson advice.** Use these three levels when you choose what a namespace will reject. Read the namespace label in the next section beside [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/).
```

| Premise | Text |
| --- | --- |
| P1 | Policy violations will cause the pod to be rejected. |
| P2 | three different policies to broadly cover the security spectrum |

## MD16-G006

Lines 141-141.

```
**Lesson advice.** When you want a create to fail, send a Pod. Policy violations cause that Pod to be rejected. A Deployment can still be stored. Check that no Pod name exists, and read the ReplicaSet the controller created. Do not describe a missing Pod as a digest problem. A missing Pod is not, by itself, proof that enforce was the only check.
```

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | A missing Pod is not, by itself, proof that enforce was the only check. |

## MD16-G007

Lines 144-150.

```
flowchart LR
  Manifest["Manifest"] --> Apply["Apply"]
  Apply --> Stored{"Was a Pod stored?"}
  Stored -->|No| Reject["No Pod object was stored"]
  Reject --> Read["Read the ReplicaSet"]
  Stored -->|Yes| Running["A process is running"]
  Running --> Watch["Falco can observe syscalls"]
```

| Premise | Text |
| --- | --- |
| P1 | Policy violations will cause the pod to be rejected. |
| P2 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P3 | observes events, such as syscalls |

## MD16-G008

Lines 153-153.

```
**Lesson advice.** Place the check where it can still change the outcome. A digest fixes the bits that a pull uses. Enforce rejects a violating Pod and is not applied to the Deployment. List access fetches Secret contents. Falco observes a process that is already running.
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Only the digest will be used for pulling. |
| P3 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P4 | Policy violations will cause the pod to be rejected. |
| P5 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P6 | observes events, such as syscalls |

## MD16-G009

Lines 202-202.

```
**Lesson advice.** Do not bind `cluster-admin` to a pipeline identity. Write a Role whose rules name the verbs and resources that identity needs.
```

| Premise | Text |
| --- | --- |
| P1 | Allows super-user access to perform any action on any resource. |
| P2 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |

## MD16-G010

Lines 235-235.

```
**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.
```

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | it is implementation defined as to whether the change will take effect for that existing connection or not. |

## MD16-G011

Lines 238-249.

```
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

## MD16-G012

Lines 254-254.

```
**Lesson advice.** The image digest above fixes the bits a pull uses. The levels in this section say what forging a build record takes. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build.
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | but is trivial to bypass or forge. |
| P3 | Tampering after the build |
| P4 | Tampering during the build |
| P5 | vulnerability that is beyond the capabilities of most adversaries. |

## MD16-G013

Lines 267-267.

```
**Lesson advice.** Ask which build level a team can meet today, and say what that level does not stop. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build and still describes most adversaries, not every adversary.
```

| Premise | Text |
| --- | --- |
| P1 | but is trivial to bypass or forge. |
| P2 | Tampering after the build |
| P3 | Tampering during the build |
| P4 | vulnerability that is beyond the capabilities of most adversaries. |
| P5 | Provenance showing how the package was built |

## MD16-G014

Lines 283-302.

````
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
````

| Premise | Text |
| --- | --- |
| P1 | Container Image |
| P2 | Known vulnerabilities (CVEs) |
| P3 | Sensitive information and secrets |
| P4 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P5 | hardening, posture management, and runtime security |
| P6 | Policy violations will cause the pod to be rejected. |
| P7 | detect and alert on abnormal behavior and potential security threats in real-time |
| P8 | observes events, such as syscalls |
| P9 | Validate, mutate, generate, and clean up resources using Kubernetes admission controls and background scans. |
| P10 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P11 | Audit functionality |

## MD16-G015

Lines 305-305.

```
**Lesson advice.** Match the failure to the row that describes that kind of check. Use Trivy when the question is about packages, known vulnerabilities, misconfigurations, or secrets in a target it lists. Use KubeLinter when the question is about static Kubernetes YAML. Use Kubescape when the question is hardening, posture management, or runtime security across development and deployment. Use Gatekeeper or Kyverno when the question is about a policy object the cluster will apply, and keep RBAC for access. Use Falco when the question is about runtime behavior, including syscalls. Use Sealed Secrets when the question is how to store an encrypted Secret object in git. Open the pinned README before you rely on a command flag.
```

| Premise | Text |
| --- | --- |
| P1 | Container Image |
| P2 | Known vulnerabilities (CVEs) |
| P3 | Sensitive information and secrets |
| P4 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P5 | hardening, posture management, and runtime security |
| P6 | detect and alert on abnormal behavior and potential security threats in real-time |
| P7 | observes events, such as syscalls |
| P8 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P9 | Audit functionality |
| P10 | Validate, mutate, generate, and clean up resources using Kubernetes admission controls and background scans. |
| P11 | Kyverno does not replace, but works in conjunction with, Kubernetes RBAC |
| P12 | safe to store - even inside a public repository. |
| P13 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |

## MD16-G016

Lines 312-312.

```
| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment. Policy violations cause the Pod to be rejected. Check that no Pod name exists, and read the ReplicaSet. |
```

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |

## MD16-G017

Lines 314-314.

```
| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |
```

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | it is implementation defined as to whether the change will take effect for that existing connection or not. |

## MD16-G018

Lines 315-315.

```
| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |
```

| Premise | Text |
| --- | --- |
| P1 | Allows super-user access to perform any action on any resource. |
| P2 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |

## MD16-G019

Lines 326-326.

```
**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: when `imagePullPolicy` is `Always`, a pull runs when the kubelet launches a container.
```

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. |
| P3 | Only the digest will be used for pulling. |

## MD16-G020

Lines 352-352.

```
**Lesson advice.** Prefer a Role whose rules list the job's verbs and resources.
```

| Premise | Text |
| --- | --- |
| P1 | An RBAC Role or ClusterRole contains rules that represent a set of permissions. |
| P2 | Allows super-user access to perform any action on any resource. |
| P3 | When used in a RoleBinding, it gives full control over every resource in the role binding's namespace, including the namespace itself. |

## MD16-G021

Lines 362-362.

```
**Lesson advice.** An open connection is not evidence that the policy object is missing. Whether that existing connection changes is implementation defined.
```

| Premise | Text |
| --- | --- |
| P1 | it is implementation defined as to whether the change will take effect for that existing connection or not. |
| P2 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |

## MD16-G022

Lines 435-435.

```
**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.
```

| Premise | Text |
| --- | --- |
| P1 | you can use the docker context use <context-name> command to switch between them. |
| P2 | This command displays system wide information regarding the Docker installation. |
| P3 | Functions are executed in the context of the calling shell; there is no new process created to interpret them |

## MD16-G023

Lines 560-560.

```
**Lesson advice.** Do not describe a Pod that was not stored. Policy violations cause the Pod to be rejected. A missing Pod is not, by itself, proof that enforce was the only check.
```

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | A missing Pod is not, by itself, proof that enforce was the only check. |

## MD16-G024

Lines 627-627.

```
**Lesson advice.** If the rollout times out, check whether a Pod was stored. If no Pod exists, read the ReplicaSet before you change the digest. A missing Pod is not, by itself, proof that enforce was the only check. Enforce rejects a violating Pod. If a Pod exists, read that Pod. An image reference that includes a digest is pulled by that digest.
```

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Only the digest will be used for pulling. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | rollout status' will watch the status of the latest rollout until it's done. |
| P5 | A missing Pod is not, by itself, proof that enforce was the only check. |
| P6 | Policy violations will cause the pod to be rejected. |

## MD16-G025

Lines 716-716.

```
**Lesson advice.** Falco detects and alerts on abnormal behavior in real-time and observes events such as syscalls. Kubescape describes hardening, posture management, and runtime security across development and deployment. Trivy names container images and Kubernetes among its targets, and it names known vulnerabilities, secrets, and misconfigurations. KubeLinter analyzes Kubernetes YAML files. Gatekeeper and Kyverno describe policy objects. Use Falco when the failure is a syscall from a process that is already running. Use Kubescape when the failure is posture across that lifecycle. Open the pinned README before you treat a row as a command you can run.
```

| Premise | Text |
| --- | --- |
| P1 | detect and alert on abnormal behavior and potential security threats in real-time |
| P2 | observes events, such as syscalls |
| P3 | hardening, posture management, and runtime security |
| P4 | Container Image |
| P5 | Known vulnerabilities (CVEs) |
| P6 | Sensitive information and secrets |
| P7 | KubeLinter analyzes Kubernetes YAML files, Helm charts, and Kustomize manifests |
| P8 | Native Kubernetes CRDs for instantiating the policy library (aka "constraints") |
| P9 | Validate, mutate, generate, and clean up resources using Kubernetes admission controls and background scans. |

## MD16-G026

Lines 722-722.

```
**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon, or `docker inspect` on the lab node does not match the node recorded at setup, stop and recover the original context before retrying.
```

| Premise | Text |
| --- | --- |
| P1 | This command displays system wide information regarding the Docker installation. |
| P2 | Print output using the given Go template. |
| P3 | To see all the clusters you have created, you can use the get clusters command. |
| P4 | Functions are executed in the context of the calling shell; there is no new process created to interpret them |
| P5 | you can use the docker context use <context-name> command to switch between them. |

