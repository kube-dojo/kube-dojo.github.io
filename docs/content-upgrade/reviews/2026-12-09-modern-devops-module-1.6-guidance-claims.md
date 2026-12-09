# Modern DevOps 1.6 guidance claims (#2278)

Author proposals for the labelled lesson-advice claims on the repaired page. This is not an approval. The final editorial decides each claim ID.

Page SHA-256: `e66d5daecd9c6cd540ef26b2f21e7bf40c8f07a922b4194427d7b99b045d3735`

## MD16-G001

Lines 27-27.

**Lesson advice.** Pin the image when the running bits must stay fixed. Reject the Pod when the namespace label says violations are rejected. Narrow list access to Secrets, because that access fetches their contents. Use a runtime detector for behavior that those earlier checks do not describe.

| Premise | Text |
| --- | --- |
| P1 | Tags can be moved to point to different images, and digests are fixed. |
| P2 | Enforce mode rejects a pod that violates the selected Pod Security Standards level. |
| P3 | Granting list access to Secrets implicitly lets the subject fetch the contents of the Secrets. |
| P4 | The Falco README says Falco observes events such as syscalls. |

## MD16-G002

Lines 93-93.

**Lesson advice.** When you want a create to fail, send a Pod, or read the Pods a controller tried to create. Do not treat a successful Deployment apply as evidence that the Pod template passed enforce.

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |
| P2 | Policy violations in enforce mode cause the pod to be rejected. |

## MD16-G003

Lines 103-103.

**Lesson advice.** Do not bind `cluster-admin` to a pipeline identity. Write a Role whose rules name the verbs and resources that identity needs.

| Premise | Text |
| --- | --- |
| P1 | The cluster-admin role allows super-user access to perform any action on any resource. |
| P2 | A Role contains rules that represent a set of permissions. |

## MD16-G004

Lines 123-123.

**Lesson advice.** Read the object back when you are checking that the API stored your policy. Do not treat that read as evidence that packets changed, and do not assume an existing connection closes.

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy resource without a controller that implements it will have no effect. |
| P2 | When policies that apply to an existing connection change, it is implementation defined whether the change takes effect for that connection. |

## MD16-G005

Lines 138-138.

**Lesson advice.** Ask which build level a team can meet today, and say what that level does not stop. L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build and still describes most adversaries, not every adversary.

| Premise | Text |
| --- | --- |
| P1 | The SLSA L1 summary says provenance at that level is trivial to bypass or forge. |
| P2 | SLSA build L2 names tampering after the build. |
| P3 | SLSA build L3 names tampering during the build, and its summary says forging it requires exploiting a vulnerability beyond the capabilities of most adversaries. |

## MD16-G006

Lines 154-154.

**Lesson advice.** Match the failure to the row that describes that kind of check. Use Trivy when the question is about packages, known vulnerabilities, misconfigurations, or secrets in a target it lists. Use KubeLinter when the question is about static Kubernetes YAML. Use Gatekeeper or Kyverno when the question is about a policy object the cluster will apply, and keep RBAC for access. Use Falco when the question is about runtime behavior. Use Sealed Secrets when the question is how to store an encrypted Secret object in git. Re-read the pinned README before you rely on a command flag. This lesson does not teach those commands.

| Premise | Text |
| --- | --- |
| P1 | The Trivy README lists scanners for known vulnerabilities, misconfigurations, and sensitive information and secrets. |
| P2 | KubeLinter analyzes Kubernetes YAML files. |
| P3 | Gatekeeper describes native Kubernetes CRDs for constraints and constraint templates. |
| P4 | Kyverno says it does not replace Kubernetes RBAC. |
| P5 | The Falco README says Falco observes events such as syscalls. |
| P6 | Sealed Secrets describes encrypting a Secret into a SealedSecret that is safe to store in a repository. |

## MD16-G007

Lines 160-160.

| Treating base64 as encryption | The good-practices page says base64 encoding is not an encryption method and provides no additional confidentiality over plain text. Configure encryption at rest when Secret data in etcd must be encrypted. |

