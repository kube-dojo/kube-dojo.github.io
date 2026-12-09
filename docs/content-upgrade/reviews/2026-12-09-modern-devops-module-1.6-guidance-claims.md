# Modern DevOps 1.6 guidance claims (#2278)

Author proposals for the labelled lesson-advice claims on the class-fix page. This is not an approval. The next editorial decides each claim ID.

Page SHA-256: `8a385b8e6df5809e8027f74f177475a8013ed320cf07637e49bce7471e913b18`

## MD16-G001

Lines 29-29.

**Lesson advice.** Pin the image by digest when the running bits must stay fixed. Reject the Pod when the namespace enforce label says violations are rejected. Narrow list access to Secrets, because that access fetches their contents. Use a runtime detector for behavior that those earlier checks do not describe.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | Falco observes events, such as syscalls, and detects and alerts on abnormal behavior. |

## MD16-G002

Lines 36-66.

flowchart LR
  Image["Image: a tag can move and a digest is fixed"] --> Admit["Admission: enforce rejects a violating Pod"]
  Admit --> Secret["Secrets: list access fetches contents"]
  Secret --> Runtime["Runtime: Falco observes events such as syscalls"]
```

```mermaid
flowchart LR
  Manifest["Manifest"] --> Apply["Apply"]
  Apply --> Stored{"Was a Pod stored?"}
  Stored -->|No| Reject["Enforce rejected the Pod"]
  Reject --> Manifest
  Stored -->|Yes| Running["A process is running"]
  Running --> Watch["Falco can observe syscalls"]
```

**Lesson advice.** Place the check where it can still change the outcome. A digest fixes the bits that a pull uses. Enforce rejects a Pod and leaves the Deployment object in place. List access is an API check, not a pull check. Falco observes a process that is already running.

```mermaid
flowchart TD
  Start["What are you checking?"]
  Start --> Image["A tag and no digest"]
  Start --> Pod["A privileged container or a HostPath volume"]
  Start --> Secret["Base64 in a Secret, or list access"]
  Start --> Net["A pod open to every connection"]
  Start --> Run["A new process after the Pod is running"]
  Image --> Pin["Pin a digest"]
  Pod --> Level["Baseline forbids both. Enforce rejects the Pod."]
  Secret --> Enc["Base64 is not encryption. List access fetches contents."]
  Net --> Pol["Isolate a direction only when a controller implements NetworkPolicy"]
  Run --> Falco["Falco observes events such as syscalls"]

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | Falco observes events, such as syscalls, and detects and alerts on abnormal behavior. |
| P5 | HostPath volumes must be forbidden. |
| P6 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |

## MD16-G003

Lines 81-81.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: a pull runs when the kubelet launches a container.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. |
| P3 | The value of imagePullPolicy of the container is always set when the object is first created, and is not updated if the image's tag or digest later changes. |

## MD16-G004

Lines 166-166.

**Lesson advice.** When you want a create to fail, send a Pod. Enforce rejects that Pod, so no Pod object is stored. A Deployment can still be stored. Check that no Pod name exists, and read the ReplicaSet the controller created. Do not describe a missing Pod as a digest problem.

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |

## MD16-G005

Lines 215-215.

**Lesson advice.** Do not bind `cluster-admin` to a pipeline identity. Write a Role whose rules name the verbs and resources that identity needs.

| Premise | Text |
| --- | --- |
| P1 | The cluster-admin role allows super-user access to perform any action on any resource. |
| P2 | A Role contains rules that represent a set of permissions. |

## MD16-G006

Lines 235-235.

**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | When the set of NetworkPolicies that applies to an existing connection changes, it is implementation defined whether the change will take effect for that existing connection. |

## MD16-G007

Lines 250-250.

**Lesson advice.** Ask which build level a team can meet today, and say what that level does not stop. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build and still describes most adversaries, not every adversary.

| Premise | Text |
| --- | --- |
| P1 | The SLSA L1 summary says provenance at that level is trivial to bypass or forge. |
| P2 | SLSA build L2 is aimed at tampering after the build. |
| P3 | SLSA build L3 is aimed at tampering during the build, and forging it requires exploiting a vulnerability beyond the capabilities of most adversaries. |

## MD16-G008

Lines 256-277.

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
  subgraph Prevent ["Before a violating Pod is stored"]
    E["Enforce rejects the Pod"]
    K["Kyverno can validate, mutate, generate, and clean up"]
    G["Gatekeeper instantiates constraints"]
  end

| Premise | Text |
| --- | --- |
| P1 | Trivy scans container images, filesystems, and Kubernetes targets for vulnerabilities, misconfigurations, and secrets. |
| P2 | KubeLinter analyzes Kubernetes YAML files. |
| P3 | Policy violations will cause the pod to be rejected. |
| P4 | Falco observes events, such as syscalls, and detects and alerts on abnormal behavior. |
| P5 | Kubescape describes hardening, posture management, and runtime security. |

## MD16-G009

Lines 290-290.

