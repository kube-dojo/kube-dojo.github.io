---
revision_pending: false
title: "Module 5.4: Admission Controllers"
slug: k8s/cks/part5-supply-chain-security/module-5.4-admission-controllers
sidebar:
  order: 4
lab:
  id: cks-5.4-admission-controllers
  url: https://killercoda.com/kubedojo/scenario/cks-5.4-admission-controllers
  duration: "40-45 min"
  difficulty: advanced
  environment: kubernetes
---
> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->

> **Complexity**: `[COMPLEX]` - Critical CKS policy boundary
>
> **Time to Complete**: 40-45 minutes
>
> **Prerequisites**: Module 5.3 (Static Analysis), API server request flow, Pod Security Admission

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Analyze** the Kubernetes admission sequence so mutating, validating, and quota decisions are placed at the correct point in the API request path.
2. **Configure** mutating and validating admission webhooks with failure policies, timeouts, side-effect declarations, and tight match rules.
3. **Compare** built-in admission controllers, ValidatingAdmissionPolicy, MutatingAdmissionPolicy, OPA Gatekeeper, and Kyverno for practical CKS policy enforcement.
4. **Design** safe rollout and recovery patterns for admission policies without creating avoidable control-plane outages.
5. **Apply** an exam workflow that diagnoses denied requests and builds a small validating policy in a disposable namespace.
6. **Configure** the `ImagePolicyWebhook` admission plugin through an `AdmissionConfiguration` file, a backend kubeconfig, and the kube-apiserver static Pod flags and mounts, and explain how `defaultAllow` decides fail-open or fail-closed behavior.

## Why This Module Matters

Admission control is the last programmable checkpoint before the Kubernetes API server persists an object, which makes it the security boundary that still sees requests from `kubectl`, CI jobs, GitOps controllers, operators, and compromised automation after authentication and authorization have already succeeded. Authentication answers who sent the request, authorization answers whether that principal may perform the verb on the resource, and admission answers whether this particular object shape should enter cluster state right now. That position is powerful because it covers normal write paths, and it is dangerous because a broken policy can block the same controllers and operators you need for recovery. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/))

Treat admission control as an operator skill rather than an API theory exercise. In practice you may need to explain why a Pod was denied after RBAC allowed it, identify whether the rejection came from PodSecurity, ResourceQuota, ValidatingAdmissionPolicy, Gatekeeper, Kyverno, or a custom webhook, and then decide whether the correct fix is a manifest change, policy binding change, webhook timeout adjustment, or break-glass recovery. The fastest route is a precise mental model: mutating admission may change an object, validating admission may reject it, and quota enforcement is a validating admission decision that consumes namespace budget only when the final request shape fits the policy boundary. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Kubernetes ResourceQuota Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#resourcequota))