| Premise | Text |
| --- | --- |
| P1 | Base64 encoding is not an encryption method, and it provides no additional confidentiality over plain text. |
| P2 | By default, Secret objects are stored unencrypted in etcd. |

## MD16-G008

Lines 161-161.

| Reading a successful Deployment apply as a passed enforce check | Enforce is not applied to the Deployment. Read the Pod objects. |

| Premise | Text |
| --- | --- |
| P1 | Enforce mode is not applied to workload resources, only to the resulting pod objects. |

## MD16-G009

Lines 162-162.

| Expecting every NetworkPolicy to change packets | Without an implementing controller, creating the object has no effect. An existing connection's fate is implementation defined. |

| Premise | Text |
| --- | --- |
| P1 | Creating a NetworkPolicy without a controller that implements it has no effect. |
| P2 | Whether a policy change takes effect for an existing connection is implementation defined. |

## MD16-G010

Lines 163-163.

| Binding `cluster-admin` because the pipeline failed once | That role is super-user access. Name the verbs and resources in a Role instead. |

| Premise | Text |
| --- | --- |
| P1 | cluster-admin allows super-user access to perform any action on any resource. |
| P2 | A Role contains rules that represent a set of permissions. |

## MD16-G011

Lines 164-164.

| Calling `:latest` a pinned release | The images page says an omitted tag means `latest`, and that tags can move. |

| Premise | Text |
| --- | --- |
| P1 | If you do not specify an image tag, Kubernetes assumes the tag latest. |
| P2 | Tags can be moved to point to different images. |

## MD16-G012

Lines 174-174.

**Lesson advice.** Pin a digest when the running bits must stay fixed. Do not describe a moved tag as a restart.

| Premise | Text |
| --- | --- |
| P1 | Digests are immutable, and tags can be moved to point to different images. |
| P2 | The images page sets imagePullPolicy when the object is first created and does not update that field if the image tag later changes. |

## MD16-G013

Lines 200-200.

**Lesson advice.** Prefer a Role whose rules list the job's verbs and resources.

| Premise | Text |
| --- | --- |
| P1 | A Role contains rules that represent a set of permissions. |
| P2 | In a RoleBinding, cluster-admin gives full control over every resource in the binding's namespace, including the namespace itself. |

## MD16-G014

Lines 273-273.

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep the setup terminal and the printed lab identifiers for cleanup.

| Premise | Text |
| --- | --- |
| P1 | Docker contexts select which daemon a Docker client talks to. |
| P2 | docker info can print the ID of the responding daemon. |

## MD16-G015

Lines 419-419.

**Lesson advice.** If the rollout times out, read the Pod before you change the digest in the manifest. Enforce rejects a Pod that violates the level. An image reference that includes a digest is pulled by that digest.

| Premise | Text |
| --- | --- |
| P1 | Enforce mode rejects a pod that violates the selected level. |
| P2 | When an image reference includes a digest, Kubernetes pulls the image by that digest. |
| P3 | kubectl rollout status watches the status of a rollout. |

## MD16-G016

Lines 492-492.

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon or node, stop and recover the original context before retrying.

| Premise | Text |
| --- | --- |
| P1 | docker info can print the ID of the responding daemon. |
| P2 | docker inspect can print a container ID. |
| P3 | kind get clusters lists cluster names. |

## MD16-G017

Lines 553-553.

**Lesson advice.** Falco's README describes real-time detection of abnormal behavior and says Falco observes events such as syscalls. Trivy and KubeLinter describe earlier checks: known vulnerabilities, secrets, misconfigurations, and static YAML. Gatekeeper and Kyverno describe policy objects. None of those earlier rows say they observe a syscall from a process that was already admitted. Re-read the pinned README before you treat a row as a command you can run.

| Premise | Text |
| --- | --- |
| P1 | The Falco README says Falco detects abnormal behavior in real time and observes events such as syscalls. |
| P2 | The Trivy README lists scanners for known vulnerabilities, secrets, and misconfigurations. |
| P3 | KubeLinter analyzes Kubernetes YAML files. |
| P4 | Gatekeeper and Kyverno describe policy objects for a cluster. |