**Lesson advice.** Match the failure to the row that describes that kind of check. Use Trivy when the question is about packages, known vulnerabilities, misconfigurations, or secrets in a target it lists. Use KubeLinter when the question is about static Kubernetes YAML. Use Kubescape when the question is hardening, posture management, or runtime security across development and deployment. Use Gatekeeper or Kyverno when the question is about a policy object the cluster will apply, and keep RBAC for access. Use Falco when the question is about runtime behavior, including syscalls. Use Sealed Secrets when the question is how to store an encrypted Secret object in git. Open the pinned README before you rely on a command flag.

| Premise | Text |
| --- | --- |
| P1 | Trivy lists scanners for OS packages, known vulnerabilities, misconfigurations, and secrets. |
| P2 | KubeLinter analyzes Kubernetes YAML files and Helm charts. |
| P3 | Kubescape is a Kubernetes security platform for hardening, posture management, and runtime security. |
| P4 | Gatekeeper provides constraints and constraint templates. |
| P5 | Kyverno can validate, mutate, generate, and clean up resources, and it does not replace RBAC. |
| P6 | Falco observes events, such as syscalls, and detects and alerts on abnormal behavior. |
| P7 | Sealed Secrets encrypts a Secret into a SealedSecret that is safe to store in a repository. |

## MD16-G010

Lines 297-297.

| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment. A rejected Pod is not stored. Check that no Pod name exists, and read the ReplicaSet. |

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |

## MD16-G011

Lines 299-299.

| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | When the set of NetworkPolicies that applies to an existing connection changes, it is implementation defined whether the change will take effect for that existing connection. |

## MD16-G012

Lines 300-300.

| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |

| Premise | Text |
| --- | --- |
| P1 | The cluster-admin role allows super-user access to perform any action on any resource. |
| P2 | A Role contains rules that represent a set of permissions. |

## MD16-G013

Lines 311-311.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart: a pull runs when the kubelet launches a container.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, but digests are fixed. |
| P2 | Every time the kubelet launches a container, the kubelet requests the container runtime to pull the image. |
| P3 | Only the digest will be used for pulling. |

## MD16-G014

Lines 337-337.

**Lesson advice.** Prefer a Role whose rules list the job's verbs and resources.

| Premise | Text |
| --- | --- |
| P1 | A Role contains rules that represent a set of permissions. |
| P2 | When used in a RoleBinding, cluster-admin gives full control over every resource in the role binding's namespace, including the namespace itself. |

## MD16-G015

Lines 347-347.

**Lesson advice.** An open connection is not evidence that the policy object is missing, and it is not evidence that every connection has failed.

| Premise | Text |
| --- | --- |
| P1 | When the set of NetworkPolicies that applies to an existing connection changes, it is implementation defined whether the change will take effect for that existing connection. |
| P2 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |

## MD16-G016

Lines 410-410.

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

| Premise | Text |
| --- | --- |
| P1 | Docker contexts select which daemon a Docker client talks to. |
| P2 | docker info can print the ID of the responding daemon. |
| P3 | Bash keeps shell variables in the current terminal session. |

## MD16-G017

Lines 534-534.

**Lesson advice.** Do not describe a Pod when enforce rejected it. No Pod object was stored.

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations will cause the pod to be rejected. |

## MD16-G018

Lines 601-601.

**Lesson advice.** If the rollout times out, check whether a Pod was stored. If no Pod exists, enforce rejected it: read the ReplicaSet before you change the digest. If a Pod exists, read that Pod. An image reference that includes a digest is pulled by that digest.

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Only the digest will be used for pulling. |
| P3 | A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time. |
| P4 | kubectl rollout status watches the status of a rollout. |

## MD16-G019

Lines 690-690.

**Lesson advice.** Falco detects abnormal behavior in real time and observes events such as syscalls. Kubescape describes hardening, posture management, and runtime security across development and deployment. Trivy and KubeLinter describe earlier checks: known vulnerabilities, secrets, misconfigurations, and static YAML. Gatekeeper and Kyverno describe policy objects. Use Falco when the failure is a syscall from a process that is already running. Use Kubescape when the failure is posture across that lifecycle. Open the pinned README before you treat a row as a command you can run.

| Premise | Text |
| --- | --- |
| P1 | Falco observes events, such as syscalls, and detects and alerts on abnormal behavior. |
| P2 | Kubescape describes hardening, posture management, and runtime security across development and deployment. |
| P3 | Trivy lists scanners for known vulnerabilities, secrets, and misconfigurations. |
| P4 | KubeLinter analyzes Kubernetes YAML files. |
| P5 | Gatekeeper instantiates constraints. |
| P6 | Kyverno can validate, mutate, generate, and clean up resources. |

## MD16-G020

Lines 696-696.

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon, or `docker inspect` on the lab node does not match the node recorded at setup, stop and recover the original context before retrying.

| Premise | Text |
| --- | --- |
| P1 | docker info can print the ID of the responding daemon. |
| P2 | docker inspect returns low-level information on Docker objects and can format that information with a Go template. |
| P3 | kind get clusters lists cluster names. |