Admission policy is also where supply-chain controls become enforceable inside the cluster. Static analysis can reject a pull request, but admission can reject a live request that bypassed the pull request, including an emergency `kubectl apply`, a controller-generated Pod, or a workload copied from another namespace. Built-in controllers handle core invariants such as ServiceAccount automation, Pod Security enforcement, LimitRange defaulting, and ResourceQuota checks; external engines such as OPA Gatekeeper and Kyverno add organization-specific policy, audit, mutation, and exception workflows; ValidatingAdmissionPolicy adds native CEL validation and MutatingAdmissionPolicy adds native CEL mutation without a separate webhook service. The CKS curriculum names this area directly: "Secure your supply chain (permitted registries, sign and validate artifacts, etc.)". ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/), [MutatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/), [CKS Curriculum v1.37](https://github.com/cncf/curriculum/blob/main/CKS_Curriculum%20v1.37.pdf), [Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/), [Kyverno Documentation](https://kyverno.io/docs/)) <!-- exam-version-literal: example 1.37 -->

A strong admission design starts with scope, then moves to language, then chooses failure behavior. Use built-ins when Kubernetes already owns the invariant. Use VAP when a short CEL expression can describe the request-local rule. Use MutatingAdmissionPolicy (MAP) when a short CEL mutation can set a default. Use Gatekeeper when Rego, OPA portability, audit, and constraints are the main requirement. Use Kyverno when YAML or CEL policy plus mutation, reports, image verification, or exceptions are the better operator fit. Only after that choice should you decide whether the control fails open or closed. That order keeps policy design tied to risk instead of tooling preference. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

Keep an admission inventory before incidents happen. List each policy surface. Record who owns it. Record whether it mutates or validates. Record its match scope. Record its failure behavior. Record where violations appear. That inventory turns a denial into a lookup task instead of a cluster-wide search. It also helps reviewers spot overlapping rules, such as PodSecurity and a custom restricted-Pod policy both denying the same field with different messages. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

## Admission Sequence and Ordering

The Kubernetes API server evaluates admission after authentication and authorization, and admission controllers are compiled-in plugins or runtime-configured webhooks and policies that act on API requests before persistence. The documentation names four special controllers as the extension points: `MutatingAdmissionWebhook` and `ValidatingAdmissionWebhook` call webhooks configured in the API, while `MutatingAdmissionPolicy` and `ValidatingAdmissionPolicy` run declarative CEL code inside the API server. It describes two admission phases: mutating controllers run first, then validating controllers. For webhooks, mutating webhooks run first and can modify the incoming object, then after all object modifications and API-server object validation are complete, validating webhooks run and can reject the request. Built-in admission plugins participate in the same admission chain according to their type, and the `--enable-admission-plugins` flag enables additional plugins without letting the operator choose a custom execution order by flag order. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

```mermaid
sequenceDiagram
    participant C as Client
    participant A as kube-apiserver
    participant M as Mutating admission
    participant S as API schema/default validation
    participant V as Validating admission
    participant E as etcd
    C->>A: CREATE or UPDATE request
    A->>A: Authentication
    A->>A: Authorization
    A->>M: Built-ins, MutatingAdmissionPolicy, MutatingAdmissionWebhook
    M-->>A: JSON patches, defaults, or reject
    A->>S: Validate final object shape
    A->>V: PodSecurity, ImagePolicyWebhook, ResourceQuota, VAP, validating webhooks
    V-->>A: Allow or reject
    A->>E: Persist accepted object
```

Pause and predict: a mutating webhook injects a 500m-CPU sidecar into every Pod in a namespace that already has a `ResourceQuota` limiting `requests.cpu`. The submitted manifest requests no CPU at all. At which admission stage does the quota decision run, and against which object shape — the YAML the user typed, or the object after mutation and LimitRanger defaulting? Write your answer before reading on: quota is a validating admission check on the final admitted shape, so the sidecar and any LimitRanger defaults count toward the namespace budget.

Use the exam shorthand "mutating, validating, quota" as a reasoning model, but remember that quota is implemented by the `ResourceQuota` validating admission controller, not by a separate API-server phase named quota. The practical reason to place quota late in your mental model is that quota should observe the request after defaults and mutations have decided the resource requests, object count, and final namespace target. If a mutating webhook adds a sidecar with CPU and memory requests, or LimitRanger defaults missing resource requests, the quota decision should be reasoned about against that final admitted shape. ([Kubernetes ResourceQuota Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#resourcequota), [Kubernetes LimitRanger Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger))

Mutating admission is not a safe place to enforce a rule that depends on seeing the final object, because another mutating controller can still change the object later in the mutation phase and mutating webhooks may be reinvoked when later mutations occur. Kubernetes documentation advises policy authors who must see the final object state to use validating admission, and it separately documents reinvocation policy because mutating webhooks should be idempotent when they are run more than once. For CKS, that means a defaulting webhook can add labels or security context fields, but the final deny decision for "all containers must be non-root" belongs in PodSecurity, ValidatingAdmissionPolicy, Gatekeeper, Kyverno, or another validating control. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

The request operation matters. Admission webhooks can match `CREATE`, `UPDATE`, `DELETE`, and `CONNECT`, while admission controllers generally do not apply to read-only `GET`, `LIST`, or `WATCH` requests. A policy that denies unsafe Pods on `CREATE` but ignores `UPDATE` may let a user create a compliant Deployment and later patch the Pod template into a prohibited state. A policy that ignores `DELETE` may be fine for workload hardening, but it is wrong for protecting namespaces, policy resources, or break-glass labels from removal. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

When you debug ordering, keep the submitted object and the admitted object separate in your notes. The submitted object is what the client sent. The admitted object is what would be stored after defaulting and mutation. A deny message from a validator is usually about the admitted object. A quota message is also about the admitted object. That distinction explains why a user can say "my YAML did not request CPU" while ResourceQuota still rejects the request after LimitRanger added a default request. ([Kubernetes LimitRanger Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger), [Kubernetes ResourceQuota Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#resourcequota))

## Mutating and Validating Webhooks

`MutatingAdmissionWebhook` and `ValidatingAdmissionWebhook` are built-in admission controllers that execute webhook configurations stored in the Kubernetes API. A mutating webhook receives an `AdmissionReview` and can return a JSON patch that changes the object, while a validating webhook receives the final object and returns an allow or deny decision. Both webhook types are configured through `MutatingWebhookConfiguration` or `ValidatingWebhookConfiguration`, and the API server calls the target service or URL using the client configuration, CA bundle, match rules, selectors, and policy fields declared in those resources. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingWebhookConfiguration
metadata:
  name: image-registry-policy.example.com
webhooks:
  - name: image-registry-policy.example.com
    admissionReviewVersions: ["v1"]
    sideEffects: None
    failurePolicy: Fail
    timeoutSeconds: 5
    matchPolicy: Equivalent
    rules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods", "pods/ephemeralcontainers"]
    clientConfig:
      service:
        namespace: policy-system
        name: image-policy-webhook
        path: /validate
      caBundle: REPLACE_WITH_BASE64_CA
```

The webhook fields are operational controls, not decoration. `failurePolicy: Fail` rejects matching requests when the webhook call fails or times out, which protects policy assurance but turns webhook health into an API availability dependency. `failurePolicy: Ignore` lets the request continue when the webhook cannot be reached, which preserves availability but creates a fail-open policy gap. `timeoutSeconds` bounds how long the API server waits for the webhook, and Kubernetes documents webhook timeouts and failure handling as first-class configuration because admission calls sit directly on the request path. The maximum is 30 seconds; the apiserver rejects webhook configs with `timeoutSeconds` above this. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

Pause and predict: a validating webhook that enforces image registry policy has `failurePolicy: Fail`, but its backing Service is unreachable during an outage. What happens to matching `CREATE` requests — are they admitted or rejected? Now change only `failurePolicy` to `Ignore` and predict again. Under `Fail`, matching writes are rejected when the webhook call errors or times out; under `Ignore`, those writes can proceed without enforcement until the webhook recovers.

The webhook request and response both use `AdmissionReview`, so a correct webhook must understand the API version it receives and return the same version in its response. That detail matters during upgrades. A webhook that only handles old review versions can fail after configuration changes. A webhook that returns unclear messages turns every denial into a support ticket. Good webhooks return precise status messages, short timeouts, no external side effects when avoidable, and metrics that identify denial, timeout, and internal error paths. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/))

`sideEffects` tells the API server whether calling the webhook can create external effects, and it is especially important for dry-run requests because dry-run is supposed to avoid persistent changes. A webhook that calls an external ticket system, modifies a database, or writes to an inventory service during admission has created a rollback and dry-run problem, while a pure validator that only inspects the request can declare `None`. If your webhook has side effects on regular calls but honors dry-run requests, declare `sideEffects: NoneOnDryRun` instead. For v1 webhooks, only `None` and `NoneOnDryRun` are valid. Problems with these fields often show up indirectly, as dry-run failures, unexpected duplicate external actions, or a webhook that blocks harmless operations because its match rules are too broad. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/))

Match narrowly before you write complex logic. Use `rules` for resource groups, versions, operations, and resources; use namespace and object selectors when policy ownership allows labels to define scope; use `matchPolicy: Equivalent` when converted versions should be treated as the same target. A `pods` rule does not match Pod subresources, and ephemeral containers can only be added through the `pods/ephemeralcontainers` subresource, so a webhook that checks container images or privileges lists that subresource too, as the example above does. A validating webhook that matches every namespace, every operation, and every resource can become the largest availability risk in the control plane, while a webhook that matches only Pods in production namespaces with a documented timeout and `sideEffects: None` is easier to reason about and easier to recover. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/), [Pod API](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/))

Mutation should be conservative because it changes the object users believe they submitted. Adding a missing label, setting an image pull policy, or defaulting a security context can be defensible when the team documents the behavior and tests the result. Rewriting images, injecting sidecars, or changing resource requests can affect scheduling, quota, rollouts, and incident response. If mutation is necessary, make the patch idempotent, keep the match scope narrow, and pair it with a validating rule that explains the final required state. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Gatekeeper Mutation](https://open-policy-agent.github.io/gatekeeper/website/docs/mutation/), [Kyverno MutatingPolicy](https://kyverno.io/docs/policy-types/mutating-policy/))

For the exam, treat webhook YAML as a troubleshooting artifact. Read the name first. Read the operations next. Read the resource rules after that. Then check selectors, timeout, failure policy, and side effects. If the webhook matches the wrong resource, policy logic is irrelevant. If the webhook points at a dead service, manifest fixes will not help. If dry-run requests fail because side effects are declared incorrectly, the object may never reach validation. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

## Built-In Admission Controllers

Built-in admission controllers are compiled into `kube-apiserver` and cover core Kubernetes invariants that most clusters should not reimplement with custom webhooks. The documentation states that the recommended controllers are enabled by default, and the default set now includes `MutatingAdmissionPolicy` and `ValidatingAdmissionPolicy` beside `PodSecurity`, `LimitRanger`, `ResourceQuota`, `ServiceAccount`, and the two webhook controllers. Treat any printed list as a snapshot: the list for the binary you are running comes from `kube-apiserver -h | grep enable-admission-plugins`. Operators enable additional plugins with `--enable-admission-plugins`, disable selected defaults with `--disable-admission-plugins` (plugin order does not matter in either flag), and pass plugin configuration files with `--admission-control-config-file`. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [kube-apiserver reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/))

On a kubeadm-style control plane the API server runs as a static Pod, so the effective flags live in its manifest. Read them before you change anything:

```bash
# On the control plane node
grep -E 'enable-admission-plugins|disable-admission-plugins|admission-control-config-file' \
  /etc/kubernetes/manifests/kube-apiserver.yaml
```

Append a plugin to the existing `--enable-admission-plugins` value rather than replacing it, so entries such as `NodeRestriction` stay enabled. When you edit the manifest, keep any backup copy outside `/etc/kubernetes/manifests`: the kubelet processes every file in the static Pod directory that does not start with a dot, with no filtering by extension, so `kube-apiserver.yaml.backup` in that directory becomes a second static Pod. ([Kubernetes Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/))

Do not assume a managed cluster exposes the same admission knobs as a self-managed kubeadm cluster. On a managed service the provider runs the API server and sets its flags; Amazon EKS, for example, documents the admission plugins that each of its platform versions enables. A kubeadm-style cluster, such as the kind cluster in this module's lab (kind bootstraps each node with kubeadm), exposes the API server flags and static manifest on the control plane node. In production, the correct first step is to identify which admission controls the platform owner allows you to configure and which ones are fixed by the service. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [Amazon EKS platform versions](https://docs.aws.amazon.com/eks/latest/userguide/platform-versions.html), [kind README, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/README.md), [kubeadm implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/))

`PodSecurity` implements the built-in Pod Security Admission controller and evaluates Pods against namespace labels that select the privileged, baseline, or restricted Pod Security Standards. It is a validating admission controller, so it rejects new or updated Pods that violate the configured enforce level, while warn and audit labels can surface policy feedback without denial. In CKS practice, PodSecurity is the fastest built-in answer when the task is "prevent privileged Pods in this namespace" and the policy maps cleanly to the Pod Security Standards. ([Kubernetes PodSecurity Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podsecurity), [Kubernetes Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/))

Pod Security labels also have version semantics, which prevents silent behavior drift when Kubernetes changes a standard in a later release. Each mode has a level label, such as `pod-security.kubernetes.io/enforce: restricted`, and an optional version label, such as `pod-security.kubernetes.io/enforce-version: latest`. Pinning an enforce version gives operators a predictable baseline, while using the latest version can make upgrades surface new warnings or denials. Production practice should record both the selected level and the selected version. That record helps teams explain why a Pod passed yesterday and failed after a namespace label or cluster version changed. ([Kubernetes PodSecurity Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podsecurity), [Pod Security Admission labels](https://kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces), [Kubernetes Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/))

`ResourceQuota` validates whether a namespace request would exceed a `ResourceQuota` object, and Kubernetes documentation states that clusters using `ResourceQuota` objects must use this admission controller to enforce quota constraints. `LimitRanger` can mutate a request by applying default resource requests or limits from a `LimitRange`, and it can also validate that requested values stay inside minimum, maximum, and ratio constraints. Together they explain a common admission puzzle: a user submits a Pod with no resource requests, LimitRanger defaults the requests, and ResourceQuota then rejects the object because the namespace budget is exhausted. ([Kubernetes ResourceQuota Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#resourcequota), [Kubernetes LimitRanger Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger))

`ServiceAccount` is both mutating and validating, and Kubernetes strongly recommends enabling it for clusters that use ServiceAccount objects. It automates ServiceAccount behavior for Pods, which includes defaulting the ServiceAccount reference when needed and ensuring referenced ServiceAccounts are valid for the namespace. A CKS denial that mentions a missing ServiceAccount is therefore an admission rejection, not a scheduler failure, and the right fix is to create or select the expected ServiceAccount rather than editing node placement. ([Kubernetes ServiceAccount Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#serviceaccount))

Other built-ins fill specific API safety roles. `NamespaceLifecycle` prevents operations in terminating namespaces and protects reserved namespaces from deletion; `DefaultStorageClass` and `DefaultIngressClass` provide defaulting for storage and ingress objects; `RuntimeClass` validates and mutates Pods that select a RuntimeClass with configured overhead; `NodeRestriction` limits kubelet changes to Node and Pod objects in ways that support node isolation; `AlwaysPullImages`, which is not in the default set, forces every new Pod's image pull policy to `Always` so that an image already cached on a node cannot be started by a user who lacks the credentials to pull it. You do not need to memorize every controller; the useful skill is separating built-in API invariants from custom organization policy that belongs in CEL, Gatekeeper, Kyverno, or a webhook. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/))

The safest custom policy is the one you never had to write because a maintained built-in already fits the invariant. Do not write a webhook to replace ServiceAccount admission. Do not write a broad custom privileged-Pod rule before checking whether Pod Security Admission can cover the namespace. Do not write a custom namespace budget controller when ResourceQuota can express the limit. Custom admission should handle organization policy, not duplicate core API mechanics that Kubernetes already documents, tests, and ships with the API server. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/))

## ImagePolicyWebhook and AdmissionConfiguration

`ImagePolicyWebhook` is a built-in validating admission plugin that hands the image decision to an external backend. It is disabled by default. It is one way to enforce the CKS competency "Secure your supply chain (permitted registries, sign and validate artifacts, etc.)". The curriculum names the competency, not a plugin or a task format, so use the mechanism a task names: this plugin, a ValidatingAdmissionPolicy, Gatekeeper, or Kyverno. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [CKS Curriculum v1.37](https://github.com/cncf/curriculum/blob/main/CKS_Curriculum%20v1.37.pdf)) <!-- exam-version-literal: example 1.37 -->

The plugin acts on Pod `CREATE` and `UPDATE` requests, including updates through the `pods/ephemeralcontainers` subresource. It skips other Pod subresources, such as `pods/status`, and all other resources. A Deployment is not reviewed; the Pods its controllers create are. For a Pod create or update, the review lists the images of `containers` and `initContainers`. For an `ephemeralcontainers` update, it lists the images of `ephemeralContainers`. Images mounted through image volumes are not in scope. The review is an `ImageReview` object (`imagepolicy.k8s.io/v1alpha1`) that also carries the namespace and any Pod annotations matching `*.image-policy.k8s.io/*`, for example a break-glass ticket; Kubernetes does not validate those annotations. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [ImagePolicy API v1alpha1](https://kubernetes.io/docs/reference/config-api/imagepolicy.v1alpha1/), [imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go)) <!-- exam-version-literal: example 1.37 -->

Before it calls the backend, the plugin looks the review up in an in-memory decision cache that each API server keeps for itself. A hit reuses the cached decision without calling the backend. A miss calls the backend, and the result takes one of two paths. If the call succeeds, the backend's answer decides: `allowed: true` admits the Pod and any other answer rejects it. The answer is then cached, an allow for at most `allowTTL` seconds and a deny for at most `denyTTL` seconds. If the call fails, `defaultAllow` decides, as described below, and nothing is cached. The cache holds 1,024 entries, and adding an entry to a full cache removes the least recently used one, so a decision can leave the cache before its TTL ends. The cache starts empty each time the API server starts. ([imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go), [LRU expire cache source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/cache/lruexpirecache.go)) <!-- exam-version-literal: example 1.37 -->

Unlike webhook configurations stored in the API, this plugin is wired entirely on the control plane node. Four pieces must agree:

1. **An `AdmissionConfiguration` file** (`apiserver.config.k8s.io/v1`) passed with `--admission-control-config-file`. Its `plugins` list has an entry named `ImagePolicyWebhook` that either embeds the settings under `configuration:` or points at a separate file with `path:`.
2. **The `imagePolicy` settings**: `kubeConfigFile`, `allowTTL` and `denyTTL` (the most seconds an approval or denial stays cached), `retryBackoff` (the initial retry delay in milliseconds; the plugin retries transient backend errors with exponential backoff), and `defaultAllow`, which decides what happens when a backend call fails.
3. **A kubeconfig-format file for the backend.** Its `cluster` entry holds the backend URL, which must use `https`, and the CA that verifies it; its `user` entry holds the client certificate and key the API server presents.
4. **The kube-apiserver static Pod**: `ImagePolicyWebhook` added to `--enable-admission-plugins`, the `--admission-control-config-file` flag, and a `hostPath` volume plus `volumeMount` so the API server container can read the files. Without the mount, the API server container cannot read the files and does not start.

```yaml
# /etc/kubernetes/admission/admission-config.yaml
apiVersion: apiserver.config.k8s.io/v1
kind: AdmissionConfiguration
plugins:
  - name: ImagePolicyWebhook
    configuration:
      imagePolicy:
        kubeConfigFile: /etc/kubernetes/admission/imagepolicy-kubeconfig.yaml
        allowTTL: 50
        denyTTL: 50
        retryBackoff: 500
        defaultAllow: false
```

```yaml
# /etc/kubernetes/admission/imagepolicy-kubeconfig.yaml
apiVersion: v1
kind: Config
clusters:
  - name: image-policy-backend
    cluster:
      certificate-authority: /etc/kubernetes/admission/backend-ca.crt
      server: https://image-policy.example.com/policy
users:
  - name: kube-apiserver
    user:
      client-certificate: /etc/kubernetes/admission/apiserver-client.crt
      client-key: /etc/kubernetes/admission/apiserver-client.key
contexts:
  - name: image-policy
    context:
      cluster: image-policy-backend
      user: kube-apiserver
current-context: image-policy
```

`defaultAllow` is the plugin's failure policy for backend calls. It applies when an in-scope request misses the cache and the call fails: a connection error, a timeout, a non-2xx status, or a response the plugin cannot read. Failed calls are not cached. A decision still in the cache keeps applying whether or not the backend is up, until its TTL ends or the cache evicts it. With `defaultAllow: false`, the failed call makes the plugin reject the request with a `Forbidden` error, which is fail-closed. With `defaultAllow: true`, the Pod is admitted anyway and the plugin adds the annotation `alpha.image-policy.k8s.io/failed-open: "true"` to it, which is fail-open and leaves a trace you can search for. A task that says "deny Pods when the image policy service is unavailable" is asking for `defaultAllow: false`. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go)) <!-- exam-version-literal: example 1.37 -->

The reference page also mentions enabling `imagepolicy.k8s.io/v1alpha1` with `--runtime-config`. The plugin's client registers the `ImageReview` types itself and sends them through the kubeconfig, so the worked solution in this module does not add that flag; add it only when a task asks for it. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go)) <!-- exam-version-literal: example 1.37 -->

`ImagePolicyWebhook` asks an external service a yes-or-no question about image strings: the review carries image references, forwarded annotations, and the namespace, not image content. It does not verify signatures by itself; signature and attestation checks belong to the backend you point it at, or to a policy engine such as Kyverno's `ImageValidatingPolicy`. A registry allow-list can also be written natively as a ValidatingAdmissionPolicy, which avoids running a backend. To cover every container image, its CEL must check `spec.containers`, `spec.initContainers`, and `spec.ephemeralContainers` (the non-root example in the next section shows the pattern), and its `resourceRules` must list `pods/ephemeralcontainers` beside `pods`, because ephemeral containers are added only through that subresource and a `pods` rule does not match subresources. An image volume names its image in a separate field, `spec.volumes[].image.reference`; check that field too if the policy must cover image volumes. Use `ImagePolicyWebhook` when the task names it or when the decision lives in an external service. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [ImagePolicy API v1alpha1](https://kubernetes.io/docs/reference/config-api/imagepolicy.v1alpha1/), [ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/), [Pod API](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/), [Kyverno ImageValidatingPolicy](https://kyverno.io/docs/policy-types/image-validating-policy/))

## ValidatingAdmissionPolicy

ValidatingAdmissionPolicy, often shortened to VAP, is Kubernetes-native validating admission based on Common Expression Language. The Kubernetes documentation marks it "Stable since Kubernetes v1.30", the `ValidatingAdmissionPolicy` plugin is in the default-enabled set, and KEP-3488 is the enhancement record for CEL-based admission control. The operator value is straightforward: when a rule can be expressed as a readable CEL expression over the incoming request, VAP avoids operating a separate webhook service and evaluates inside the API server admission path. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/), [KEP-3488 CEL Admission Control](https://raw.githubusercontent.com/kubernetes/enhancements/master/keps/sig-api-machinery/3488-cel-admission-control/README.md)) <!-- exam-version-literal: historical 1.30 -->

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: require-nonroot-pods.example.com
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods", "pods/ephemeralcontainers"]
  validations:
    - expression: "object.spec.containers.all(c, has(c.securityContext) && has(c.securityContext.runAsNonRoot) && c.securityContext.runAsNonRoot) && object.spec.?initContainers.orValue([]).all(c, has(c.securityContext) && has(c.securityContext.runAsNonRoot) && c.securityContext.runAsNonRoot) && object.spec.?ephemeralContainers.orValue([]).all(c, has(c.securityContext) && has(c.securityContext.runAsNonRoot) && c.securityContext.runAsNonRoot)"
      message: "all containers, initContainers, and ephemeralContainers must set securityContext.runAsNonRoot to true"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: require-nonroot-pods-production
spec:
  policyName: require-nonroot-pods.example.com
  validationActions: ["Deny"]
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: production
```

The policy defines match constraints and CEL validations, while the binding attaches that policy to resources and chooses actions such as `Deny`, `Warn`, or `Audit`. The `pods/ephemeralcontainers` entry makes the policy also run when an ephemeral container is added to a running Pod; with only `pods`, the policy would miss the request that adds them. CEL expressions can access variables such as `object`, `oldObject`, `request`, `params`, and `namespaceObject`, which lets a policy compare update state, inspect request metadata, read parameter resources, or use namespace labels in an admission decision. This design is best when the rule is local to the request and the expression is short enough that a reviewer can understand the deny path without a separate policy language tutorial. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

Readable CEL matters more than clever CEL. Prefer several validations with focused messages over one dense expression that encodes an entire standard. Check create and update behavior separately. Remember that `oldObject` is useful on update but not on create. Decide how missing labels, missing maps, and absent security contexts should behave before the policy reaches production. A short expression with a clear message is faster to operate during an outage than a compact expression that only its author understands. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

Parameter resources make VAP reusable. A policy can declare `paramKind`, and a binding can connect the policy to a parameter object such as a custom resource or ConfigMap, so different namespaces can use the same expression with different thresholds. That flexibility adds an operational requirement: the platform team must decide what happens when parameters are missing, malformed, or deleted, because a missing parameter should not quietly turn a production deny rule into a policy gap. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

Bindings are where a harmless VAP becomes an enforcing policy. A policy without an enforcing binding is only a definition. A binding with `Warn` can teach users before denial. A binding with `Audit` can record violations without blocking the request. A binding with `Deny` changes the API write path. During rollout, use labels and selectors to bind the policy to one namespace or team first, then expand after the denial messages and exception path are proven. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

A useful VAP test loop is short. Apply the policy. Apply the binding with `Warn` or `Audit`. Submit one allowed object. Submit one denied object. Read the warning or audit result. Switch to `Deny` only after the message names the exact missing field. This is also a good way to teach CEL to reviewers, because each expression has a concrete allowed case and a concrete denied case beside it. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

VAP is not a replacement for every policy engine. It validates; it does not mutate objects (that is MutatingAdmissionPolicy's job, below), generate resources, provide Gatekeeper's Rego library ecosystem, or provide Kyverno's full policy reporting and image verification workflow. Choose VAP for native, stable, request-local validations; choose Gatekeeper when Rego portability, constraint libraries, audit, or OPA integration matter; choose Kyverno when YAML or CEL policy authoring, mutation, generation, image verification, exceptions, and reports fit the team better. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/), [Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

## MutatingAdmissionPolicy

MutatingAdmissionPolicy, often shortened to MAP, is the in-process, declarative alternative to mutating admission webhooks. The Kubernetes documentation marks it "Stable since Kubernetes v1.36; enabled by default", the 1.36 release notes record its promotion to GA (`admissionregistration.k8s.io/v1`), and the `MutatingAdmissionPolicy` plugin is in the default-enabled set. A MAP declares its mutations in CEL, either as an apply configuration merged with the server-side apply strategy or as a JSON Patch. Like VAP, it needs a `MutatingAdmissionPolicy` and a `MutatingAdmissionPolicyBinding` before it has any effect. ([MutatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)) <!-- exam-version-literal: historical 1.36 -->

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: MutatingAdmissionPolicy
metadata:
  name: default-team-label.example.com
spec:
  failurePolicy: Fail
  reinvocationPolicy: IfNeeded
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE"]
        resources: ["pods"]
  matchConditions:
    - name: team-label-missing
      expression: "!('team' in object.metadata.?labels.orValue({}))"
  mutations:
    - patchType: ApplyConfiguration
      applyConfiguration:
        expression: >
          Object{
            metadata: Object.metadata{
              labels: {"team": "unassigned"}
            }
          }
---
apiVersion: admissionregistration.k8s.io/v1
kind: MutatingAdmissionPolicyBinding
metadata:
  name: default-team-label-production
spec:
  policyName: default-team-label.example.com
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: production
```

Read the fields the way you read a webhook. `matchConstraints.resourceRules` is required and may match `CREATE`, `UPDATE`, and `CONNECT`, but never `DELETE`. `matchConditions` filter further: if any condition is false the policy is skipped, which is how the example avoids overwriting a `team` label the user already set. `reinvocationPolicy` is required and is either `Never` or `IfNeeded`. `failurePolicy` defaults to `Fail` and decides what happens on CEL parse, type-check, or runtime errors and on misconfigured policies or bindings, such as a `paramRef` that names a missing object. The binding has `policyName`, an optional `paramRef`, and `matchResources`; it has no `validationActions`, because a MAP changes objects rather than allowing or denying them. ([MutatingAdmissionPolicy API](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/mutating-admission-policy-v1/), [MutatingAdmissionPolicyBinding API](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/mutating-admission-policy-binding-v1/))

Mutation still runs before validation, so MAP inherits every warning from the webhook section: keep mutations idempotent, keep the match narrow, and pair a mutation with a validating rule that states the required final state. API-based policies cannot match the admission configuration kinds themselves (`ValidatingAdmissionPolicy`, `MutatingAdmissionPolicy` and their bindings), which prevents a bad policy from locking you out of fixing it. Use MAP when a simple default such as a label, annotation, or pull policy is enough; keep Gatekeeper or Kyverno mutation for programs that need their reporting and exception workflows. ([MutatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/), [KEP-3962 Mutating Admission Policies](https://github.com/kubernetes/enhancements/tree/master/keps/sig-api-machinery/3962-mutating-admission-policies))

## Manifest-Based Admission Configuration

API-based admission objects have three gaps: they enforce nothing until the API server has loaded them, privileged users can delete or edit them because admission configuration resources are not themselves subject to webhook admission, and they depend on etcd. Manifest-based admission control loads webhooks and CEL policies from files on disk instead. The documentation marks it "Beta since Kubernetes v1.37; enabled by default" behind the `ManifestBasedAdmissionControlConfig` feature gate, which was alpha in 1.36. It is not named in the CKS curriculum, but it directly answers "who protects the policy that protects the cluster", so recognize it. ([Manifest-Based Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/manifest-admission-control/), [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)) <!-- exam-version-literal: historical 1.36 1.37 -->

It uses the same `--admission-control-config-file` as `ImagePolicyWebhook`. Each of the four extension-point plugins gets its own `staticManifestsDir`, an absolute path whose direct `.yaml`, `.yml`, and `.json` files are loaded:

```yaml
apiVersion: apiserver.config.k8s.io/v1
kind: AdmissionConfiguration
plugins:
  - name: ValidatingAdmissionPolicy
    configuration:
      apiVersion: apiserver.config.k8s.io/v1
      kind: ValidatingAdmissionPolicyConfiguration
      staticManifestsDir: "/etc/kubernetes/admission/validating-policies/"
```

The rules are strict. Every object name must end in `.static.k8s.io`, and once the feature gate is on, API clients can no longer create admission objects with that suffix. Policies cannot use `paramKind`, bindings cannot use `paramRef`, and webhooks must use `clientConfig.url`, not a Service reference. Manifest-based configurations are evaluated before API-based ones, and for the admission configuration kinds themselves only manifest-based hooks run, which is what lets a static policy protect API-based policies and webhook configurations from deletion. An invalid manifest at startup keeps the API server from starting; a bad file at runtime is logged and the previous valid configuration stays in force. Each API server loads its own files, so every control plane node needs the same directory. ([Manifest-Based Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/manifest-admission-control/))

Write the outer `AdmissionConfiguration` as `apiserver.config.k8s.io/v1`. The four manifest-based plugins each take a typed `apiserver.config.k8s.io/v1` configuration: `WebhookAdmissionConfiguration` for the two webhook plugins, and `ValidatingAdmissionPolicyConfiguration` or `MutatingAdmissionPolicyConfiguration` for the two policy plugins. `ImagePolicyWebhook` is different: its `configuration` holds the unversioned `imagePolicy` block shown earlier, with no `apiVersion` or `kind`. The older `v1alpha1` `WebhookAdmissionConfiguration` was removed in 1.36. ([Manifest-Based Admission Control, configuration types](https://kubernetes.io/docs/reference/access-authn-authz/manifest-admission-control/#configuration-types), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go)) <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->

## OPA Gatekeeper

OPA Gatekeeper is a Kubernetes admission policy engine that runs as validating and mutating webhooks and executes policies with Open Policy Agent. Gatekeeper's documentation describes it as enforcing CRD-based policies through OPA, with native Kubernetes CRDs for constraints, constraint templates, mutation support, audit, and external data. The key packaging pattern is that a `ConstraintTemplate` defines reusable Rego and a parameter schema, while a `Constraint` instantiates that template with match rules and parameter values. ([Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/), [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/))

```yaml
apiVersion: templates.gatekeeper.sh/v1
kind: ConstraintTemplate
metadata:
  name: k8sallowedrepos
spec:
  crd:
    spec:
      names:
        kind: K8sAllowedRepos
      validation:
        openAPIV3Schema:
          type: object
          properties:
            repos:
              type: array
              items:
                type: string
  targets:
    - target: admission.k8s.gatekeeper.sh
      rego: |
        package k8sallowedrepos

        violation[{"msg": msg}] {
          container := input.review.object.spec.containers[_]
          not startswith_allowed(container.image)
          msg := sprintf("container %s uses disallowed image %s", [container.name, container.image])
        }

        violation[{"msg": msg}] {
          container := input.review.object.spec.initContainers[_]
          not startswith_allowed(container.image)
          msg := sprintf("initContainer %s uses disallowed image %s", [container.name, container.image])
        }

        violation[{"msg": msg}] {
          container := input.review.object.spec.ephemeralContainers[_]
          not startswith_allowed(container.image)
          msg := sprintf("ephemeralContainer %s uses disallowed image %s", [container.name, container.image])
        }

        startswith_allowed(image) {
          repo := input.parameters.repos[_]
          startswith(image, repo)
        }
---
apiVersion: constraints.gatekeeper.sh/v1beta1
kind: K8sAllowedRepos
metadata:
  name: only-approved-registries
spec:
  enforcementAction: dryrun
  match:
    kinds:
      - apiGroups: [""]
        kinds: ["Pod"]
    namespaces: ["admission-lab"]
  parameters:
    repos:
      - registry.example.com/
```

Gatekeeper match rules are often where production mistakes hide. The `match` field can select kinds, API groups, namespaces, excluded namespaces, namespace selectors, label selectors, scope, and names, and the documentation states that a resource must satisfy each top-level matcher to be in scope. A policy that matches core Pods with `apiGroups: [""]` will not automatically inspect Deployments in `apps/v1` unless the policy or engine expands workload resources, so exam debugging should start with kind, API group, namespace, and `enforcementAction` before rewriting Rego. The template above reads all three container lists, but the request that adds an ephemeral container reaches Gatekeeper only if its webhook matches the `pods/ephemeralcontainers` subresource. The Helm chart's default `validatingWebhookSubResources` list includes it; check the installed `gatekeeper-validating-webhook-configuration` before you rely on that path. ([Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/), [Gatekeeper Helm chart](https://github.com/open-policy-agent/gatekeeper/blob/master/charts/gatekeeper/README.md), [Gatekeeper Customizing Admission](https://open-policy-agent.github.io/gatekeeper/website/docs/customize-admission/))

ConstraintTemplate review has two parts. First, review the Rego against the exact AdmissionReview input shape. Second, review the parameter schema that lets cluster operators instantiate the template safely. Gatekeeper `v1` ConstraintTemplates require structural schemas, including type declarations, so malformed constraints can be rejected by the API server. That is a security feature. A wrong parameter type can otherwise turn a policy into a no-op or make every request fail in a confusing way. ([Gatekeeper Constraint Templates](https://open-policy-agent.github.io/gatekeeper/website/docs/constrainttemplates/), [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/))

Gatekeeper's default constraint behavior is denial, while `dryrun` and `warn` allow safer rollout. The audit controller periodically evaluates existing resources and records current violations in constraint status, including a `totalViolations` count, which means a platform team can install a new policy, observe the backlog, fix workloads, and then move a selected namespace from audit to denial. This matters because admission only evaluates new requests, while audit tells you what already exists before the policy became enforcing. ([Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/), [Gatekeeper Audit](https://open-policy-agent.github.io/gatekeeper/website/docs/audit/))

A good Gatekeeper rollout has a test artifact before it has a production denial. Use allowed and disallowed examples with `gator` or another local test path. Apply the template first. Apply constraints in `dryrun`. Read audit status. Fix existing resources or record narrow exceptions. Then move one namespace or one controller family to deny. This process is slower than a single cluster-wide apply, but it avoids learning from a broken production admission path. ([Gatekeeper Audit](https://open-policy-agent.github.io/gatekeeper/website/docs/audit/), [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/))

Rego failures often come from missing fields. Kubernetes objects omit many optional fields. A container without `securityContext` does not have `securityContext.runAsNonRoot` set to false. It has no field there at all. Good Gatekeeper rules check both explicit bad values and missing required values. Good messages include the container name, the rejected field, and the expected value. That message quality matters because users see the denial before they see the template. ([Gatekeeper Constraint Templates](https://open-policy-agent.github.io/gatekeeper/website/docs/constrainttemplates/), [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/))

Gatekeeper can also mutate objects through mutation CRDs such as `AssignMetadata`, `Assign`, `ModifySet`, and `AssignImage`. Mutation is useful for carefully scoped defaults, annotations, or image string changes, but it should not hide major security decisions from Git review. A policy program that mutates missing fields and then validates the result should keep the mutation and validation rules consistent, otherwise users see confusing rejections where one webhook adds a value and another rejects a related field. ([Gatekeeper Mutation](https://open-policy-agent.github.io/gatekeeper/website/docs/mutation/))

## Kyverno

Kyverno is the other policy engine you should recognize for CKS supply-chain work because it runs as a dynamic admission controller and applies matching policies to validating and mutating webhook callbacks from the API server. Kyverno documentation emphasizes Kubernetes-native policy types, YAML and CEL based authoring, admission enforcement, runtime scans, Policy Reports, CLI testing, and policy capabilities beyond validation such as mutation, generation, cleanup, image verification, and exceptions. ([Kyverno Documentation](https://kyverno.io/docs/), [How Kyverno Works](https://kyverno.io/docs/introduction/how-kyverno-works/))

Kyverno's architecture matters during troubleshooting because several controllers may be involved. The webhook handles AdmissionReview requests. Background and report controllers handle existing-resource scans and reports. Certificate management keeps the webhook TLS path valid. High availability depends on the installed controller replicas and the specific controller role. If a denial happens during admission, inspect the policy and webhook path. If an existing object appears in a report, inspect background scanning and report generation. Those are related signals, not the same execution path. ([How Kyverno Works](https://kyverno.io/docs/introduction/how-kyverno-works/), [Kyverno Documentation](https://kyverno.io/docs/))

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: require-team-label
spec:
  validationActions: ["Deny"]
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  validations:
    - message: "pods must set metadata.labels.team"
      expression: "'team' in object.metadata.?labels.orValue({})"
```

Kyverno and Gatekeeper differ most in authoring model and ecosystem fit. Gatekeeper is a strong choice when a team already uses OPA and Rego, wants portable policy logic, and values constraint templates plus the Gatekeeper policy library. Kyverno is often a stronger fit when the platform team wants policy definitions to look like Kubernetes resources, wants CEL-based validation with Kyverno extensions, or wants mutation, reporting, image verification, and exception workflows in one Kubernetes-native policy system. The correct exam answer follows the prompt: use Gatekeeper when asked for OPA, use Kyverno when asked for Kyverno, and mention VAP when the cluster can solve the validation natively. ([Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

Kyverno's `ClusterPolicy` validate rules remain common in existing clusters and training material, but they stop at a release boundary. Kyverno v1.20 no longer executes `ClusterPolicy`, `Policy`, or the other legacy `kyverno.io` policy types. Their APIs remain available to read, export, and delete existing resources, but those resources are not enforced, and Kyverno marks legacy `ClusterPolicy` and `Policy` resources `NotReady`. On releases before v1.20, older examples usually set the spec-level `validationFailureAction: Enforce|Audit`, while Kyverno 1.13+ also supports the newer per-rule `failureAction` field where `Enforce` blocks noncompliant creates or updates and `Audit` records violations in PolicyReport or ClusterPolicyReport resources. Kyverno's CEL-based `ValidatingPolicy` API was introduced in v1.14 and is marked stable in v1.18; it extends Kubernetes ValidatingAdmissionPolicy with Kyverno-specific fields for background processing, pipelines, reports, exceptions, and testing. The `ValidatingPolicy` examples in this module use `policies.kyverno.io/v1`. Kyverno v1.14 served this API only as `v1alpha1`, and its CRD serves `v1` from v1.17. Before you rely on an example, check that the cluster serves the policy resource at that version and that Kyverno reports the policy ready; task 8 shows both checks. ([Upgrading to Kyverno v1.20](https://kyverno.io/docs/installation/upgrading/#upgrading-to-kyverno-v120), [Kyverno Validate Rules](https://release-1-19-0.kyverno.io/docs/policy-types/cluster-policy/validate/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/), [Kyverno 1.18 policy types](https://release-1-18-0.kyverno.io/docs/policy-types/overview/)) <!-- exam-version-literal: example 1.13 1.14 1.17 1.18 1.20 -->

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: audit-team-label
spec:
  validationActions: ["Audit"]
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  validations:
    - message: "pods should set metadata.labels.team"
      expression: "'team' in object.metadata.?labels.orValue({})"
```

On Kyverno releases before v1.20, which still execute `ClusterPolicy`, the same audit-only behavior is commonly expressed with `ClusterPolicy` and `validationFailureAction: Audit`. On v1.20 and later, this example is stored but never enforced: <!-- exam-version-literal: example 1.20 -->

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: audit-team-label
spec:
  validationFailureAction: Audit
  rules:
    - name: require-team-label
      match:
        any:
          - resources:
              kinds:
                - Pod
      validate:
        message: "pods should set metadata.labels.team"
        pattern:
          metadata:
            labels:
              team: "?*"
```

Kyverno is especially attractive when a team wants one policy system to both enforce and explain. A deny can return a user-facing message. An audit can create report data. A mutation can repair a missing default. An image policy can verify signed artifacts in the same ecosystem. That breadth is useful, but it also means policy authors must separate advisory checks from blocking checks. A noisy audit rule should not become an enforcing rule until the report data proves the organization can comply. ([Kyverno Documentation](https://kyverno.io/docs/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

Kyverno reports are useful because admission decisions are not the only compliance signal. Existing resources may predate a policy. Controllers may create Pods from templates later. A namespace owner may fix a manifest after seeing an audit result. Reports give the platform team a backlog, not only a rejection stream. That makes Kyverno adoption easier in large clusters, but the same caution applies: report noise must be triaged before a rule becomes an enforce action. ([How Kyverno Works](https://kyverno.io/docs/introduction/how-kyverno-works/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

## Failure Modes and Operations

Admission controllers fail in three broad ways: they deny the request correctly, they deny the request because the policy is wrong, or they fail to answer and force the API server to follow failure behavior. The first case is normal security feedback. The second case requires policy debugging, scope narrowing, dry-run rollout, or an exception. The third case is an availability design problem, because `failurePolicy: Fail` rejects matching requests when the webhook call has an error or timeout, while `failurePolicy: Ignore` allows those requests and weakens enforcement during the outage. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Gatekeeper Failing Closed](https://open-policy-agent.github.io/gatekeeper/website/docs/failing-closed/))

Start every incident by classifying the failure before changing configuration. A correct denial needs a workload fix or an approved exception. A wrong denial needs policy rollback or scope reduction. A timeout needs webhook health data. A TLS error needs certificate and CA bundle checks. A match-scope mistake needs selector and rule inspection. Those categories lead to different fixes, and mixing them wastes time. A platform runbook should map common error strings to the policy object, webhook service, owning team, and recovery path. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/))

Timeouts deserve aggressive restraint. Kubernetes allows webhooks to set `timeoutSeconds`, and Kyverno exposes webhook timeout settings in its policy-specific webhook configuration, but longer timeouts mean ordinary API writes wait longer behind a slow policy path. A webhook that calls external services, performs network-heavy checks, or matches many resources can turn a small service slowdown into widespread `kubectl apply` latency. Prefer fast local evaluation, cached policy data, specific match rules, short timeouts, and clear metrics for rejection count, latency, and webhook errors. The default webhook timeout is 10 seconds and the allowed range is 1 to 30 seconds. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/))

Some requests are too dangerous to put behind any webhook. A failing webhook that matches `subjectaccessreviews` can block the authorization checks the cluster itself depends on. Starting with 1.37, admission webhooks are no longer called for the non-persisted authentication and authorization resources (`TokenReviews`, `SelfSubjectReviews`, `LocalSubjectAccessReviews`, `SelfSubjectAccessReviews`, `SelfSubjectRulesReviews`, `SubjectAccessReviews`), matching what VAP and MAP have always done. This is a beta behavior behind the `ExcludeAdmissionWebhookVirtualResources` feature gate, enabled by default. Webhook interception of these resources is deprecated. As a temporary opt-out, setting that feature gate to `false` restores the old behavior; the gate is planned to be locked on when the feature graduates to stable. The API server warns when a webhook rule names one of them explicitly. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)) <!-- exam-version-literal: historical 1.37 -->

A high-assurance cluster may configure critical webhooks to fail closed, but it must also define recovery before the outage. Gatekeeper documents failing closed as a deliberate configuration choice and separately documents emergency recovery because deleting or bypassing a webhook configuration can restore API writes at the cost of temporarily removing enforcement. A good runbook names the exact webhook configuration, owner, symptoms, rollback command, audit requirement, and re-enable checklist, and it should be tested before a policy engine upgrade. ([Gatekeeper Failing Closed](https://open-policy-agent.github.io/gatekeeper/website/docs/failing-closed/), [Gatekeeper Emergency Recovery](https://open-policy-agent.github.io/gatekeeper/website/docs/emergency/))

Observability should explain who denied the request and why. Kubernetes exposes admission webhook metrics with labels for webhook name, operation, type, error type, and rejection code, and audit annotations can record which mutating webhook changed an object. Gatekeeper audit status, Kyverno Policy Reports, VAP warnings, API server audit logs, and normal `kubectl describe` events all tell different parts of the story. In an exam, start with the exact error message, then inspect the policy object, binding or constraint, namespace labels, webhook configuration, and API server logs only when the local evidence is insufficient. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Gatekeeper Audit](https://open-policy-agent.github.io/gatekeeper/website/docs/audit/), [How Kyverno Works](https://kyverno.io/docs/introduction/how-kyverno-works/))

Policy engine upgrades are admission changes, not ordinary add-on upgrades. A new Gatekeeper, Kyverno, or Kubernetes minor version can change policy APIs, generated webhook configuration, CEL libraries, Rego behavior, or report formats. Test representative allowed and denied resources before upgrading. Keep rollback manifests close to the change. Watch webhook latency and rejection metrics during the rollout. If admission is part of your security boundary, the upgrade plan should include both correctness tests and availability tests. ([Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/), [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/), [ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/))

Recovery practice should be narrow and rehearsed. Do not wait for a production outage to learn which webhook blocks namespace edits. Test a bad policy in a lab. Watch the denial. Roll it back. Test a webhook service outage. Watch the failure policy. Restore the service. These drills teach the team which controls fail open, which controls fail closed, and which resources stay available for repair. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Gatekeeper Failing Closed](https://open-policy-agent.github.io/gatekeeper/website/docs/failing-closed/))

## Common CKS Exam Scenarios

If a Pod is rejected with a Pod Security error, inspect the namespace labels before changing the workload. For each mode (`enforce`, `audit`, or `warn`), the `pod-security.kubernetes.io/<mode>` label selects the Pod Security Standard level and the separate `pod-security.kubernetes.io/<mode>-version` label selects the version, so read both labels for the mode involved; for a rejection, that mode is `enforce`. The Pod spec reveals the violating field such as `privileged`, host namespaces, hostPath, added capabilities, or missing restricted-profile security context. The correct fix is often to remove the unsafe field from the manifest; weakening the namespace label is a policy exception that should be explicit and narrow. ([Kubernetes PodSecurity Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podsecurity), [Pod Security Admission labels](https://kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces), [Kubernetes Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/))

If a request is denied by a validating webhook, read the webhook name in the error, then inspect the `ValidatingWebhookConfiguration` for `failurePolicy`, `timeoutSeconds`, `sideEffects`, namespace selectors, object selectors, and rules. A common fix is not to edit the application manifest at all; it may be to narrow a webhook that accidentally matches system namespaces, restore a CA bundle, restart an unhealthy webhook service, or move a new policy from `Fail` to `Ignore` only while the team repairs availability. ([Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/), [Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/))

If a namespace quota error appears after a manifest seemed valid, inspect the `ResourceQuota`, `LimitRange`, and the final resource requests on the object. LimitRanger may have defaulted requests that were absent in the submitted YAML, and ResourceQuota may reject the final object because the namespace would exceed CPU, memory, storage, object-count, or other quota constraints. The useful exam habit is to compare the submitted manifest, the namespace defaults, and the quota status rather than assuming the scheduler or kubelet caused the failure. ([Kubernetes ResourceQuota Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#resourcequota), [Kubernetes LimitRanger Admission](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger))

If the task names `ImagePolicyWebhook`, or gives you a backend kubeconfig and asks that Pods using images from unapproved registries be rejected, the work happens on the control plane node: write or complete the `AdmissionConfiguration` and kubeconfig, set `defaultAllow` to the behavior the task asks for, add the plugin and `--admission-control-config-file` to the kube-apiserver manifest, mount the directory, and wait until a new API server container has replaced the old one and is ready before you test. If new Pods are suddenly forbidden after the change, check whether the backend is reachable before you touch the workloads. With `defaultAllow: false`, an unreachable backend denies every in-scope Pod create or update whose review misses the cache. A decision the backend returned earlier can still apply from that API server's cache, for at most its `allowTTL` or `denyTTL`. ([ImagePolicyWebhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook), [imagepolicy plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go)) <!-- exam-version-literal: example 1.37 -->

If the task asks for a native policy, write a ValidatingAdmissionPolicy and binding when the check is request-local and CEL is readable (stable since v1.30), or a MutatingAdmissionPolicy and binding when the task asks for a native default or mutation (stable since v1.36). If the task asks for OPA or Gatekeeper, write a ConstraintTemplate and Constraint. If the task asks for Kyverno, or for YAML-native generation, policy reports, or image verification in a cluster that runs Kyverno, use Kyverno. This choice is a scope decision, not a ranking: the best control is the one that the cluster can operate safely and the policy owner can review accurately. ([ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/), [MutatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/), [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/), [Kyverno Documentation](https://kyverno.io/docs/)) <!-- exam-version-literal: historical 1.30 1.36 -->

Use a short command sequence when time is limited. Read the exact error. Identify the admission component named in the error. Inspect namespace labels for Pod Security and VAP bindings. Inspect quota and limit ranges for budget errors. Inspect webhook configurations for failure policy, timeout, selectors, and service references. Inspect Gatekeeper constraints or Kyverno policies for audit versus deny behavior. Then make the smallest change that matches the failure category. That workflow prevents random edits to RBAC, scheduler settings, or image pull configuration when the API server has already told you admission is the blocker. ([Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/))

## Did You Know?

- **Admission can reject a request after RBAC allows it.** Authentication and authorization happen before admission, so a user can have permission to create Pods and still be denied by PodSecurity, quota, VAP, Gatekeeper, Kyverno, or a webhook.
- **Both native CEL policy kinds are stable.** The documentation marks ValidatingAdmissionPolicy stable since v1.30 and MutatingAdmissionPolicy stable since v1.36, and both plugins are enabled by default; KEP-3488 and KEP-3962 record the enhancements behind them. <!-- exam-version-literal: historical 1.30 1.36 -->
- **Admission configuration can live on disk.** Manifest-based admission control (beta in 1.37, enabled by default) loads policies and webhooks from `staticManifestsDir`, runs them before API-based ones, and can protect the admission objects themselves. <!-- exam-version-literal: historical 1.37 -->
- **Mutating webhooks are not final-state policy checks.** Kubernetes documents that validating admission should be used when a webhook needs to see the final object after all mutations are complete.
- **Failing closed is a tradeoff, not a slogan.** `failurePolicy: Fail` rejects matching requests when webhook calls error or time out (maximum `timeoutSeconds` is 30), which improves assurance but makes webhook availability part of API-server write availability for matching requests.

## Common Mistakes

| Mistake | Why It Hurts | Better Practice |
|---|---|---|
| Treating admission as RBAC | The request may pass authorization and still be denied by object policy | Read the rejection source, then inspect the matching admission policy or namespace label |
| Enforcing final-state rules in a mutating webhook | Later mutation can change the object after the webhook saw it | Use validating admission for final deny decisions and keep mutation idempotent |
| Setting every webhook to `failurePolicy: Fail` | A policy outage can block broad API write paths | Fail closed only for scoped critical controls with health checks and a recovery runbook |
| Setting every webhook to `failurePolicy: Ignore` | Policy disappears during webhook errors or timeouts | Use fail-open only where availability clearly outranks enforcement, and monitor webhook errors |
| Matching all namespaces by default | System controllers and recovery operations may be blocked by app policy | Exclude or scope system namespaces and expand enforcement in stages |
| Forgetting ResourceQuota after LimitRanger | Defaults can add requests that consume quota | Inspect LimitRange defaults and quota status together during admission debugging |
| Using VAP for mutation or rich inventory policy | Native CEL validation does not mutate resources or replace full policy-engine workflows | Use VAP for request-local validation, MAP for simple native defaults, Gatekeeper or Kyverno for broader policy programs |
| Enabling `ImagePolicyWebhook` without mounting its files | The API server container cannot read the admission configuration or kubeconfig and does not start | Add a read-only `hostPath` volume and `volumeMount` for the directory, then watch the container with `crictl ps -a` |
| Leaving a manifest backup in `/etc/kubernetes/manifests` | The kubelet starts a static Pod from every file there that does not start with a dot | Keep backups outside the static Pod directory |
| Copying `defaultAllow: true` from an example | A backend outage admits every Pod whose review is not cached, without an image decision | Set `defaultAllow: false` when the task requires denial on backend failure, and search for `alpha.image-policy.k8s.io/failed-open` when it is `true` |
| Leaving Gatekeeper or Kyverno in audit forever | Violations are recorded but risky requests keep entering the cluster | Define an adoption window, fix backlog, and switch selected scopes to denial |

## Quiz

<details>
<summary>A user can create Pods by RBAC, but <code>kubectl apply</code> returns a PodSecurity denial for <code>privileged: true</code>. What should you inspect first, and what is the safest fix?</summary>

Inspect the namespace Pod Security Admission labels and the Pod security context that triggered the denial. The safest fix is to remove `privileged: true` or move the workload to a tightly controlled namespace with a documented exception when privileged execution is truly required. The wrong fix is broadening RBAC, because authorization already allowed the request and admission rejected the object shape.
</details>

<details>
<summary>A mutating webhook adds a sidecar with resource requests, and the final Pod is rejected by quota. Why can that happen even though the submitted YAML had small requests?</summary>

Admission evaluates the request after mutation and defaulting, so ResourceQuota validates the final object that would be persisted rather than only the text the user submitted. If the sidecar or LimitRanger defaulting increases CPU or memory requests, the namespace quota may be exceeded. Diagnose this by checking the mutating policy, LimitRange, ResourceQuota status, and the effective Pod spec.
</details>

<details>
<summary>When would you choose ValidatingAdmissionPolicy instead of Gatekeeper for a CKS-style rule?</summary>

Choose ValidatingAdmissionPolicy when the cluster version supports it and the rule is a readable CEL validation over the admission request, such as requiring a label, limiting replicas, or checking a Pod field. Gatekeeper is better when the prompt asks for OPA, Rego, constraint templates, audit workflows, or policy library reuse. Kyverno is better when the prompt asks for YAML-native policy, generation, reports, or image verification. If the rule is a simple default rather than a check, such as adding a missing label, a MutatingAdmissionPolicy (stable since v1.36) does it natively without a webhook, ideally paired with a VAP that checks the final state. <!-- exam-version-literal: historical 1.36 -->
</details>

<details>
<summary>A webhook uses <code>failurePolicy: Ignore</code> and its service is down. What happens to matching requests, and what security risk does that create?</summary>

With fail-open behavior, matching requests can continue when the webhook call fails, so policy is not enforced during the outage. That may be acceptable for low-risk advisory checks, but it is dangerous for controls such as image registry enforcement or privilege denial. The operational fix is to choose failure behavior deliberately, monitor webhook errors, and use scoped fail-closed policies where enforcement is mandatory.
</details>

<details>
<summary>A Gatekeeper constraint exists, but invalid Deployments are not denied. Which fields should you check before editing the Rego?</summary>

Check `enforcementAction`, `match.kinds`, `apiGroups`, namespaces, excluded namespaces, namespace selectors, object selectors, and whether the policy matches Pods but not workload controllers such as Deployments. A constraint in `dryrun` records violations without denial, and a constraint that only matches core Pods may miss `apps/v1` Deployment templates unless workload expansion or a matching template is configured.
</details>

<details>
<summary>A Kyverno policy is in Audit mode and reports violations, but users can still create matching Pods. Is Kyverno broken?</summary>

No. Audit mode is designed to allow the request while recording violations in policy reports and events, which is useful during rollout. To block new matching requests, change the policy action to an enforcing mode supported by the installed Kyverno API, verify the match scope, and test in a narrow namespace before expanding cluster-wide enforcement.
</details>

<details>
<summary>What is the exam-safe order for reasoning about an admitted Pod request that touches defaults, policy, and quota?</summary>

Reason from authentication and authorization into mutating admission, then API validation and validating admission, then ResourceQuota as a validating quota check before persistence. In practice, inspect MutatingAdmissionPolicies, mutating webhooks, and LimitRanger for changed fields, inspect PodSecurity, ImagePolicyWebhook, VAP, Gatekeeper, Kyverno, or validating webhooks for deny decisions, and inspect ResourceQuota status when the error mentions namespace budget.
</details>

<details>
<summary>You enabled <code>ImagePolicyWebhook</code> with <code>defaultAllow: false</code>, and the API server has just restarted, so the plugin's decision cache is empty. Every new Pod is now rejected with a <code>Forbidden</code> error that mentions the backend call, even though the images are from the approved registry. What is happening, and what would <code>defaultAllow: true</code> change?</summary>

Each of these creates is a cache miss, so the plugin must call its backend. The call fails, and with `defaultAllow: false` a failed call rejects the request, so the control fails closed for approved and unapproved images alike. Check the `server` URL, CA, and client certificate in the kubeconfig named by `kubeConfigFile`, and whether the backend is running and reachable from the API server. Failed calls are never cached. Once the backend answers, the API server caches its allow and deny decisions for at most `allowTTL` and `denyTTL` seconds. A decision still in that cache keeps applying during a later outage, but the 1,024-entry cache can evict it earlier when it fills. With `defaultAllow: true`, the same outage would admit the cache-miss Pods and annotate them with `alpha.image-policy.k8s.io/failed-open: "true"`. That keeps workloads running but removes the registry control for those Pods until the backend recovers.
</details>

<details>
<summary>After you add <code>--admission-control-config-file=/etc/kubernetes/admission/admission-config.yaml</code> to the kube-apiserver manifest, <code>kubectl</code> stops answering and the API server container keeps exiting. The file exists on the node. What is the most likely mistake, and how do you confirm it?</summary>

The API server runs in a container, so a path on the node is invisible to it unless the static Pod mounts it. Add a `hostPath` volume for `/etc/kubernetes/admission` and a matching read-only `volumeMount` in the kube-apiserver container. Confirm with `crictl ps -a` and `crictl logs <container-id>` on the node; the exited API server container's log should show the error opening the file. Also check that no backup copy of the manifest was left inside `/etc/kubernetes/manifests`.
</details>

<details>
<summary>A namespace has a MutatingAdmissionPolicy that adds <code>team: unassigned</code> when the label is missing, and a ValidatingAdmissionPolicy binding that denies Pods without a <code>team</code> label. A user creates a Pod with no labels. Is it admitted?</summary>

Yes. Mutating admission runs before validating admission, so the MAP adds `team: unassigned` first and the VAP then sees a Pod that has the label. This is the intended pairing: the mutation supplies a default and the validation guarantees the final state. If the requirement is that users choose a real team, the VAP must reject the default value too, for example by also denying `team == "unassigned"`.
</details>

<details>
<summary>Why can a manifest-based ValidatingAdmissionPolicy stop someone from deleting a ValidatingWebhookConfiguration, when an API-based policy cannot?</summary>

API-based webhooks and policies are not invoked on the admission configuration kinds themselves, which prevents circular lockouts, so they cannot protect those objects. Manifest-based configurations are loaded from `staticManifestsDir` on the API server's disk, are evaluated first, and are the only hooks that run for admission configuration kinds. Their names must end in `.static.k8s.io`, they cannot use parameters, and each API server loads its own copy, so every control plane node needs the same files.
</details>

## Hands-On Exercise

Complete this lab in a disposable cluster where you can create namespaces and admission policies and, for task 9, edit the API server's static Pod manifest. A kind cluster built from the Kubernetes 1.37 node image works; the optional block below creates one for this run only. The goal is to observe built-in admission behavior, create native CEL validation and mutation rules, practice wiring `ImagePolicyWebhook` as one way to enforce permitted registries, and practice the debugging path from denial message to policy source. Use restricted-compliant Pod manifests in every VAP test so Pod Security Admission does not deny the workload before the VAP binding is evaluated. <!-- exam-version-literal: example 1.37 -->

The block refuses to run while this shell still records an earlier run, so a second run cannot overwrite the first run's names. It records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private directory with `mktemp -d`, derives a per-run cluster name from its random suffix, and creates the cluster with kind's Docker provider (`KIND_EXPERIMENTAL_PROVIDER=docker`, whatever your shell sets) from the `kindest/node:v1.37.0` image pinned by the digest the kind v0.33.0 release notes publish (recorded in `docs/pins/kubernetes.yaml`). kind writes the cluster's kubeconfig into that directory, so your usual kubeconfig is not changed. Only after creation succeeds does the block export `KUBECONFIG` for the run's kubeconfig and `KUBECACHEDIR` for a cache directory beside it, so every `kubectl` command below reaches this cluster and keeps its discovery and HTTP caches out of `~/.kube/cache`. It prints the node container and context that the tasks use: every `kubectl` command below passes `--context "${ADMLAB_CONTEXT:?}"`, so in a terminal without that variable Bash refuses to run it, and in one without this run's `KUBECONFIG` `kubectl` stops because the context does not exist; no command can fall back to your default cluster. Run the whole lab in this terminal. If you use another disposable cluster, skip the block and set `ADMLAB_NODE` and `ADMLAB_CONTEXT` to its control plane node and context for task 9.

```bash
[[ -z ${ADMLAB_CREATED:-} && -z ${ADMLAB_DIR:-} ]] ||
  { echo 'This shell already records a lab run; run the cleanup block first.' >&2; false; } &&
  { ADMLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $ADMLAB_DOCKER_ID ]] ||
    { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
      unset ADMLAB_DOCKER_ID; false; }; } &&
  ADMLAB_DIR=$(mktemp -d /tmp/cks-admlab.XXXXXXXX) &&
  ADMLAB_CLUSTER=cks-admlab-$(printf %s "${ADMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf '%s\n' "$ADMLAB_DOCKER_ID" > "$ADMLAB_DIR/docker-id" &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$ADMLAB_CLUSTER" \
    --kubeconfig "$ADMLAB_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  ADMLAB_CREATED=true &&
  ADMLAB_OLD_KC_SET=${KUBECONFIG+1} ADMLAB_OLD_KC=${KUBECONFIG-} \
  ADMLAB_OLD_KD_SET=${KUBECACHEDIR+1} ADMLAB_OLD_KD=${KUBECACHEDIR-} \
  ADMLAB_ENV_SAVED=1 &&
  export KUBECONFIG="$ADMLAB_DIR/kubeconfig" KUBECACHEDIR="$ADMLAB_DIR/cache" &&
  ADMLAB_CONTEXT=kind-$ADMLAB_CLUSTER ADMLAB_NODE=$ADMLAB_CLUSTER-control-plane &&
  printf 'ADMLAB_NODE=%s\nADMLAB_CONTEXT=%s\nADMLAB_DOCKER_ID=%s\n' "$ADMLAB_NODE" "$ADMLAB_CONTEXT" "$ADMLAB_DOCKER_ID"
```

Continue only when the block printed the `ADMLAB_NODE=...`, `ADMLAB_CONTEXT=...` and `ADMLAB_DOCKER_ID=...` lines. If `kind create cluster` fails, `ADMLAB_CREATED` stays unset, but the cluster can survive the failure. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run's directory with `rm -f "$ADMLAB_DIR/kubeconfig"; kept_id=$(<"$ADMLAB_DIR/docker-id"); rm -f "$ADMLAB_DIR/docker-id" && rmdir "$ADMLAB_DIR" && unset ADMLAB_DIR ADMLAB_CLUSTER ADMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$ADMLAB_DIR/docker-id"; false; }`, and run the block again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$ADMLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name (`echo "$ADMLAB_CLUSTER"`). When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `ADMLAB_CREATED=true` and then the last block in task 10, which deletes it. If the listing succeeds and does not show the name, remove the directory and variables as for a name clash.

### Task 1: Create the lab namespace and Pod Security labels

Create namespace `admission-lab`, label it for the VAP binding, and pin restricted Pod Security enforcement to the cluster version you are running.

```bash
admlab_uid=$(kubectl --context "${ADMLAB_CONTEXT:?}" create namespace admission-lab -o jsonpath='{.metadata.uid}') &&
  [[ -n $admlab_uid ]] &&
  ADMLAB_NS_UID=$admlab_uid &&
  kubectl --context "$ADMLAB_CONTEXT" label namespace admission-lab \
    environment=production \
    pod-security.kubernetes.io/enforce=restricted \
    pod-security.kubernetes.io/enforce-version=v1.37 \
    pod-security.kubernetes.io/warn=restricted \
    pod-security.kubernetes.io/warn-version=v1.37 \
    --overwrite &&
  kubectl --context "$ADMLAB_CONTEXT" get namespace admission-lab --show-labels
```

### Task 2: Confirm Pod Security blocks privileged Pods

Apply a privileged Pod and record the PSA denial. This proves built-in validating admission runs before your custom VAP rule.

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" &&
if out=$(cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -n admission-lab -f - 2>&1
apiVersion: v1
kind: Pod
metadata:
  name: privileged-demo
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    securityContext:
      privileged: true
EOF
); then
  printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
elif [[ $out != *'violates PodSecurity'* ]]; then
  printf 'UNEXPECTED: the command failed without "%s":\n%s\n' 'violates PodSecurity' "$out" >&2
else
  printf 'Failed as expected: %s\n' "$out"
fi
```

The request should fail with a PodSecurity violation. Each expected refusal in this lab requires the message the task names (`violates PodSecurity`, the team-label message, or the image-policy backend address `127.0.0.1:1323`), so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means admission accepted something it should have refused, so stop and explain it. If `privileged-demo` is admitted, re-check the namespace labels from task 1.

### Task 3: Add ResourceQuota and LimitRange

Install namespace budget controls, then observe how LimitRanger defaulting affects the object ResourceQuota evaluates.

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" && {
cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -f -
apiVersion: v1
kind: ResourceQuota
metadata:
  name: admission-lab-quota
  namespace: admission-lab
spec:
  hard:
    pods: "10"
    requests.cpu: "500m"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: admission-lab-defaults
  namespace: admission-lab
spec:
  limits:
  - type: Container
    defaultRequest:
      cpu: 100m
EOF

kubectl --context "${ADMLAB_CONTEXT:?}" describe resourcequota admission-lab-quota -n admission-lab
kubectl --context "${ADMLAB_CONTEXT:?}" describe limitrange admission-lab-defaults -n admission-lab
}
```

### Task 4: Observe LimitRanger defaulting against quota

Create a Deployment whose Pod template omits CPU requests. LimitRanger should default each container to `100m`, and ResourceQuota should count that final shape.

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" && {
cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -n admission-lab -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: quota-demo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: quota-demo
  template:
    metadata:
      labels:
        app: quota-demo
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile:
          type: RuntimeDefault
      containers:
      - name: app
        image: busybox:1.36
        command: ["sleep", "3600"]
        securityContext:
          allowPrivilegeEscalation: false
          capabilities:
            drop: ["ALL"]
EOF

kubectl --context "${ADMLAB_CONTEXT:?}" rollout status deployment/quota-demo -n admission-lab
kubectl --context "${ADMLAB_CONTEXT:?}" get pod -n admission-lab -l app=quota-demo -o jsonpath='{range .items[*]}{.metadata.name}{" requests.cpu="}{.spec.containers[0].resources.requests.cpu}{"\n"}{end}'
kubectl --context "${ADMLAB_CONTEXT:?}" describe resourcequota admission-lab-quota -n admission-lab
}
```

### Task 5: Apply the VAP and binding, then wait for registration

Apply the policy objects below, then pause briefly before the first test Pod. The API server picks up new policies and bindings asynchronously from a watch, so a create sent immediately after the apply can be admitted before the binding takes effect. If `no-team-label` is admitted in task 6, delete it, wait a few seconds, and create it again.

```bash
admlab_uid=$(cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" create -f - -o jsonpath='{.metadata.uid}'
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: require-team-label.example.com
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  validations:
    - expression: "'team' in object.metadata.?labels.orValue({})"
      message: "pods in production namespaces must include metadata.labels.team"
EOF
) && [[ -n $admlab_uid ]] && ADMLAB_VAP_UID=$admlab_uid &&
admlab_uid=$(cat <<'EOF' | kubectl --context "$ADMLAB_CONTEXT" create -f - -o jsonpath='{.metadata.uid}'
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: require-team-label-production
spec:
  policyName: require-team-label.example.com
  validationActions: ["Deny"]
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: production
EOF
) && [[ -n $admlab_uid ]] && ADMLAB_VAPB_UID=$admlab_uid &&
sleep 3 &&
kubectl --context "$ADMLAB_CONTEXT" get validatingadmissionpolicy,validatingadmissionpolicybinding
```

### Task 6: Test VAP denial and success with restricted-compliant Pods

Create one Pod without the `team` label and one with it. Both specs satisfy restricted PSA so the VAP message is the differentiator.

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" &&
if out=$(cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -n admission-lab -f - 2>&1
apiVersion: v1
kind: Pod
metadata:
  name: no-team-label
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
EOF
); then
  printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
elif [[ $out != *'pods in production namespaces must include metadata.labels.team'* ]]; then
  printf 'UNEXPECTED: the command failed without "%s":\n%s\n' 'pods in production namespaces must include metadata.labels.team' "$out" >&2
else
  printf 'Failed as expected: %s\n' "$out"
fi
```

The create should fail with the VAP message about `metadata.labels.team`; an `UNEXPECTED:` line means the binding did not deny it.

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" && {
cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -n admission-lab -f -
apiVersion: v1
kind: Pod
metadata:
  name: with-team-label
  labels:
    team: platform
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
EOF

kubectl --context "${ADMLAB_CONTEXT:?}" get pod with-team-label -n admission-lab
}
```

### Task 7: Add a MutatingAdmissionPolicy default and watch it run before the VAP

Apply the MAP from the MutatingAdmissionPolicy section. It adds `team: unassigned` to new Pods in `environment=production` namespaces that have no `team` label.

```bash
admlab_uid=$(cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" create -f - -o jsonpath='{.metadata.uid}'
apiVersion: admissionregistration.k8s.io/v1
kind: MutatingAdmissionPolicy
metadata:
  name: default-team-label.example.com
spec:
  failurePolicy: Fail
  reinvocationPolicy: IfNeeded
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE"]
        resources: ["pods"]
  matchConditions:
    - name: team-label-missing
      expression: "!('team' in object.metadata.?labels.orValue({}))"
  mutations:
    - patchType: ApplyConfiguration
      applyConfiguration:
        expression: >
          Object{
            metadata: Object.metadata{
              labels: {"team": "unassigned"}
            }
          }
EOF
) && [[ -n $admlab_uid ]] && ADMLAB_MAP_UID=$admlab_uid &&
admlab_uid=$(cat <<'EOF' | kubectl --context "$ADMLAB_CONTEXT" create -f - -o jsonpath='{.metadata.uid}'
apiVersion: admissionregistration.k8s.io/v1
kind: MutatingAdmissionPolicyBinding
metadata:
  name: default-team-label-production
spec:
  policyName: default-team-label.example.com
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: production
EOF
) && [[ -n $admlab_uid ]] && ADMLAB_MAPB_UID=$admlab_uid &&
sleep 3 &&
kubectl --context "$ADMLAB_CONTEXT" get mutatingadmissionpolicy,mutatingadmissionpolicybinding
```

Now create the same unlabeled Pod shape that the VAP denied in task 6, under a new name:

```bash
: "${ADMLAB_NS_UID:?run Task 1 first}" && {
cat <<'EOF' | kubectl --context "${ADMLAB_CONTEXT:?}" apply -n admission-lab -f -
apiVersion: v1
kind: Pod
metadata:
  name: defaulted-team-label
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
EOF

kubectl --context "${ADMLAB_CONTEXT:?}" get pod defaulted-team-label -n admission-lab --show-labels
}
```

The Pod should be admitted with `team=unassigned`: the mutation ran first, so the VAP saw a Pod that already had the label.

### Task 8: Optional Gatekeeper and Kyverno audit paths

If Gatekeeper is installed, apply the `K8sAllowedRepos` ConstraintTemplate and Constraint from this module with `enforcementAction: dryrun`, then inspect constraint status.

If Kyverno is installed, first check which versions its `ValidatingPolicy` resource serves:

```bash
kubectl --context "${ADMLAB_CONTEXT:?}" get crd validatingpolicies.policies.kyverno.io \
  -o jsonpath='{range .spec.versions[*]}{.name}{" served="}{.served}{"\n"}{end}'
```

If the output shows `v1 served=true`, apply the Audit-mode `ValidatingPolicy` from the Kyverno section, then wait until Kyverno reports it ready:

```bash
kubectl --context "${ADMLAB_CONTEXT:?}" wait --for=jsonpath='{.status.conditionStatus.ready}'=true \
  validatingpolicies.policies.kyverno.io/audit-team-label --timeout=60s
```

If the CRD is missing or does not serve `v1`, the installation is either a release before v1.17 or incomplete. Releases before v1.20 still execute the `ClusterPolicy` audit example, so apply that example instead and wait for it: <!-- exam-version-literal: example 1.17 1.20 -->

```bash
kubectl --context "${ADMLAB_CONTEXT:?}" wait --for=condition=Ready clusterpolicies.kyverno.io/audit-team-label --timeout=60s
```

The wait fails on an incomplete installation, and a `ClusterPolicy` on v1.20 or later stays `NotReady` and records no violations. Go on only after one of these waits succeeds. <!-- exam-version-literal: example 1.20 -->

Create the test Pod in a separate namespace without the `environment=production` label. Do not use `admission-lab`: there, the task 7 MAP adds `team: unassigned` during mutation, before any validating check runs. Kyverno validates in the validating phase, so it would see a labeled Pod and record no violation.

```bash
admlab_uid=$(kubectl --context "${ADMLAB_CONTEXT:?}" create namespace policy-audit-lab -o jsonpath='{.metadata.uid}') &&
  [[ -n $admlab_uid ]] &&
  ADMLAB_AUDIT_NS_UID=$admlab_uid &&
  kubectl --context "$ADMLAB_CONTEXT" run no-team-audit -n policy-audit-lab --image=busybox:1.36 -- sleep 3600 &&
  kubectl --context "$ADMLAB_CONTEXT" get pod no-team-audit -n policy-audit-lab --show-labels
```

The Pod should be admitted with no `team` label. Then inspect the generated policy report or event for the violation.

### Task 9: Practice task: wire ImagePolicyWebhook and fail closed

This task changes the API server for the whole cluster, so do it last. It is a practice exercise for the permitted-registries competency, not a copy of an exam task: the CKS curriculum names the competency, not a plugin or a task format, so on any real task use the mechanism the prompt names. Work from a root shell on the control plane node, opened in a second terminal: in kind, `docker exec -it <node> bash` with the `ADMLAB_NODE` value the Setup block printed; on another cluster, SSH to the control plane node and become root. Keep that node shell open for the whole task, and run the workstation commands in the terminal where you ran Setup. kind names a cluster's node container `<cluster>-control-plane` and its kubeconfig context `kind-<cluster>`, which the Setup block recorded as `ADMLAB_NODE` and `ADMLAB_CONTEXT`, so every workstation command below names `$ADMLAB_NODE` or passes `--context "${ADMLAB_CONTEXT:?}"` to reach the cluster whose node you edit.

**Task.** Configure the `ImagePolicyWebhook` admission plugin on the control plane so that:

- the admission configuration file is `/etc/kubernetes/admission/admission-config.yaml`;
- the plugin uses the backend kubeconfig `/etc/kubernetes/admission/imagepolicy-kubeconfig.yaml`, whose server is `https://127.0.0.1:1323/image_policy`;
- Pods are denied when the backend cannot be reached;
- approvals and denials are cached for at most 50 seconds, and the initial retry delay is 500 milliseconds.

Then show that a new Pod is denied, restore the original API server configuration, and show that a new Pod is admitted again. This lab runs no image policy backend, so the denial you observe is the fail-closed path; when a backend is running, its answer decides by registry.

<details>
<summary>Worked solution</summary>

1. Create the directory and the admission configuration:

```bash
mkdir -p /etc/kubernetes/admission

cat > /etc/kubernetes/admission/admission-config.yaml <<'EOF'
apiVersion: apiserver.config.k8s.io/v1
kind: AdmissionConfiguration
plugins:
  - name: ImagePolicyWebhook
    configuration:
      imagePolicy:
        kubeConfigFile: /etc/kubernetes/admission/imagepolicy-kubeconfig.yaml
        allowTTL: 50
        denyTTL: 50
        retryBackoff: 500
        defaultAllow: false
EOF
```

2. Create the backend kubeconfig. When a task gives you CA and client certificate files, use those. This lab reuses the kubeadm cluster CA and the API server's existing kubelet client certificate pair only so that every path exists; the API server already reads those files through its own `--client-ca-file` and `--kubelet-client-certificate` flags.

```bash
cat > /etc/kubernetes/admission/imagepolicy-kubeconfig.yaml <<'EOF'
apiVersion: v1
kind: Config
clusters:
  - name: image-policy-backend
    cluster:
      certificate-authority: /etc/kubernetes/pki/ca.crt
      server: https://127.0.0.1:1323/image_policy
users:
  - name: kube-apiserver
    user:
      client-certificate: /etc/kubernetes/pki/apiserver-kubelet-client.crt
      client-key: /etc/kubernetes/pki/apiserver-kubelet-client.key
contexts:
  - name: image-policy
    context:
      cluster: image-policy-backend
      user: kube-apiserver
current-context: image-policy
EOF
```

3. Back up the API server manifest outside the static Pod directory, and record the ID of the API server container that is running now:

```bash
if [ -e /root/kube-apiserver.yaml.orig ]; then
  echo "STOP: /root/kube-apiserver.yaml.orig already exists; keeping it so a repeat run cannot overwrite the original backup" >&2; OLD_ID=
elif tmp=$(mktemp /root/.kube-apiserver.orig.XXXXXXXX) &&
   cp -p /etc/kubernetes/manifests/kube-apiserver.yaml "$tmp" &&
   ln "$tmp" /root/kube-apiserver.yaml.orig && rm -f "$tmp" &&
   OLD_ID=$(crictl ps --name '^kube-apiserver$' --state running -q) && [ -n "$OLD_ID" ]; then
  echo "backup saved; kube-apiserver container before the edit: $OLD_ID"
else
  rm -f "${tmp:-}"; echo "STOP: the backup failed or no running kube-apiserver container was found" >&2; OLD_ID=
fi
```

Edit the manifest only after this prints a container ID. On `STOP`, fix the cause first: an empty ID would let any later container pass the replacement check in step 4, and an existing `/root/kube-apiserver.yaml.orig` must not be overwritten with an edited manifest (restore from it with step 6, or remove it only after confirming the manifest matches the original).

Then edit `/etc/kubernetes/manifests/kube-apiserver.yaml` with an editor on the node. The kind node image installs no text editor, so in kind keep the node shell open and, from the workstation terminal, copy the file into a private temporary directory, edit it, and copy it back only if the download and edit both succeed:

```bash
(
  set -e
  : "${ADMLAB_NODE:?set by the Setup block}"
  [[ -z ${ADMLAB_DOCKER_ID:-} || $(docker info --format '{{.ID}}' 2>/dev/null) == "$ADMLAB_DOCKER_ID" ]] ||
    { echo "Docker is not answering from the daemon Setup used ($ADMLAB_DOCKER_ID)." >&2; exit 1; }
  edit_dir=$(mktemp -d /tmp/cks-admlab-edit.XXXXXXXX)
  trap 'rm -rf -- "$edit_dir"' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM; trap 'exit 129' HUP
  manifest="$edit_dir/kube-apiserver.yaml"
  docker cp "$ADMLAB_NODE:/etc/kubernetes/manifests/kube-apiserver.yaml" "$manifest"
  [ -s "$manifest" ]
  "${EDITOR:-vi}" "$manifest"
  docker cp "$manifest" "$ADMLAB_NODE:/etc/kubernetes/manifests/kube-apiserver.yaml"
)
```

Make three changes and keep every existing flag, mount, and volume:

```yaml
spec:
  containers:
  - command:
    - kube-apiserver
    - --enable-admission-plugins=NodeRestriction,ImagePolicyWebhook   # append to the existing value
    - --admission-control-config-file=/etc/kubernetes/admission/admission-config.yaml
    # ...existing flags...
    volumeMounts:
    - mountPath: /etc/kubernetes/admission
      name: admission-config
      readOnly: true
    # ...existing volumeMounts...
  volumes:
  - hostPath:
      path: /etc/kubernetes/admission
      type: DirectoryOrCreate
    name: admission-config
  # ...existing volumes...
```

4. Save the file, or copy it back in kind. The kubelet replaces the API server container. A plain `crictl ps` can still list the old container, so in the node shell wait until the container you recorded is no longer running and a different one is:

```bash
NEW_ID=
if [ -n "$OLD_ID" ]; then
  for i in $(seq 1 90); do
    IDS=$(crictl ps --name '^kube-apiserver$' --state running -q) || IDS=
    if [ -n "$IDS" ] && ! printf '%s\n' "$IDS" | grep -qxF "$OLD_ID"; then
      NEW_ID=$IDS
      break
    fi
    sleep 2
  done
fi
if [ -n "$NEW_ID" ]; then
  echo "replacement kube-apiserver container: $NEW_ID"
else
  echo "STOP: no replacement kube-apiserver container is running" >&2
  crictl ps -a --name '^kube-apiserver$'
fi
```

On `STOP`, do not go on to step 5: the new container is failing, or step 3 recorded no ID. Read the failing container's log with `crictl logs <container-id>`, using an ID from the list, and check for a path that is not mounted or a YAML error in either file. To back out, run step 6, which also handles the case where no API server container is running. Keep the node shell open.

5. From your workstation, wait until the API server is ready, then check that a new Pod is denied:

```bash
READY=
for i in $(seq 1 60); do
  if kubectl --context "${ADMLAB_CONTEXT:?}" get --raw='/readyz' >/dev/null 2>&1; then READY=yes; break; fi
  sleep 2
done
if [ "$READY" = yes ]; then
admlab_must_fail() {  # usage: admlab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
  admlab_must_fail '127.0.0.1:1323' kubectl --context "${ADMLAB_CONTEXT:?}" run ipw-test --image=nginx:1.27-alpine -n default
else
  echo "STOP: the API server did not report ready" >&2
fi
```

This kind cluster has one control plane node, and you confirmed that its old API server container is gone, so the `/readyz` answer comes from the replacement. On `STOP`, return to the node shell and read the container log as in step 4. The `kubectl run` should fail with a `Forbidden` error that refers to the failed call to the image policy backend: the new API server starts with an empty decision cache, the backend is unreachable, and `defaultAllow` is `false`. An `UNEXPECTED:` line means the API server admitted the Pod, so the plugin is not running with your configuration.

6. Restore the original configuration. In the node shell, record the running container, copy the backup back, and wait for the replacement:

```bash
NEW_ID=
if [ -s /root/kube-apiserver.yaml.orig ] &&
   OLD_ID=$(crictl ps --name '^kube-apiserver$' --state running -q) &&
   cp /root/kube-apiserver.yaml.orig /etc/kubernetes/manifests/kube-apiserver.yaml; then
  for i in $(seq 1 90); do
    IDS=$(crictl ps --name '^kube-apiserver$' --state running -q) || IDS=
    if [ -n "$IDS" ] && { [ -z "$OLD_ID" ] || ! printf '%s\n' "$IDS" | grep -qxF "$OLD_ID"; }; then
      NEW_ID=$IDS
      break
    fi
    sleep 2
  done
fi
if [ -n "$NEW_ID" ]; then
  echo "replacement kube-apiserver container: $NEW_ID"
else
  echo "STOP: the restore did not produce a running kube-apiserver container" >&2
  crictl ps -a --name '^kube-apiserver$'
fi
```

If no API server container was running when you started, for example after a `STOP` in step 4, the loop accepts the first running container; step 7 then proves which configuration it runs. On `STOP`, read the container log as in step 4 and check that `/root/kube-apiserver.yaml.orig` was copied back before you go on.

7. From your workstation, wait for readiness again and prove that admission works without the plugin:

```bash
READY=
for i in $(seq 1 60); do
  if kubectl --context "${ADMLAB_CONTEXT:?}" get --raw='/readyz' >/dev/null 2>&1; then READY=yes; break; fi
  sleep 2
done
if [ "$READY" = yes ]; then
  kubectl --context "${ADMLAB_CONTEXT:?}" run ipw-after-restore --image=nginx:1.27-alpine -n default &&
    kubectl --context "${ADMLAB_CONTEXT:?}" get pod ipw-after-restore -n default &&
    kubectl --context "${ADMLAB_CONTEXT:?}" delete pod ipw-after-restore -n default
else
  echo "STOP: the API server did not report ready" >&2
fi
```

The create should succeed. That proves the restored API server no longer runs `ImagePolicyWebhook`: the backend is still unreachable, and failed backend calls are never cached. A successful `/readyz` alone would not prove it.

</details>

### Task 10: Clean up

Delete only the policies, bindings, and namespaces whose UID this session recorded when creating them; objects that already existed before the lab (or were recreated with a different UID) are left untouched.

```bash
: "${ADMLAB_CONTEXT:?}" && {
admlab_delete_owned() {
  local path=$1 var=$2 uid=${!2:-}
  [[ -n $uid ]] || { printf 'Skipped %s: not created by this session.\n' "$path" >&2; return 0; }
  [[ $uid =~ ^[0-9a-fA-F-]+$ ]] || { printf 'Skipped %s: invalid UID.\n' "$path" >&2; return 1; }
  kubectl --context "$ADMLAB_CONTEXT" delete --raw "$path" -f - \
    <<< "{\"apiVersion\":\"v1\",\"kind\":\"DeleteOptions\",\"preconditions\":{\"uid\":\"$uid\"}}" && printf -v "$var" ''
}
admlab_delete_owned /apis/admissionregistration.k8s.io/v1/mutatingadmissionpolicybindings/default-team-label-production ADMLAB_MAPB_UID
admlab_delete_owned /apis/admissionregistration.k8s.io/v1/mutatingadmissionpolicies/default-team-label.example.com ADMLAB_MAP_UID
admlab_delete_owned /apis/admissionregistration.k8s.io/v1/validatingadmissionpolicybindings/require-team-label-production ADMLAB_VAPB_UID
admlab_delete_owned /apis/admissionregistration.k8s.io/v1/validatingadmissionpolicies/require-team-label.example.com ADMLAB_VAP_UID
admlab_delete_owned /api/v1/namespaces/admission-lab ADMLAB_NS_UID
[[ -z ${ADMLAB_AUDIT_NS_UID:-} ]] || admlab_delete_owned /api/v1/namespaces/policy-audit-lab ADMLAB_AUDIT_NS_UID
unset -f admlab_delete_owned
}
```

Delete optional Gatekeeper or Kyverno resources if you created them in task 8. If you did task 9, run `diff /root/kube-apiserver.yaml.orig /etc/kubernetes/manifests/kube-apiserver.yaml` in the node shell; it should print nothing. Then leave the node shell with `exit`.

If the Setup block created this run's kind cluster, remove it last. The block deletes only that per-run cluster, with the same Docker provider. It refuses to run unless this session created the cluster and `ADMLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `ADMLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It then stores the output of `kind get clusters` and removes the run's directory (kubeconfig and `kubectl` cache) only when kind can list clusters and no longer lists the name; otherwise it stops and keeps the directory so you can run it again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way: remove that file and its lock with `rm -f "$ADMLAB_DIR/kubeconfig" "$ADMLAB_DIR/kubeconfig.lock"` and run the block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. On success it restores any `KUBECONFIG` and `KUBECACHEDIR` values this shell had before Setup (or unsets them if they were unset). If the block reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the block again. If you lose the Bash session, recover in a new one: `ls -d /tmp/cks-admlab.*` shows run directories, and each cluster name is `cks-admlab-` plus its directory's suffix in lower case. Set `ADMLAB_DIR` and `ADMLAB_CLUSTER` to those values and `ADMLAB_DOCKER_ID` to the `ADMLAB_DOCKER_ID=...` value Setup printed (if you no longer have that line, take the daemon ID from the run's own record with `ADMLAB_DOCKER_ID=$(<"$ADMLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone), confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `ADMLAB_CREATED=true` and the block: it refuses a directory and a name that Setup did not make together. Do this only for a run directory and cluster you know this exercise created.

```bash
if [[ ${ADMLAB_CREATED:-} == true && -n ${ADMLAB_CLUSTER:-} && -d ${ADMLAB_DIR:-} && -n ${ADMLAB_DOCKER_ID:-} ]]; then
  if [[ ! $ADMLAB_DIR =~ ^/tmp/cks-admlab\.[[:alnum:]]{8}$ ||
    $ADMLAB_CLUSTER != "cks-admlab-$(printf %s "${ADMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$ADMLAB_DIR and $ADMLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
  elif ! recorded=$(<"$ADMLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$ADMLAB_DOCKER_ID" ]]; then
    echo "The daemon record $ADMLAB_DIR/docker-id is missing or differs from ADMLAB_DOCKER_ID; nothing removed." >&2
  elif ! admlab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $admlab_daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run this block again." >&2
  elif KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$ADMLAB_CLUSTER" --kubeconfig "$ADMLAB_DIR/kubeconfig" &&
    admlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) &&
    ! grep -qx -- "$ADMLAB_CLUSTER" <<<"$admlab_clusters"; then
    rm -rf -- "$ADMLAB_DIR/cache" && rm -f -- "$ADMLAB_DIR/kubeconfig" && if ! extra=$(find "$ADMLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $ADMLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; false; elif rm -f -- "$ADMLAB_DIR/docker-id" && rmdir -- "$ADMLAB_DIR"; then true; else printf '%s\n' "$recorded" > "$ADMLAB_DIR/docker-id"; false; fi &&
      { if [[ -n ${ADMLAB_ENV_SAVED:-} ]]; then
          if [[ -n ${ADMLAB_OLD_KC_SET:-} ]]; then export KUBECONFIG="$ADMLAB_OLD_KC"; else unset KUBECONFIG; fi
          if [[ -n ${ADMLAB_OLD_KD_SET:-} ]]; then export KUBECACHEDIR="$ADMLAB_OLD_KD"; else unset KUBECACHEDIR; fi
        fi
        unset ADMLAB_DIR ADMLAB_CLUSTER ADMLAB_CREATED ADMLAB_CONTEXT ADMLAB_NODE ADMLAB_DOCKER_ID ADMLAB_ENV_SAVED ADMLAB_OLD_KC_SET ADMLAB_OLD_KC ADMLAB_OLD_KD_SET ADMLAB_OLD_KD ADMLAB_NS_UID ADMLAB_VAP_UID ADMLAB_VAPB_UID ADMLAB_MAP_UID ADMLAB_MAPB_UID ADMLAB_AUDIT_NS_UID admlab_clusters admlab_daemon recorded extra admlab_uid; }
  else
    echo "Could not confirm that kind deleted $ADMLAB_CLUSTER; kept $ADMLAB_DIR. Fix the error and run this block again." >&2
  fi
else
  echo 'This session did not create the lab cluster; nothing removed.' >&2
fi
```

### Success Criteria

- [ ] `privileged-demo` is rejected by Pod Security before any custom policy is applied.
- [ ] `quota-demo` shows LimitRanger-defaulted CPU requests in the admitted Pod spec.
- [ ] `no-team-label` is rejected by the VAP binding with a message naming `metadata.labels.team`.
- [ ] `with-team-label` is admitted while the namespace still enforces restricted PSA.
- [ ] `defaulted-team-label` is admitted with `team=unassigned`, and you can explain why the MAP ran before the VAP.
- [ ] With `ImagePolicyWebhook` enabled and `defaultAllow: false`, `ipw-test` is rejected while the backend is unreachable. After you restore the original manifest, a replacement API server container is running, `/readyz` succeeds, and `ipw-after-restore` is created.
- [ ] You can explain why restricted-compliant manifests are required for the VAP step.
- [ ] You can describe a safe admission policy rollout (warn or audit before deny, narrow namespace scope) and one break-glass recovery step when a fail-closed webhook is unavailable.

## Learner check

> Use the exam shorthand "mutating, validating, quota" as a reasoning model, but remember that quota is implemented by the `ResourceQuota` validating admission controller, not by a separate API-server phase named quota.

Before moving on, explain why a mutating webhook that adds a sidecar can cause a ResourceQuota denial even when the submitted YAML requested no CPU.

## Sources

- [Kubernetes Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) - documents built-in admission controllers, the 1.37 default set, controller types, ImagePolicyWebhook configuration, and ResourceQuota, LimitRanger, ServiceAccount, PodSecurity, and webhook controllers. <!-- exam-version-literal: example 1.37 -->
- [kube-apiserver reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) - documents `--enable-admission-plugins`, `--disable-admission-plugins`, and `--admission-control-config-file`.
- [AdmissionConfiguration (apiserver.config.k8s.io/v1)](https://kubernetes.io/docs/reference/config-api/apiserver-config.v1/) - documents the `plugins` list with `name`, `path`, and embedded `configuration`.
- [ImagePolicy API v1alpha1](https://kubernetes.io/docs/reference/config-api/imagepolicy.v1alpha1/) - documents the `ImageReview` request and status sent to an ImagePolicyWebhook backend.
- [imagepolicy admission plugin source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/imagepolicy/admission.go) - shows which requests and subresources are reviewed, the container fields sent for each, the decision cache, the initial retry delay, `defaultAllow` handling, and the failed-open annotation. <!-- exam-version-literal: example 1.37 -->
- [LRU expire cache source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/cache/lruexpirecache.go) - shows that a cache entry expires at its TTL and that adding to a full cache evicts the least recently used entry. <!-- exam-version-literal: example 1.37 -->
- [Pod API](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/) - documents the `containers`, `initContainers`, and `ephemeralContainers` fields, the `pods/ephemeralcontainers` subresource, and image volumes.
- [Kubernetes Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/) - documents how the kubelet reads every non-dot file in the static Pod directory.
- [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) and [crictl `ps` flags, cri-tools v1.36.0](https://github.com/kubernetes-sigs/cri-tools/blob/v1.36.0/cmd/crictl/container.go) - document listing containers and the `--name`, `--state`, and `-q` filters used in task 9 (v1.36.0 is the crictl release the kind v0.33.0 node image builds). <!-- exam-version-literal: example 1.36 -->
- [Kubernetes API health endpoints](https://kubernetes.io/docs/reference/using-api/health-checks/) - documents `/readyz` and its status-code contract.
- [kind base image Dockerfile, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) - lists the packages installed in the kind node image.
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [kind README, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/README.md) - document the default cluster name, the `kind-kind` context, the `kind-control-plane` node container, and that kind bootstraps nodes with kubeadm.
- [kubeadm implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) - documents `/etc/kubernetes/manifests` as the kubelet's static Pod path on kubeadm nodes.
- [kubectl wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) - documents `--for=condition=...`, `--for=jsonpath=...`, and `--timeout`.
- [kubectl create](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/), [kubectl delete](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/), and [DeleteOptions API](https://kubernetes.io/docs/reference/kubernetes-api/common-definitions/delete-options/) - document creating objects without overwriting existing ones and raw deletion with `preconditions.uid`.
- [Amazon EKS platform versions](https://docs.aws.amazon.com/eks/latest/userguide/platform-versions.html) - an example of a managed service that sets the API server flags and lists the admission plugins it enables.
- [docker container cp](https://docs.docker.com/reference/cli/docker/container/cp/) - documents copying a file out of a container and overwriting a file inside it.
- [Kubernetes MutatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/) - documents CEL mutation with apply configurations and JSON Patch, bindings, parameters, and exempt kinds.
- [MutatingAdmissionPolicy API](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/mutating-admission-policy-v1/) and [MutatingAdmissionPolicyBinding API](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/mutating-admission-policy-binding-v1/) - field reference for `admissionregistration.k8s.io/v1`.
- [KEP-3962: Mutating Admission Policies](https://github.com/kubernetes/enhancements/tree/master/keps/sig-api-machinery/3962-mutating-admission-policies) - enhancement record for MutatingAdmissionPolicy.
- [Kubernetes Manifest-Based Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/manifest-admission-control/) - documents `staticManifestsDir`, the configuration type for each plugin, naming rules, restrictions, evaluation order, and reloading.
- [Kubernetes CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) - release notes for MutatingAdmissionPolicy GA, manifest-based admission alpha and beta, the `v1alpha1` WebhookAdmissionConfiguration removal, and the webhook virtual-resource exclusion.
- [CKS Curriculum v1.37](https://github.com/cncf/curriculum/blob/main/CKS_Curriculum%20v1.37.pdf) - lists "Secure your supply chain (permitted registries, sign and validate artifacts, etc.)" in the Supply Chain Security domain; it names no admission plugin or task format. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/) - documents mutating and validating admission webhooks, ordering, side effects, timeouts, reinvocation, failure policy, metrics, and audit annotations.
- [Kubernetes Admission Webhook Good Practices](https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/) - gives operational guidance for safe webhook design and deployment.
- [Kubernetes ValidatingAdmissionPolicy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/) - documents CEL validation, policy bindings, validation actions, parameter resources, and request variables.
- [KEP-3488: CEL Admission Control](https://raw.githubusercontent.com/kubernetes/enhancements/master/keps/sig-api-machinery/3488-cel-admission-control/README.md) - enhancement proposal for ValidatingAdmissionPolicy and CEL-based admission control.
- [Admission policy source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/policy/generic/policy_source.go) - shows that the API server loads ValidatingAdmissionPolicy and MutatingAdmissionPolicy objects and bindings from watches and refreshes them asynchronously. <!-- exam-version-literal: example 1.37 -->
- [Pod Security Admission labels](https://kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces) - documents the per-mode level label and the separate per-mode version label.
- [OPA Gatekeeper](https://open-policy-agent.github.io/gatekeeper/) - project entry point for Gatekeeper documentation.
- [Gatekeeper Introduction](https://open-policy-agent.github.io/gatekeeper/website/docs/) - describes Gatekeeper as a validating and mutating webhook using OPA with CRD-based policies and audit.
- [Gatekeeper How To](https://open-policy-agent.github.io/gatekeeper/website/docs/howto/) - documents ConstraintTemplates, Constraints, match fields, parameters, and enforcement actions.
- [Gatekeeper Audit](https://open-policy-agent.github.io/gatekeeper/website/docs/audit/) - documents audit behavior and violation reporting in constraint status.
- [Gatekeeper Failing Closed](https://open-policy-agent.github.io/gatekeeper/website/docs/failing-closed/) - documents fail-closed webhook operation and recovery considerations.
- [Gatekeeper Mutation](https://open-policy-agent.github.io/gatekeeper/website/docs/mutation/) - documents AssignMetadata, Assign, ModifySet, and AssignImage mutators.
- [Gatekeeper Customizing Admission](https://open-policy-agent.github.io/gatekeeper/website/docs/customize-admission/) and [Gatekeeper Helm chart](https://github.com/open-policy-agent/gatekeeper/blob/master/charts/gatekeeper/README.md) - name the validating webhook configuration and list the default webhook subresources.
- [Kyverno Documentation](https://kyverno.io/docs/) - project documentation entry point for Kyverno policy features.
- [How Kyverno Works](https://kyverno.io/docs/introduction/how-kyverno-works/) - documents Kyverno as a dynamic admission controller, policy engine, runtime scanner, and report producer.
- [Kyverno ValidatingPolicy](https://kyverno.io/docs/policy-types/validating-policy/) - documents stable CEL-based Kyverno validating policies, validation actions, background processing, reports, and exceptions.
- [Kyverno MutatingPolicy](https://kyverno.io/docs/policy-types/mutating-policy/) - documents Kyverno mutating policy behavior.
- [Kyverno 1.18 policy types](https://release-1-18-0.kyverno.io/docs/policy-types/overview/) - records when the CEL policy types were introduced and lists `policies.kyverno.io/v1` as stable in v1.18. <!-- exam-version-literal: example 1.18 -->
- [Kyverno ImageValidatingPolicy](https://kyverno.io/docs/policy-types/image-validating-policy/) - documents Kyverno's policy type for verifying image signatures and attestations.
- [Kyverno Validate Rules](https://release-1-19-0.kyverno.io/docs/policy-types/cluster-policy/validate/) - documents classic ClusterPolicy validation, `failureAction`, Audit, and Enforce behavior in the last documentation version before the release that stopped executing ClusterPolicy.
- [Upgrading to Kyverno v1.20](https://kyverno.io/docs/installation/upgrading/#upgrading-to-kyverno-v120) - documents that v1.20 no longer executes ClusterPolicy and the other legacy policy types, keeps their APIs for reading and deletion, and marks them `NotReady`. <!-- exam-version-literal: example 1.20 -->
- [Kyverno ValidatingPolicy CRD, v1.20.0](https://github.com/kyverno/kyverno/blob/v1.20.0/config/crds/policies.kyverno.io/policies.kyverno.io_validatingpolicies.yaml) and [Kyverno ClusterPolicy CRD, v1.19.0](https://github.com/kyverno/kyverno/blob/v1.19.0/config/crds/kyverno/kyverno.io_clusterpolicies.yaml) - show the served versions and the readiness fields that task 8 waits on. <!-- exam-version-literal: example 1.19 1.20 -->

## Next Module

[Module 6.1: Kubernetes Audit Logging](../../part6-runtime-security/module-6.1-audit-logging/) - Continue from admission-time policy into runtime audit logging and forensics for workloads that have already been admitted.
