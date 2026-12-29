---
revision_pending: false
title: "Module 4.5: ServiceAccounts"
slug: k8s/ckad/part4-environment/module-4.5-serviceaccounts
sidebar:
  order: 5
lab:
  id: ckad-4.5-serviceaccounts
  url: https://killercoda.com/kubedojo/scenario/ckad-4.5-serviceaccounts
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Important for API access and workload identity
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 4.4: SecurityContexts](../module-4.4-securitycontext/), basic Pod manifests, and RBAC vocabulary
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:
- **Implement** a custom ServiceAccount and assign workloads to use that identity instead of the namespace default.
- **Compare** default, custom, and no-token ServiceAccount patterns when deciding whether a Pod should receive Kubernetes API credentials.
- **Debug** in-cluster API failures by tracing Pod identity, token projection, Role rules, and RoleBinding subjects.
- **Design** a least-privilege ServiceAccount setup that gives an application only the namespace-scoped permissions it needs.
- **Diagnose** token exposure and legacy-token risks by auditing automount settings, projected volumes, and manually requested tokens.

## Why This Module Matters

Hypothetical scenario: a team ships a small web dashboard that only renders static status pages, so nobody expects it to talk to the Kubernetes API. The image later receives an emergency patch after a remote-code-execution bug, and the first question from the incident channel is not whether the container was compromised. The better question is whether that otherwise boring Pod had a readable ServiceAccount token mounted under `/var/run/secrets/kubernetes.io/serviceaccount/`, because that single file can turn application compromise into control-plane access.

ServiceAccounts are the identity layer for processes inside Pods, while RBAC decides what those identities may do after authentication succeeds. CKAD tasks often test the visible part, such as creating a ServiceAccount or adding `serviceAccountName` to a Pod spec, but production failures usually live in the invisible chain between admission, token projection, and authorization. You need to see the whole path: the Pod references an identity, the kubelet mounts a token, a client sends that token to the API server, and the API server checks RoleBinding or ClusterRoleBinding subjects before returning data.

This module builds that chain one piece at a time. You will start by inspecting the automatically created `default` ServiceAccount, then create purpose-built workload identities, then decide when token mounting should be disabled entirely. The final sections connect those mechanics to RBAC debugging, because the most common ServiceAccount mistake is treating authentication as if it were authorization. Current Kubernetes keeps ServiceAccounts familiar on the surface, but its token model is very different from the long-lived Secret-backed tokens that older clusters used.

## ServiceAccounts as Workload Identity

Kubernetes separates human users from workload identities. Human users normally come from an external identity provider such as OpenID Connect, a cloud IAM integration, or a client certificate workflow, and Kubernetes does not store native `User` objects for them. Workloads, however, need an identity that can be expressed as a Kubernetes object, bound with RBAC, and injected into Pods during admission. A ServiceAccount is that native object: it represents a process identity for code running inside the cluster.

That distinction matters because a Pod is not a person, even when a human created the manifest. If a Deployment controller creates ten replicas, each replica needs a consistent identity that survives restarts and rescheduling. The ServiceAccount object gives the controller a name to put into each Pod template, while the actual credential is supplied later by the token projection machinery. Think of the ServiceAccount as the badge record and the projected token as the temporary badge printed for one shift.

Every namespace receives a ServiceAccount named `default`, created by the ServiceAccount controller shortly after the namespace itself. If you create a Pod without specifying `spec.serviceAccountName`, the ServiceAccount admission controller mutates the Pod and assigns that namespace default. The default identity usually has no useful RBAC permissions beyond baseline API discovery, but it is still an authenticated identity, and it still receives a mounted token unless automounting is disabled. That is why "no explicit ServiceAccount" is not the same as "no identity."

```bash
# List ServiceAccounts: the table has only NAME and AGE columns
kubectl get serviceaccount
# NAME      AGE
# default   10d

# Describe shows labels, annotations, image pull Secrets and events
kubectl describe sa default
# Name:                default
# Namespace:           default
# Labels:              <none>
# Annotations:         <none>
# Image pull secrets:  <none>
# Events:              <none>

# Or inspect the object directly
kubectl get sa default -o yaml
```

Engineers who learned Kubernetes on older clusters often expect a `SECRETS` column on `kubectl get serviceaccount` and `Mountable secrets:` and `Tokens:` lines in `kubectl describe sa`. Kubernetes 1.35 removed all three: the API server builds the `get` table, so any client talking to a 1.35 or later API server sees only `NAME` and `AGE`, and `kubectl` 1.35 or later describes a ServiceAccount with its labels, annotations, `Image pull secrets:` and events. The count they showed had stopped being useful years earlier: since Kubernetes 1.24 the control plane by default creates no long-lived `kubernetes.io/service-account-token` Secret for a new ServiceAccount (unconditionally since 1.27), yet a Pod admitted with automounting allowed still receives a bound, short-lived token under `/var/run/secrets/kubernetes.io/serviceaccount/`. Nothing on the ServiceAccount object tells you whether a workload holds an API credential; the Pod spec does. <!-- exam-version-literal: historical 1.24 1.27 1.35 -->

When a Pod exists, you can confirm which identity it received by reading the Pod spec or by using `kubectl describe`. This is often the fastest first check during an exam troubleshooting question because it tells you whether you are debugging the intended identity or the namespace default. A manifest can look correct in Git while an older ReplicaSet, a stale Pod, or a hand-created debugging Pod is actually running with something different.

```bash
# Check pod's ServiceAccount
kubectl get pod my-pod -o jsonpath='{.spec.serviceAccountName}'
# default

# Or in describe
kubectl describe pod my-pod | grep "Service Account"
```

Pause and predict: if a Pod manifest leaves `serviceAccountName` empty, what should you expect this command to print after admission has accepted the Pod? The useful answer is not only "`default`." The deeper answer is that the value was added server-side, so the identity decision happened even though the field was absent from the file you submitted.

The admission sequence is strict enough that it can stop a bad Pod before scheduling, and it runs only when a Pod is created. First the ServiceAccount admission controller checks whether the Pod names a ServiceAccount. If the field is blank, it writes `default`; if the field is set, it preserves that name. Next it looks the ServiceAccount up in the Pod's own namespace, because ServiceAccounts are namespaced objects and a Pod cannot use a ServiceAccount from a different namespace. A missing ServiceAccount refuses the Pod with a `Forbidden` error whose message contains `error looking up service account <namespace>/<name>`. When the Pod lists no `imagePullSecrets` of its own, admission also copies the ServiceAccount's `imagePullSecrets` into the Pod spec.

After the identity exists, admission evaluates token mounting rules from both the Pod and the ServiceAccount. If mounting is allowed, the admitted Pod spec gains a projected volume named `kube-api-access-` plus five random characters, mounted read-only at `/var/run/secrets/kubernetes.io/serviceaccount` in every container and init container that does not already mount something at that path. The volume has three sources: a `serviceAccountToken` with `path: token` and `expirationSeconds: 3607`, the `ca.crt` key of the namespace's `kube-root-ca.crt` ConfigMap, and a Downward API file named `namespace`. This is why ServiceAccount bugs can appear as admission errors, scheduling-time surprises, or application-level API failures depending on where the chain breaks. The identity name, the mounted credential, and the authorization rules are separate checks.

The employee badge analogy is useful if you keep it precise. A ServiceAccount is like an employee record that says "this workload is the inventory reader," not a master key for the whole building. The projected token is the badge printed for the current shift, and RBAC is the access-control system on each door. The default badge may get you into the lobby, but it should not open the server room unless someone deliberately bound permissions to it.

## Creating and Assigning Purpose-Built Identities

Least privilege starts with naming the identity that a workload should use. If every Pod runs as `default`, audit output cannot distinguish the web frontend from the migration job, and a later RoleBinding to `default` expands access for every workload that forgot to opt out. A purpose-built ServiceAccount makes intent visible in manifests, RBAC subjects, audit logs, and incident response notes. The name should describe the application role, not the developer who created it.

The imperative command is appropriate for quick exam tasks, temporary lab environments, and focused troubleshooting. It creates the object immediately and lets you move on to the Pod or Deployment manifest that consumes it. In long-lived environments, the same identity should still be represented declaratively in version control, because RBAC and workload identity are security-relevant configuration rather than disposable cluster state.

```bash
# Create ServiceAccount
kubectl create serviceaccount my-app-sa

# In specific namespace
kubectl create sa my-app-sa -n my-namespace
```

The short resource name `sa` is a Kubernetes resource alias, not a shell alias, so it remains runnable in non-interactive shells. For clarity in teaching material, it is still worth knowing both forms because the CKAD exam and official examples often use abbreviated resource names. The important rule is that the binary remains `kubectl`; do not rely on a shell function or local alias to make copied examples work.

Declarative identity is intentionally small. A ServiceAccount object does not contain permission rules by itself, and it should not be treated as a place to hide credentials. Its main job is to provide a namespaced subject that Pods can reference and RBAC can bind. The metadata block is therefore the part that matters most: name it clearly, put it in the same namespace as the workload, and keep ownership labels consistent with the rest of the application.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: my-app-sa
  namespace: default
```

Assigning a Pod to an identity is done with `spec.serviceAccountName`. The field lives at the Pod spec level, not inside a container, because all containers in a Pod share the same Kubernetes identity. Sidecars, init containers, and the main application container all see the same projected ServiceAccount volume unless individual volume mounts or automount settings prevent access. That shared identity is a reason to avoid putting unrelated processes into the same Pod. The examples in this module use the `curlimages/curl:8.23.0` image because it ships `curl` and a BusyBox shell, which is all an in-cluster API call needs; that tag is a curl release, not a Kubernetes version.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: my-pod
spec:
  serviceAccountName: my-app-sa    # Use this ServiceAccount
  containers:
  - name: app
    image: curlimages/curl:8.23.0
    command: ["sleep", "3600"]
```

With Deployments, DaemonSets, StatefulSets, Jobs, and CronJobs, the ServiceAccount belongs in the Pod template. Putting `serviceAccountName` on the controller object itself will not work because the controller is not the process that needs the runtime identity. Deployments, DaemonSets, StatefulSets and Jobs stamp out Pods from `spec.template`, so the identity goes in `spec.template.spec`; a CronJob creates Jobs from `spec.jobTemplate`, so its path is `spec.jobTemplate.spec.template.spec.serviceAccountName`, and a change there affects only the Jobs it creates later. When you change the field on a Deployment, expect a new ReplicaSet and a rollout because the Pod template changed. A Job is different: its Pod template cannot be changed after creation, so the API server refuses the edit, and you replace the Job with a corrected one. Under exam time pressure, `kubectl set serviceaccount deployment/my-app my-app-sa` edits a Deployment's template field for you.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: my-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: my-app
  template:
    metadata:
      labels:
        app: my-app
    spec:
      serviceAccountName: my-app-sa    # Pod template uses this SA
      containers:
      - name: app
        image: curlimages/curl:8.23.0
        command: ["sleep", "3600"]
```

Before running this, what output do you expect from `kubectl get pod my-pod -o jsonpath='{.spec.serviceAccountName}'` after the Pod above is admitted? If you expect `my-app-sa`, you are tracking the admission path correctly. If the command prints `default`, inspect whether you applied the manifest you think you applied, whether the Pod was recreated after editing the Deployment template, and whether the ServiceAccount name exists in the same namespace.

There is a subtle operational rule here: you cannot change the ServiceAccount of an existing Pod. `spec.serviceAccountName` is not one of the few Pod spec fields an update may change, so the API server refuses the edit, and controllers recreate Pods from templates anyway. In practice, you update the Deployment, StatefulSet or CronJob template (or replace a Job, whose template is fixed once created), let the controller create new Pods, and then verify the new Pods rather than the old ones. This avoids a common exam trap where the manifest is fixed but the observed Pod is still from the old template.

ServiceAccount names also become part of audit trails. Kubernetes authentication identifies a ServiceAccount as a username like `system:serviceaccount:namespace:name`, in the groups `system:serviceaccounts` and `system:serviceaccounts:namespace`, and authorization checks use that subject. When audit logs show that `system:serviceaccount:payments:invoice-reader` listed ConfigMaps, the name gives you a starting hypothesis. When the subject is only `system:serviceaccount:payments:default`, you first have to discover which workload was actually behind the call.

## Token Projection and API Calls from Inside a Pod

Naming an identity is only the first half of authentication. A process must present proof of that identity when it calls the API server, and Kubernetes supplies that proof through the projected volume that admission added. The kubelet populates it under `/var/run/secrets/kubernetes.io/serviceaccount/` inside each container. Client libraries know this path, which is why in-cluster clients can usually discover the API server and authenticate without a manually written kubeconfig file.

The mounted directory contains three useful files, one per projected source. The token is a JSON Web Token used in the HTTP `Authorization: Bearer` header. The CA certificate lets the client verify that `https://kubernetes.default.svc` is really the cluster API server. The namespace file tells the application which namespace it is running in, which helps client libraries and small scripts avoid hard-coded namespace values.

```bash
# View mounted token files
kubectl exec my-pod -- ls /var/run/secrets/kubernetes.io/serviceaccount/
# ca.crt
# namespace
# token

# Read the namespace file (never print the token itself into a terminal log)
kubectl exec my-pod -- cat /var/run/secrets/kubernetes.io/serviceaccount/namespace
```

| File | Purpose |
|------|---------|
| `token` | JWT token for API authentication |
| `ca.crt` | CA certificate to verify API server |
| `namespace` | Pod's namespace |

The table looks simple, but each file answers a different question. The token answers "who is calling?" The CA certificate answers "am I talking to the real API server?" The namespace file answers "where am I running?" Losing any one of those pieces changes the failure mode. A request without the token is treated as anonymous, a missing CA produces TLS verification errors, and a missing namespace often causes clients to call the wrong path or require an explicit namespace argument.

A ServiceAccount token is a JWT, so it has a header, a payload, and a signature. The payload holds standard claims: `iss` (the issuer, `https://kubernetes.default.svc.cluster.local` on a kubeadm or kind cluster), `sub` (the `system:serviceaccount:<namespace>:<name>` username), `aud` (the audiences that may accept it, by default the API server's own), `iat`, `nbf`, `exp`, and a unique `jti`. A private `kubernetes.io` claim names the `namespace`, the `serviceaccount`, and the object the token is bound to; for a Pod's token that is the `pod` with its name and UID, plus the `node` it runs on. The signature lets the API server detect tampering, which means editing the token text inside a container does not upgrade privileges. If an attacker changes a claim from one ServiceAccount name to another, the signature check fails and authentication is rejected before RBAC is even evaluated.

Modern Kubernetes tokens are bound and short lived. Because the token is bound to the Pod, it stops authenticating once that Pod is deleted, even before it expires. The kubelet requests the token through the TokenRequest API with the `3607` seconds that admission wrote into the volume. The API server's TokenRequest response reports an expiration time `3607` seconds away, and the kubelet uses that time to replace the file once the token is older than 80% of it, or older than 24 hours. One detail surprises people who decode the default token: by default the API server sets the JWT's own `exp` claim a year away for exactly this kind of request (bound to a Pod, exactly `3607` seconds, API server audience only) and records the requested hour in a `warnafter` claim. `warnafter` is a stale-use threshold, not an expiry: a request with the token after `warnafter` still authenticates, as long as `exp` has not passed and the bound Pod still exists, but the API server adds an `authentication.k8s.io/stale-token` audit annotation and counts it as stale. The extension exists so clients that never reload the file keep working while operators find them; the API server option `--service-account-extend-token-expiration=false` turns it off, and then `exp` is the hour. Well-written Kubernetes clients reread the token or let the official client library manage rotation, and a script that reads the token once at startup is exactly what the stale-token signal exposes.

When a workload actually needs to call the API server without a client library, the required HTTP pieces are visible. The script reads the token, uses the CA certificate for TLS verification, reads its namespace, and sends the token as a bearer credential. This is not the preferred pattern for complex applications, but it is an excellent debugging model because it shows exactly what in-cluster authentication depends on.

```bash
# Inside a pod, query the API
SA_DIR=/var/run/secrets/kubernetes.io/serviceaccount
NAMESPACE=$(cat "$SA_DIR/namespace")

# List pods in current namespace; --fail-with-body prints the API error and exits non-zero on 4xx
curl -sS --fail-with-body --max-time 15 --cacert "$SA_DIR/ca.crt" \
  -H "Authorization: Bearer $(cat "$SA_DIR/token")" \
  "https://kubernetes.default.svc/api/v1/namespaces/$NAMESPACE/pods"
```

If that request returns `401 Unauthorized`, the API server could not authenticate the token it was sent: it is expired, bound to a Pod that no longer exists, signed by a key the API server does not trust, or minted for a different audience. A request that carries a bearer token never falls back to anonymous access, so a rejected token always means 401. If it returns `403 Forbidden`, the request was attributed to a subject and authorization denied the verb or resource, so read which subject the message names. When it names your ServiceAccount, the token worked and RBAC said no. When it names `system:anonymous`, no token was sent at all: with anonymous authentication enabled, as it is on kubeadm and kind clusters, a credential-free request is processed as that user and denied, which points back to the token mount, not to RBAC. This distinction is central to ServiceAccount debugging: "cannot authenticate" and "not authorized" are different failures. The former points to token projection, automount settings, request audience, or TLS setup; the latter points to Role, ClusterRole, RoleBinding, and ClusterRoleBinding objects.

For manual testing from your workstation, `kubectl create token` talks to the TokenRequest API and asks the API server to issue a short-lived token for a ServiceAccount. Without `--duration` the TokenRequest defaults to one hour. A requested duration under ten minutes is rejected as invalid, and one longer than the API server's `--service-account-max-token-expiration` (when an administrator set it, the API server accepts only a value of at least one hour) is shortened to that maximum with a warning. `--audience` requests a token for another recipient, and `--bound-object-kind` with `--bound-object-name` binds the token to a `Pod`, `Secret` or `Node`, so it stops working when that object is deleted. The command does not recreate the old automatic Secret behavior. It is useful when testing an external integration or reproducing an authorization problem with `curl`, but it should not become a hidden credential distribution system. If an external system needs long-term cluster access, design that integration deliberately instead of copying tokens into ad hoc files.

```bash
# Create short-lived token (one hour by default)
kubectl create token my-app-sa

# Create token with duration (minimum 10m)
kubectl create token my-app-sa --duration=1h

# Token that stops working when the Pod my-pod is deleted
kubectl create token my-app-sa --bound-object-kind Pod --bound-object-name my-pod
```

The full identity path is easiest to remember as a sequence rather than as disconnected features. Create or select a ServiceAccount, assign it to a Pod template, let token projection place credentials in the container, and then let the workload present that credential to the API server. The API server authenticates the token and then asks authorization whether the subject can perform the requested action.

```mermaid
flowchart TD
    classDef default fill:#f9f9f9,color:#111,stroke:#333,stroke-width:2px;
    A["1. Create ServiceAccount\n<code>kubectl create serviceaccount my-app-sa</code>"] --> B["2. Assign to Pod\n<code>spec:</code>\n<code>  serviceAccountName: my-app-sa</code>"]
    B --> C["3. Token Mounted Automatically\n<code>/var/run/secrets/kubernetes.io/serviceaccount/</code>\n<code>├── token     ← JWT token</code>\n<code>├── ca.crt    ← API CA cert</code>\n<code>└── namespace ← Pod namespace</code>"]
    C --> D["4. Pod Uses Token for API Access\n<code>curl -H #quot;Authorization: Bearer $(cat /var/run/...)#quot;</code>\n<code>https://kubernetes/api/v1/...</code>"]
```

Notice that the diagram does not include permission creation. That absence is deliberate. A token proves identity, but it does not grant the right to list Pods, read Secrets, or patch Deployments. Permissions are separate authorization rules, and keeping that separation clear will save time when you face a `403 Forbidden` response during the CKAD exam.

## Disabling Automount and Choosing Token Lifetimes

The secure default for many applications is no Kubernetes API credential at all. A static web server, a worker that only talks to a database, or an application that receives configuration through environment variables may not need to call the API server. If such a workload receives a token anyway, every application vulnerability has a second consequence: a reader or attacker who reaches the container filesystem can also try to use the cluster credential.

Kubernetes gives you two places to disable automatic token mounting. The ServiceAccount-level field sets the default for Pods that use that ServiceAccount, and the Pod-level field overrides it: admission reads the Pod's `automountServiceAccountToken` first and consults the ServiceAccount's field only when the Pod leaves it unset. A Pod with `automountServiceAccountToken: true` therefore gets the admission-injected token even when its ServiceAccount says `false`, and a Pod with `false` gets no injected `kube-api-access-` volume whatever the ServiceAccount says. The setting governs only that injection: a `serviceAccountToken` source the Pod declares in its own projected volume is still mounted, so an API-free workload also needs no such volume. The Pod field is also the easiest one to spot while reviewing a manifest, so use it when the workload should be visibly isolated from API credentials.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: no-api-access
spec:
  automountServiceAccountToken: false    # Don't mount token
  containers:
  - name: app
    image: curlimages/curl:8.23.0
    command: ["sleep", "3600"]
```

The ServiceAccount setting is useful when you want a named identity but still want token mounting to be opt-in. That sounds unusual until you consider controllers, webhook sidecars, or policy-constrained namespaces where identity labels and ownership conventions matter even for workloads that should not call the API. A restricted ServiceAccount can express "this workload belongs to this application" while still refusing the default credential mount, and any Pod that truly needs the token must then say so explicitly.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: restricted-sa
automountServiceAccountToken: false    # Default for pods using this SA
```

Choose the Pod-level setting when reviewing a single workload and the ServiceAccount-level setting when defining an application identity used by many Pods. If a Deployment has mixed containers and only one sidecar needs the API, do not assume a shared Pod identity is harmless. Because all containers in a Pod share the same ServiceAccount token volume unless you design custom mounts, an unrelated container can become part of the trust boundary.

Modern bound tokens also let you request specific audiences and lifetimes. An audience constrains who should accept the token. A token meant for the Kubernetes API server should not automatically be accepted by an external secrets system, and a token meant for an external integration is refused by the API server with a 401, because its audience is not one of the API server's. Audience binding turns the token from a general badge into a badge printed for a particular desk. The manifest below is an illustration, not a lab step: `my-audience` stands for the identifier your real recipient expects, and the Pod needs the `my-app-sa` ServiceAccount to exist first. It sets `automountServiceAccountToken: false` so that the only token in the Pod is the one it asks for; without that line, admission would also inject the API-server token at the standard path, and the application would hold both.

```yaml
# Request token with specific audience
apiVersion: v1
kind: Pod
metadata:
  name: my-pod
spec:
  serviceAccountName: my-app-sa
  automountServiceAccountToken: false   # no admission-injected API token; the explicit projection below still mounts
  containers:
  - name: app
    image: curlimages/curl:8.23.0
    command: ["sleep", "3600"]
    volumeMounts:
    - name: token
      mountPath: /var/run/secrets/tokens
  volumes:
  - name: token
    projected:
      sources:
      - serviceAccountToken:
          path: token
          expirationSeconds: 3600    # 1 hour; at least 600, defaults to 3600 when omitted
          audience: my-audience
```

This projected volume is different from the default mount path, so an application must be configured to read the token from the custom location. That is useful when a sidecar or helper process needs a token for a particular audience while the main application should not use the default client-library path. The kubelet refreshes this file with the same 80% rule, and because its audience is not the API server's, the API server does not extend its expiry: `exp` really is one hour away. The more specific the mount, audience, and lifetime are, the smaller the blast radius if that particular file is exposed.

### Legacy Token Secrets

Before Kubernetes 1.24, the control plane created a long-lived token Secret of type `kubernetes.io/service-account-token` for every ServiceAccount and listed it in the ServiceAccount's `secrets` field. Those tokens never expire, are bound to no Pod, and remained valid until someone deleted the Secret or rotated the signing key, so a copied Secret was a durable credential. Kubernetes 1.24 stopped generating them by default, through the `LegacyServiceAccountTokenNoAutoGeneration` feature gate, which a cluster could still switch off through 1.26 (the gate reached GA in 1.26 but was locked on only in 1.27). Later releases first labelled each use of a remaining auto-generated token with `kubernetes.io/legacy-token-last-used`, then started cleaning up the unused ones. Because of that gate, a Secret's age alone does not tell you whether the control plane generated it. <!-- exam-version-literal: historical 1.24 1.26 1.27 -->

The cleaner treats a token Secret as auto-generated when the ServiceAccount's `secrets` field lists it; it does not know how the Secret was really created. Such a Secret that is unused for a year (the default period) and not mounted by any Pod is labelled `kubernetes.io/legacy-token-invalid-since`, and the API server then refuses it; after another unused year the Secret is deleted. A manually created Secret is different: if you create a Secret of type `kubernetes.io/service-account-token` with the annotation `kubernetes.io/service-account.name: <name>`, the token controller still fills in a `token` with no expiry, plus `ca.crt` and `namespace`. The cleaner skips it as long as the ServiceAccount's `secrets` field does not list it, so it stays valid until someone deletes the Secret, the signing key changes, or its ServiceAccount is deleted (the token controller then deletes the Secret too). Do not create one for new workloads; it revives exactly the long-lived bearer credential the bound token model removed.

```yaml
# Legacy pattern to recognise in audits, not to create: a manually requested,
# non-expiring ServiceAccount token. The token controller fills in data.token.
apiVersion: v1
kind: Secret
metadata:
  name: build-robot-token
  annotations:
    kubernetes.io/service-account.name: build-robot
type: kubernetes.io/service-account-token
```

For workstation debugging, `kubectl create token` is the current approach. It calls the TokenRequest API and returns a short-lived bearer token. It is not a substitute for designing external identity, but it is the right tool when you need to reproduce an authorization problem with `curl` from outside the Pod.

```bash
# Current debugging approach (TokenRequest API — short-lived token)
kubectl create token my-app-sa

# Optional expiration for manual tests
kubectl create token my-app-sa --duration=1h
```

Using `kubectl create token` as a replacement for old persistent token Secrets is the bad habit—not the command itself. It is a debugging and integration tool, not a reason to paste bearer tokens into configuration repositories. If a human asks for a ServiceAccount token that never expires, your design review should pause and ask what system is going to store, rotate, scope, and audit that credential.

> **Token feature snapshot — as of 2026-12, for Kubernetes 1.37.** Feature stages change between minors; check the feature-gate reference for your cluster's version before relying on a row. <!-- exam-version-literal: example 1.37 -->

| Behaviour | State | Feature gate |
|---|---|---|
| Projected, Pod-bound token volume added at admission | Stable since 1.22 <!-- exam-version-literal: historical 1.22 --> | `BoundServiceAccountTokenVolume` (removed) |
| No token Secret generated for new ServiceAccounts | Default since 1.24, stable since 1.26, locked on since 1.27 <!-- exam-version-literal: historical 1.24 1.26 1.27 --> | `LegacyServiceAccountTokenNoAutoGeneration` (removed) |
| Use of auto-generated token Secrets labelled, unused ones invalidated then deleted | Tracking stable since 1.28, clean-up stable since 1.30 <!-- exam-version-literal: historical 1.28 1.30 --> | `LegacyServiceAccountTokenTracking`, `LegacyServiceAccountTokenCleanUp` (removed) |
| `jti` claim, and node name and UID in Pod-bound tokens | Stable since 1.32, always on <!-- exam-version-literal: historical 1.32 --> | `ServiceAccountTokenJTI`, `ServiceAccountTokenPodNodeInfo` |
| Tokens bound to a Node object | Stable since 1.33, always on <!-- exam-version-literal: historical 1.33 --> | `ServiceAccountTokenNodeBinding` |
| `kubectl auth whoami` and the SelfSubjectReview API | Stable since 1.28 <!-- exam-version-literal: historical 1.28 --> | none |
| Kubelet image credential provider plugins receive the Pod's ServiceAccount token | Beta since 1.34, on by default <!-- exam-version-literal: historical 1.34 --> | `KubeletServiceAccountTokenForCredentialProviders` |
| No `SECRETS` column in `kubectl get serviceaccount`, no `Tokens:` line in `describe` | Since 1.35 <!-- exam-version-literal: historical 1.35 --> | none |
| Tokens bound to admission webhook configurations | Alpha since 1.37, off by default <!-- exam-version-literal: historical 1.37 --> | `APIServerWebhookAuthenticationToken` |

**Kubernetes 1.38 upgrade** — Remove `ServiceAccountTokenPodNodeInfo` from `--feature-gates` before upgrading. [The gate is gone](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L1409). A token bound to a scheduled Pod still includes the node name and, when available, the node UID. <!-- exam-version-literal: example 1.38 -->

Which approach would you choose here and why: a batch Job needs to list ConfigMaps in its own namespace for two minutes at startup, while a web frontend in the same namespace never calls the API? A strong answer creates a custom ServiceAccount for the Job, binds only the required read permission, and disables token automounting for the frontend. Sharing `default` between them solves the YAML quickly and creates a broader identity than either workload needs.

Token lifetime does not replace RBAC. A short-lived token with broad permissions can still cause damage during its valid window, and a narrowly scoped token with an unnecessary audience can still be accepted by more systems than intended. Treat lifetime, audience, object binding, automount settings, and RBAC as independent layers. Each layer should answer one question: how long is this credential valid, who should accept it, what object owns it, where is it mounted, and what can it do?

## RBAC Debugging: Identity Is Not Authorization

The most important ServiceAccount debugging sentence is this: authentication tells Kubernetes who is calling, and authorization decides what the caller may do. A Pod can have the correct ServiceAccount, a valid projected token, and a healthy network path to the API server, yet still receive `403 Forbidden` because no RoleBinding grants the requested verb on the requested resource. When a workload says "the API is broken," read the error carefully before changing identity settings.

RBAC subjects refer to ServiceAccounts by name and namespace. A RoleBinding in the application namespace can bind a Role to `system:serviceaccount:that-namespace:that-name` through a structured subject entry. A ClusterRoleBinding can grant cluster-wide or cross-namespace permissions, which is sometimes necessary for controllers but too broad for ordinary application Pods. For CKAD-level application design, prefer a Role and RoleBinding in the namespace unless the requirement truly crosses namespace boundaries.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: default
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader-to-my-app
  namespace: default
subjects:
- kind: ServiceAccount
  name: my-app-sa
  namespace: default
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

That manifest grants only three verbs on only the core `pods` resource in the `default` namespace. It does not grant access to Secrets, Deployments, Nodes, or Pods in another namespace. It also does not grant the permission to update Pods, which means a workload that later tries to patch labels will still fail. This is good least-privilege behavior, not a sign that the binding is broken. The same objects can be created imperatively with `kubectl create role pod-reader --verb=get,list,watch --resource=pods` and `kubectl create rolebinding pod-reader-to-my-app --role=pod-reader --serviceaccount=default:my-app-sa`.

You can test authorization from outside the Pod with impersonation. `kubectl auth can-i` can ask whether a named ServiceAccount subject may perform a verb on a resource in a namespace, and `kubectl auth whoami` with the same `--as` flag shows the username and groups the API server resolves for it. This is faster than repeatedly deploying a container and reading application logs, and it makes the subject explicit. `can-i` prints `yes` or `no` and exits non-zero for `no`, so wrap a check you expect to fail in an `if` when your shell stops on errors. When the answer is "no," inspect RoleBinding subjects and Role rules before touching token projection.

```bash
kubectl auth whoami --as=system:serviceaccount:default:my-app-sa

kubectl auth can-i list pods \
  --as=system:serviceaccount:default:my-app-sa \
  -n default

kubectl auth can-i get secrets \
  --as=system:serviceaccount:default:my-app-sa \
  -n default
```

In-cluster debugging follows the same split. First verify identity with the Pod spec: does `spec.serviceAccountName` match the intended ServiceAccount? Next verify the token files: does the container have the expected projected volume and token path? Then verify authorization: can the subject perform the verb on the resource? The order matters because changing RBAC cannot fix a missing token, and changing token mounts cannot fix a missing RoleBinding.

SelfSubjectAccessReview is another useful concept because it lets an authenticated client ask the API server whether it can perform an action. Application frameworks may use this pattern when they need to enable or disable features based on permissions. For a learner, the key idea is that the check runs as the current user or ServiceAccount. It is not a magic bypass; it simply asks the authorization layer to explain a yes-or-no decision for the caller's current identity. Its sibling, SelfSubjectReview, answers "who am I?" for the caller, and it is the API behind `kubectl auth whoami`.

```yaml
apiVersion: authorization.k8s.io/v1
kind: SelfSubjectAccessReview
spec:
  resourceAttributes:
    namespace: default
    verb: list
    resource: pods
```

Hypothetical scenario: a controller starts successfully after you assign `my-app-sa`, but its logs show `forbidden: User "system:serviceaccount:default:my-app-sa" cannot list resource "pods" in API group "" in the namespace "default"`. The ServiceAccount assignment worked, because the API server names that exact subject in the error. The fix is not another token or another Pod restart; the fix is an RBAC rule and binding that grant the specific verb and resource.

The reverse problem also happens. A workload may have a RoleBinding but still fail because it presents an expired token or a custom audience token to the wrong recipient (a 401), or sends no token at all because automounting was disabled (a 403 that names `system:anonymous`, not the ServiceAccount). In that case, adding broader RBAC only widens the blast radius without fixing the credential. Good debugging keeps the layers separate: identity name, token availability, token validity, audience, and RBAC authorization.

ServiceAccounts also interact with namespace boundaries. A RoleBinding lives in one namespace and grants permissions within that namespace, but its subject can reference a ServiceAccount from another namespace. That cross-namespace subject reference is legal, but it should be rare in application design because it makes ownership harder to reason about. For CKAD tasks, keep the ServiceAccount, Role, RoleBinding, and workload in the same namespace unless the prompt explicitly says otherwise.

## Auditing Existing Namespace Posture

Designing a new ServiceAccount is cleaner than auditing an old namespace, because a new design can begin with least privilege. Existing namespaces have history: temporary Jobs, abandoned RoleBindings, controller migrations, and Pods that quietly fell back to `default`. A useful audit therefore starts by separating inventory from judgment. First list what identities exist and which workloads reference them. Only after that inventory is clear should you decide which identities need RBAC, which need no token, and which should be deleted after workload owners confirm they are unused.

The first inventory question is simple: which ServiceAccounts exist in the namespace, and do their names map to real workload roles? Names like `web`, `worker`, `backup-reader`, or `metrics-scraper` give reviewers useful clues. Names like `test`, `new-sa`, or `admin-sa` are risk signals because they do not explain the workload or permission boundary. You are not proving insecurity from the name alone, but unclear names increase the chance that broad permissions will survive because nobody wants to break an unknown dependency.

The second inventory question is which Pods actually use each identity. A ServiceAccount with no current Pods may still be needed by a CronJob, but an unused identity with powerful bindings deserves a closer look. A Pod using `default` is not automatically vulnerable, yet it is a prompt to ask whether the application intentionally chose the namespace default or merely inherited it through omission. That distinction matters during cleanup because inherited defaults often hide accidental access paths. `kubectl get pods -o custom-columns=NAME:.metadata.name,SA:.spec.serviceAccountName,AUTOMOUNT:.spec.automountServiceAccountToken` puts the identity and the Pod-level automount choice for every Pod on one screen. Treat it as inventory, not proof: `<none>` in the automount column means the ServiceAccount's field decides, so confirm whether a Pod actually holds a token from its stored `spec.volumes` (a `kube-api-access-` volume or an explicit `serviceAccountToken` source) and the container's `volumeMounts`.

Automount posture comes next. For each workload, ask whether the application has a reason to call the Kubernetes API. If the answer is no, the correct audit finding is not "ServiceAccount should have fewer permissions" but "the Pod should not receive a token." Removing the mount is stronger than granting an empty Role because it removes the bearer credential from the filesystem. RBAC still matters, but a missing token is a cleaner control for API-free workloads.

When a workload does need API access, audit the smallest complete path rather than only the Role. The Pod template should name a purpose-built ServiceAccount, the ServiceAccount should be in the expected namespace, the token should be mounted only where needed, and the RoleBinding should bind that subject to the narrow Role. A mismatch at any point weakens the story. For example, a narrow Role bound to `default` is still risky because the subject is shared, while a well-named ServiceAccount with a broad ClusterRoleBinding may be too powerful.

Legacy-token auditing is still relevant on upgraded clusters. No current Kubernetes release creates token Secrets automatically, but auto-generated ones from a cluster's older releases (before 1.24, or 1.24 to 1.26 with `LegacyServiceAccountTokenNoAutoGeneration` disabled) can survive until the cleaner removes them, and a manually created ServiceAccount token Secret never expires and is not cleaned up while its ServiceAccount exists and does not list it. During an audit, run `kubectl get secrets --field-selector type=kubernetes.io/service-account-token` and ask why each one exists, and read its `kubernetes.io/legacy-token-last-used` and `kubernetes.io/legacy-token-invalid-since` labels when they are present. A documented bootstrap integration is one thing; an unexplained long-lived token Secret next to an application namespace is another. <!-- exam-version-literal: historical 1.24 1.26 -->

Projected custom tokens deserve their own check because they often indicate a non-default integration. A Pod that projects a token to `/var/run/secrets/tokens` with a custom audience is probably talking to a specific recipient, such as an external identity or secrets system. The audit question is whether the audience, duration, and mount path match that integration. A token with a vague audience or a mount shared with every container in the Pod can be too permissive even when the RBAC rules are narrow.

Audit findings should be written as testable statements. "Default ServiceAccount is bad" is too vague to act on. "Deployment `frontend` has no Kubernetes API dependency and still receives the default token mount" is actionable because the fix is a Pod-template change. "RoleBinding `read-all` grants `list` on Pods to `system:serviceaccount:default:default`" is actionable because the fix is a named ServiceAccount and a narrower subject. Good findings point to the exact layer that failed.

There is also a positive audit result worth recording: some workloads should keep their ServiceAccount access. Controllers, operators, metrics collectors, and Jobs that inspect Kubernetes resources need API credentials to do their jobs. The audit goal is not to remove every token; it is to make every token explainable. A ServiceAccount is acceptable when its workload, token mount, token audience, and RBAC permissions form a coherent chain that another engineer can verify later.

For CKAD practice, turn the audit into a repeatable checklist. Identify the Pod identity, check whether the token path exists, decide whether the workload needs the API, inspect RoleBinding subjects, and run an authorization check for the exact verb and resource. This sequence is faster than reading every YAML file top to bottom because it follows the same path an API request follows. It also prevents the common mistake of fixing the layer that is easiest to edit rather than the layer that actually failed.

Cleanup needs the same care as creation. Deleting an unused ServiceAccount before deleting or updating the controller that references it causes new Pods to be rejected at admission, because the ServiceAccount admission controller verifies that the named identity exists. A safer cleanup sequence is to update the workload template first, watch the replacement Pods become healthy, confirm no current controller template references the old identity, and only then remove the obsolete ServiceAccount and bindings.

During reviews, pay attention to ownership labels and Git history around ServiceAccount objects. An identity created by a Helm chart, an operator, or a platform add-on may be reconciled by another controller, so manual edits can be reverted or overwritten. That does not mean the access is acceptable; it means the fix belongs in the upstream chart values, operator configuration, or platform policy. ServiceAccounts are security objects, but they are also part of the application's delivery system.

Finally, write audit recommendations in a way that preserves developer intent. If an application owner says the workload calls the API to discover sibling Pods, ask which resource, verb, namespace, and client path are involved. That conversation often turns a vague request for "API access" into a Role with three verbs or a decision to remove the API dependency entirely. The most valuable ServiceAccount review is the one that converts an assumed permission into a stated, testable requirement.

Keep the final audit note close to the workload manifest, because ServiceAccount decisions age quickly when they live only in a ticket comment. A future maintainer should be able to read the Pod template, ServiceAccount, and RoleBinding together and understand why the token exists or why it is deliberately absent.

## Patterns & Anti-Patterns

ServiceAccount design is mostly about reducing ambiguity. A good pattern makes it obvious which workload is calling the API, which namespace owns the identity, which token paths are present, and which RBAC rules explain successful requests. A bad pattern hides those answers behind defaults, shared identities, or broad ClusterRoleBindings. The table below focuses on decisions that change operational behavior rather than style preferences.

| Pattern or Anti-Pattern | When It Appears | Why It Works or Fails | Better Decision |
|---|---|---|---|
| Pattern: one ServiceAccount per application role | A workload has a specific API task, such as reading ConfigMaps or listing Pods | Audit logs, RoleBindings, and incident response all point to the same named identity | Name the ServiceAccount after the workload role and bind only the needed verbs |
| Pattern: disable automount for API-free Pods | Static web servers, simple workers, and apps that receive config without API calls | Removing the token removes one control-plane credential from the container filesystem | Set `automountServiceAccountToken: false` on the Pod or ServiceAccount |
| Pattern: namespace-scoped Role plus RoleBinding | The application only needs resources in its own namespace | The permission boundary follows the application's ownership boundary | Prefer RoleBinding over ClusterRoleBinding unless the requirement crosses namespaces |
| Anti-pattern: binding permissions to `default` | A team wants to make a failing Pod work quickly | Every workload that forgot a ServiceAccount may inherit the new access | Create a named ServiceAccount and bind that subject instead |
| Anti-pattern: using `kubectl create token` as a secret factory | An external script asks for a bearer token and no rotation plan exists | Short-lived tokens become copied credentials with unclear storage and renewal behavior | Use TokenRequest deliberately or integrate with an identity provider designed for that system |
| Anti-pattern: treating `403 Forbidden` as a token problem | The Pod has a token but lacks the requested RBAC rule | Recreating Pods or tokens does not change authorization | Use `kubectl auth can-i` and inspect RoleBinding subjects and Role rules |
| Anti-pattern: sharing a Pod identity across unrelated containers | A sidecar needs API access but the main app does not | All containers can often reach the same mounted token path | Split workloads or mount a specific projected token only where it is needed |
| Anti-pattern: creating `kubernetes.io/service-account-token` Secrets for new integrations | Someone wants a token that "just keeps working" | The token never expires, is bound to no Pod, and the legacy cleaner skips it while the ServiceAccount does not list it | Use short-lived TokenRequest tokens with a renewal path, or an external identity integration |

The scaling consideration is reviewability. Small clusters can survive a few confusing ServiceAccount choices because the same person may know every workload. Larger clusters need names, namespaces, labels, and bindings to explain themselves without private memory. A least-privilege ServiceAccount pattern is therefore not only about limiting attackers; it is also about making future debugging cheaper.

## Decision Framework

Start with the application behavior, not with the Kubernetes object. If the process does not call the Kubernetes API, choose no mounted token and document that decision in the Pod spec or ServiceAccount. If the process calls the API only within its own namespace, create a custom ServiceAccount and a namespace RoleBinding. If the process watches cluster-scoped resources or multiple namespaces, slow down and treat the design as controller-level access rather than ordinary application access.

| Question | Choose This | Tradeoff to Accept |
|---|---|---|
| Does the workload never call the Kubernetes API? | Disable token automounting | Some in-cluster client libraries will fail unless reconfigured, which is the intended signal |
| Does it need only namespaced reads? | Custom ServiceAccount plus Role and RoleBinding | More YAML than using `default`, but audit output becomes meaningful |
| Does it need to update resources? | Add only the required update or patch verbs | A mistaken verb can become write access to more objects than the app needs |
| Does an external system need a token? | Use TokenRequest with explicit audience and duration | You must handle renewal and secure storage outside the cluster |
| Does it need cluster-wide visibility? | Consider a controller-style design with careful ClusterRole rules | ClusterRoleBinding increases blast radius and should be reviewed more heavily |

When debugging, read failures through the same framework in reverse. If the Pod cannot find token files, check automount settings and volume projection. If the API server answers 401, check expiration, Pod binding, and audience, and whether the request is aimed at the intended recipient. If the API server names the ServiceAccount (or `system:anonymous`) in a forbidden error, check RBAC, or whether the token was sent at all. If a permission unexpectedly succeeds, search for broader ClusterRoleBindings or bindings to the namespace default.

For CKAD exam speed, memorize a compact path: ServiceAccount object, Pod template reference, token mount, RBAC binding, authorization test. That order prevents random changes. It also matches how Kubernetes processes the request from manifest admission to API call authorization, which means each check either confirms the current layer or points to the next one.

## Did You Know?

- Kubernetes 1.24 stopped creating long-lived ServiceAccount token Secrets by default (unconditionally since 1.27), and Kubernetes 1.35 removed the `SECRETS` column from `kubectl get serviceaccount` and the `Tokens:` line from `kubectl describe sa`, so the ServiceAccount object no longer hints at the projected token a Pod receives when automounting is allowed. <!-- exam-version-literal: historical 1.24 1.27 1.35 -->
- A ServiceAccount username is formatted as `system:serviceaccount:<namespace>:<name>`, and that exact subject string is what you often see in authorization errors and audit events.
- Bound ServiceAccount token volumes have been stable since Kubernetes 1.22, and a decoded default token shows an `exp` about a year away: the API server extends it for compatibility and marks the requested hour with a `warnafter` claim, after which uses still authenticate but are recorded as stale. <!-- exam-version-literal: historical 1.22 -->
- The TokenRequest API supports audiences, which lets one ServiceAccount request a token meant for the Kubernetes API and a separate token meant for a different trusted recipient.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Granting permissions to the `default` ServiceAccount | It is already assigned to Pods, so the first failing workload starts working quickly | Create a named ServiceAccount for the workload and bind permissions only to that subject |
| Forgetting `serviceAccountName` inside a Deployment template | Engineers place the field near the Deployment metadata instead of the Pod spec | Put `serviceAccountName` under `spec.template.spec` and verify new Pods after rollout |
| Editing `serviceAccountName` on a running Pod | Most of a Pod spec looks editable in `kubectl edit` | Change the controller's Pod template (or recreate a naked Pod) and inspect the new Pods |
| Treating a `403 Forbidden` that names your ServiceAccount as a token error | The application says the API call failed, but the exact status and subject are ignored | Read the subject in the message (`system:anonymous` means no token was sent), then test the ServiceAccount with `kubectl auth can-i` |
| Leaving tokens mounted for API-free applications | The default automount behavior is easy to overlook in simple Pods | Set `automountServiceAccountToken: false` on Pods or on restricted ServiceAccounts |
| Reading the ServiceAccount object to decide whether a Pod has a token | Older clusters showed a Secrets count and token names there | Read the Pod's `spec.volumes` for a `kube-api-access-` volume and check the token path in the container |
| Copying short-lived tokens into external configuration | `kubectl create token` feels like a convenient credential generator | Use explicit audience, duration, renewal, and storage design, or use a proper external identity integration |
| Binding a Role in the wrong namespace | RoleBindings grant permissions in their own namespace, not wherever the ServiceAccount lives | Keep workload, ServiceAccount, Role, and RoleBinding together unless cross-namespace access is deliberate |
| Sharing one Pod identity across unrelated containers | Sidecars make it convenient to package processes together | Split trust boundaries or project a specific token only into the container that needs it |

## Quiz

<details><summary>Question 1: Your Deployment has <code>serviceAccountName: report-reader</code> in the top-level Deployment spec, but new Pods still show the <code>default</code> ServiceAccount. What should you inspect and change?</summary>

The field must be under `spec.template.spec`, because the Deployment creates Pods from the Pod template. A top-level field on the Deployment does not assign the runtime identity. Move the field into the template (or run `kubectl set serviceaccount deployment/<name> report-reader`), apply the manifest, and verify the newly created Pods rather than an older Pod from the previous ReplicaSet.

</details>

<details><summary>Question 2: A Pod can read <code>/var/run/secrets/kubernetes.io/serviceaccount/token</code>, but its API call returns <code>403 Forbidden</code> naming <code>system:serviceaccount:default:my-app-sa</code>. What layer is most likely wrong?</summary>

Authentication is working because the API server identified the exact ServiceAccount subject. The likely problem is authorization: the Role, ClusterRole, RoleBinding, or ClusterRoleBinding does not grant the requested verb on the requested resource. Use `kubectl auth can-i --as=system:serviceaccount:default:my-app-sa` with the same verb and namespace to confirm the RBAC decision.

</details>

<details><summary>Question 3: A static NGINX Pod never calls the Kubernetes API, but a security review finds a mounted ServiceAccount token. What design change should you make?</summary>

Disable token automounting for that workload, preferably directly in the Pod template with `automountServiceAccountToken: false` so the decision is visible during review. If several Pods share a restricted identity, setting the field on the ServiceAccount can also establish a safer default, but a Pod that sets the field to `true` overrides it. The goal is to remove an unnecessary control-plane credential from the container filesystem.

</details>

<details><summary>Question 4: A Job needs to list ConfigMaps in its namespace during startup and then exits. Should you bind that permission to the namespace <code>default</code> ServiceAccount?</summary>

No. Create a named ServiceAccount for the Job and bind a Role that grants only the required ConfigMap read verbs in that namespace. Binding `default` makes every Pod that accidentally uses the namespace default a potential holder of the same permission, which weakens both least privilege and audit clarity.

</details>

<details><summary>Question 5: Your external integration asks for a ServiceAccount token that will be stored in a configuration file for months. Why is <code>kubectl create token</code> not a complete design by itself?</summary>

The command creates a short-lived token through the TokenRequest API (one hour by default, never less than ten minutes), so storage and renewal still need a deliberate plan. Copying the output into a long-lived file either breaks when the token expires or, if someone requests a very long duration, recreates the operational risk of old static credentials without giving you rotation or audience review. A better design specifies audience, duration, secure storage, renewal, and the narrow RBAC permissions the integration needs.

</details>

<details><summary>Question 6: A Pod uses a custom projected token with <code>audience: vault</code>, then a script sends that token to <code>https://kubernetes.default.svc</code>. What failure should you expect and why?</summary>

The API server rejects the token with `401 Unauthorized`, because its audience is not one of the API server's audiences. Audience binding limits where a token is accepted, so a token minted for an external system is not a valid Kubernetes API credential, and RBAC is never consulted. Use the default API token for Kubernetes API calls or request a token with the correct audience for the intended recipient.

</details>

<details><summary>Question 7: A RoleBinding exists in namespace <code>tools</code>, but the application Pod and ServiceAccount are in namespace <code>default</code> and the app still cannot list Pods in <code>default</code>. What is the namespace mistake?</summary>

A RoleBinding grants permissions in the namespace where the RoleBinding exists. If the binding is in `tools`, it does not grant namespaced Pod permissions in `default`, even if its subject references a ServiceAccount from `default`. Put the Role and RoleBinding in the namespace whose resources the application needs to access, or use a carefully reviewed ClusterRoleBinding only when cluster-wide access is truly required.

</details>

<details><summary>Question 8: You decode the default token inside a Pod and find an <code>exp</code> claim about a year away. A teammate concludes that projected tokens live for a year. What is wrong with that conclusion?</summary>

Admission asks for a `3607`-second token, and by default the API server sets `exp` a year away for exactly that kind of request (Pod-bound, exactly `3607` seconds, API server audience only) while recording the requested hour in the `warnafter` claim. The kubelet rotates on the hour the TokenRequest response reports, replacing the file after about 80% of it, and the token stops authenticating as soon as the Pod is deleted. `warnafter` is not an expiry: a request after it still authenticates while `exp` and the Pod binding hold, but it is recorded as a stale-token use, which exposes clients that never reload the file. A token that misses any of the three conditions, such as one with a custom audience or a `kubectl create token` request that is not bound to a Pod, gets no extension.

</details>

## Hands-On Exercise

Exercise scenario: give a Pod a purpose-built ServiceAccount and read what admission wrote into its spec, inspect the three projected files, decode the token's claims inside the container without printing the token, watch an in-Pod API call get refused and then allowed after a least-privilege grant, confirm the same decisions with impersonation from outside, and run a second Pod that receives no token at all. Everything happens inside a kind cluster that this exercise creates and deletes.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Success Criteria

- [ ] Implement a custom ServiceAccount, assign it to a Pod, and read the admitted `serviceAccountName` and `kube-api-access-` volume from the stored Pod.
- [ ] Map the `token`, `ca.crt`, and `namespace` files to authentication, TLS verification, and namespace discovery.
- [ ] Explain the decoded `aud`, `exp`, `warnafter`, and Pod-binding claims of the default token.
- [ ] Debug an in-cluster API failure by separating authentication from authorization, then fix it with a namespace-scoped Role and RoleBinding.
- [ ] Prove with `kubectl auth can-i` that the ServiceAccount may list Pods and may not read Secrets.
- [ ] Prove that an API-free Pod has no token file, from both its spec and its filesystem.
- [ ] Remove the lab cluster and its run directory with the ownership-checked cleanup.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `sa-lab` namespace and waits until the ServiceAccount controller has created its `default` ServiceAccount, because a Pod that falls back to `default` is refused until it exists. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines `salab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. Every lab Pod uses the `curlimages/curl:8.23.0` image pinned by its Docker Hub index digest, because it is small, runs as a non-root user, and ships `curl` and the BusyBox tools (`sh`, `cut`, `tr`, `base64`, `sed`, `grep`, `date`) the tasks run inside the container; that tag is a curl release, not a Kubernetes version.

```bash
salab() {
  command kubectl --kubeconfig "${SALAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SALAB_DIR/cache" \
    --context "kind-${SALAB_CLUSTER:?run the Setup block first}" "$@"
}
salab_must_fail() {  # usage: salab_must_fail '<text the error must contain>' <command...>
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
salab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SALAB_CREATED:-} || -n ${SALAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SALAB_CLUSTER:-unknown}'; run salab_cleanup first." >&2; false
elif [[ -z $salab_minor || $salab_minor -lt 36 || $salab_minor -gt 38 ]]; then
  echo "kubectl client minor '${salab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! salab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif [[ $salab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${salab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2; false
elif ! SALAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SALAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SALAB_DOCKER_ID; false
else
  SALAB_DIR=$(mktemp -d /tmp/ckad-salab.XXXXXXXX) &&
    SALAB_CLUSTER=ckad-salab-$(printf %s "${SALAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SALAB_DOCKER_ID" > "$SALAB_DIR/docker-id" &&
    printf 'SALAB_DIR=%s\nSALAB_CLUSTER=%s\nSALAB_DOCKER_ID=%s\n' "$SALAB_DIR" "$SALAB_CLUSTER" "$SALAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SALAB_CLUSTER" \
      --kubeconfig "$SALAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SALAB_CREATED=true &&
    salab create namespace sa-lab &&
    salab wait --namespace sa-lab --for=create serviceaccount/default --timeout=60s &&
    salab version
fi
```

Continue only when the block printed the `SALAB_DIR=...`, `SALAB_CLUSTER=...` and `SALAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/sa-lab created` and `serviceaccount/default condition met` appeared, and `salab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$SALAB_DIR/docker-id"); rm -f "$SALAB_DIR/docker-id" && rmdir "$SALAB_DIR" && unset SALAB_DIR SALAB_CLUSTER SALAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SALAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SALAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `SALAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SALAB_DIR/kubeconfig"; kept_id=$(<"$SALAB_DIR/docker-id"); rm -f "$SALAB_DIR/docker-id" && rmdir "$SALAB_DIR" && unset SALAB_DIR SALAB_CLUSTER SALAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SALAB_DIR/docker-id"; false; }`.

`salab` refuses to run when `SALAB_DIR` or `SALAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `SALAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster. The single kind node is named `<cluster name>-control-plane`, and kind removes the control-plane scheduling taint from a one-node cluster, so lab Pods run on it.

### Task 1: Assign a ServiceAccount and Read What Admission Wrote

Create the ServiceAccount `dojo-reader` and a Pod `sa-reader` that names it. Before running the block, predict the name of the volume admission adds and the `expirationSeconds` of its token source.

```bash
salab create serviceaccount dojo-reader --namespace sa-lab &&
  salab apply --namespace sa-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: sa-reader
spec:
  serviceAccountName: dojo-reader
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: curlimages/curl:8.23.0@sha256:3fb7e13e5d179a845c97d78204f3f1064d1907037f26a3ebf91710571151fd93
    command: ['sleep', '3600']
EOF
salab wait --namespace sa-lab --for=condition=Ready pod/sa-reader --timeout=180s &&
  salab get pod sa-reader --namespace sa-lab -o jsonpath='{.spec.serviceAccountName}{"\n"}{range .spec.volumes[*]}{.name}{" "}{.projected.sources[0].serviceAccountToken.expirationSeconds}{" "}{.projected.sources[1].configMap.name}{" "}{.projected.sources[2].downwardAPI.items[0].fieldRef.fieldPath}{"\n"}{end}{.spec.containers[0].volumeMounts[0].mountPath}{"\n"}' &&
  salab get serviceaccounts --namespace sa-lab
```

Expected results: `serviceaccount/dojo-reader created`, `pod/sa-reader created`, and `pod/sa-reader condition met` once the image is pulled. The stored Pod then prints three lines:

```text
dojo-reader
kube-api-access-<5 random characters> 3607 kube-root-ca.crt metadata.namespace
/var/run/secrets/kubernetes.io/serviceaccount
```

You wrote none of the volume: admission added it, with a token source of `3607` seconds, the namespace's `kube-root-ca.crt` ConfigMap, and a Downward API file from `metadata.namespace`. The ServiceAccount list shows `default` and `dojo-reader` under the columns `NAME` and `AGE` only. If the `wait` times out, read `salab describe pod sa-reader --namespace sa-lab` for an image pull or scheduling problem before going on.

- [ ] Predicted the `kube-api-access-` prefix and the `3607` before reading them.
- [ ] Explained why the ServiceAccount list says nothing about the token the Pod received.

### Task 2: Inspect the Projected Files

List the projected directory and read the namespace file. Do not print the token: anyone who reads it from your terminal history could use it until it expires.

```bash
salab exec sa-reader --namespace sa-lab -- timeout 20 ls /var/run/secrets/kubernetes.io/serviceaccount/ &&
  salab exec sa-reader --namespace sa-lab -- timeout 20 cat /var/run/secrets/kubernetes.io/serviceaccount/namespace
```

Expected results: `ls` prints `ca.crt`, `namespace` and `token` (the kubelet's timestamped data directory and `..data` link start with a dot, so plain `ls` hides them), and `cat` prints `sa-lab`. Every command run inside a lab container goes through BusyBox `timeout` (or `curl --max-time`), so a stuck command ends with a non-zero status instead of hanging the exercise; the second command runs only when the first succeeded.

- [ ] Named which file proves identity, which protects TLS, and which avoids a hard-coded namespace.

### Task 3: Decode the Token's Claims Inside the Container

Decode the token's payload inside the container and print only its claim names, its audience, and how far away `exp` and `warnafter` are. The signature never leaves the file. Predict how many days away `exp` is before you run the block.

```bash
salab exec sa-reader --namespace sa-lab -- timeout 20 sh -c '
  f=/var/run/secrets/kubernetes.io/serviceaccount/token
  p=$(cut -d. -f2 "$f" | tr "_-" "/+") || exit 1
  while [ $(( ${#p} % 4 )) -ne 0 ]; do p="$p="; done
  c=$(printf "%s" "$p" | base64 -d) || exit 1
  now=$(date +%s)
  exp=$(printf "%s" "$c" | sed -n "s/.*\"exp\":\([0-9]*\).*/\1/p")
  warn=$(printf "%s" "$c" | sed -n "s/.*\"warnafter\":\([0-9]*\).*/\1/p")
  [ -n "$exp" ] && [ -n "$warn" ] || { echo "exp or warnafter claim not found" >&2; exit 1; }
  echo "claims: $(printf "%s" "$c" | grep -o "\"[a-z.]*\":" | tr -d "\":" | sort -u | tr "\n" " ")"
  echo "aud: $(printf "%s" "$c" | sed -n "s/.*\"aud\":\[\([^]]*\)\].*/\1/p")"
  echo "exp in $(( (exp - now) / 86400 )) days; warnafter in $(( (warn - now) / 60 )) minutes"
'
```

Expected results, three lines:

```text
claims: aud exp iat iss jti kubernetes.io name namespace nbf node pod serviceaccount sub uid warnafter
aud: "https://kubernetes.default.svc.cluster.local"
exp in 364 days; warnafter in <between about 12 and 60> minutes
```

`name` and `uid` appear once in the list but belong to the `pod`, `node` and `serviceaccount` objects inside the `kubernetes.io` claim, which binds the token to this Pod and records its node. The audience is the API server's own, which on a kind cluster is its issuer URL. `exp` is about a year away (364 or 365 days, depending on the second you run it) because the API server extended this Pod-bound `3607`-second token, while `warnafter` holds the requested hour: after it, the token still authenticates but each use is recorded as stale. The kubelet rotates on that hour, replacing the file after about 80% of it, so `warnafter` stays roughly 12 to 60 minutes ahead. If the block exits non-zero, read its error line: the decoding happened in the container, so a missing claim means the token is not the Pod-bound default you expected, and an exit status of 124 or 143 means `timeout` stopped it.

- [ ] Predicted the `exp` distance and explained what `exp`, `warnafter` and the Pod binding each control.
- [ ] Found the claim that binds the token to the Pod.

### Task 4: Watch Authorization Refuse, Then Allow, an In-Pod Call

Call the API from inside `sa-reader` with the mounted token. Predict the HTTP status before running the first block.

```bash
salab_must_fail 'pods is forbidden: User \"system:serviceaccount:sa-lab:dojo-reader\" cannot list resource \"pods\"' \
  salab exec sa-reader --namespace sa-lab -- sh -c '
  d=/var/run/secrets/kubernetes.io/serviceaccount
  curl -sS --fail-with-body --max-time 15 --cacert "$d/ca.crt" \
    -H "Authorization: Bearer $(cat "$d/token")" \
    "https://kubernetes.default.svc/api/v1/namespaces/$(cat "$d/namespace")/pods"'
```

The expected refusal runs through `salab_must_fail`, which requires the forbidden message below, so it is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the API server allowed the call, so stop and look for a broader binding. Expected results: curl prints the API server's `Status` object with `"reason": "Forbidden"`, `"code": 403` and a message that reads (with its inner quotes escaped as `\"` in the JSON) `pods is forbidden: User "system:serviceaccount:sa-lab:dojo-reader" cannot list resource "pods" in API group "" in the namespace "sa-lab"`, then `curl: (22) The requested URL returned error: 403`, and `salab` reports `command terminated with exit code 22`. The message names `dojo-reader`, which proves authentication succeeded: the token is fine, and only RBAC said no.

Now grant only Pod reads in `sa-lab`, wait until the authorizer sees the binding, and call again:

```bash
salab create role pod-reader --namespace sa-lab --verb=get,list,watch --resource=pods &&
  salab create rolebinding dojo-reader-pods --namespace sa-lab \
    --role=pod-reader --serviceaccount=sa-lab:dojo-reader
salab_granted=no
for salab_try in 1 2 3 4 5 6 7 8 9 10; do
  if salab auth can-i list pods --namespace sa-lab \
    --as=system:serviceaccount:sa-lab:dojo-reader --quiet; then
    salab_granted=yes
    break
  fi
  sleep 1
done
echo "RBAC grant visible: $salab_granted"
```

Expected results: `role.rbac.authorization.k8s.io/pod-reader created`, `rolebinding.rbac.authorization.k8s.io/dojo-reader-pods created`, and `RBAC grant visible: yes`, usually on the first try. The loop decides only on the exit status of `can-i --quiet`, which is zero only for an allowed request, so an API error can never count as a grant. If it prints `no`, inspect `salab describe rolebinding dojo-reader-pods --namespace sa-lab` before going on.

```bash
salab exec sa-reader --namespace sa-lab -- sh -c '
  d=/var/run/secrets/kubernetes.io/serviceaccount
  curl -sS --fail --max-time 15 -o /dev/null -w "%{http_code}\n" --cacert "$d/ca.crt" \
    -H "Authorization: Bearer $(cat "$d/token")" \
    "https://kubernetes.default.svc/api/v1/namespaces/$(cat "$d/namespace")/pods"'
```

Expected result: `200`, and the command exits 0. The Pod, its token, and its mount are unchanged since the refused call; only the RoleBinding is new.

- [ ] Explained why the 403 message proves the token was accepted.
- [ ] Granted only `get`, `list` and `watch` on Pods in `sa-lab`.

### Task 5: Confirm the Decisions with Impersonation

Ask the API server, as your admin user impersonating the ServiceAccount, who the subject is and what it may do. Predict both `can-i` answers.

```bash
salab auth whoami --as=system:serviceaccount:sa-lab:dojo-reader &&
  salab auth can-i list pods --namespace sa-lab --as=system:serviceaccount:sa-lab:dojo-reader
salab_must_fail no salab auth can-i get secrets --namespace sa-lab --as=system:serviceaccount:sa-lab:dojo-reader
```

Expected results: `whoami` prints a table whose `Username` is `system:serviceaccount:sa-lab:dojo-reader` and whose `Groups` are `system:serviceaccounts`, `system:serviceaccounts:sa-lab` and `system:authenticated`. The first `can-i` prints `yes`. The second prints `no` and exits 1, which `salab_must_fail` accepts only when the output is `no`; `UNEXPECTED:` would mean some binding grants Secret reads.

- [ ] Recorded the username and groups the API server resolved.
- [ ] Matched the `yes` and the `no` to the Role's rules.

### Task 6: Run a Pod That Receives No Token

Create `dojo-no-api` with `automountServiceAccountToken: false` and no `serviceAccountName`. Predict the ServiceAccount the stored Pod names and whether its spec contains a volume.

```bash
salab apply --namespace sa-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: dojo-no-api
spec:
  automountServiceAccountToken: false
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: curlimages/curl:8.23.0@sha256:3fb7e13e5d179a845c97d78204f3f1064d1907037f26a3ebf91710571151fd93
    command: ['sleep', '3600']
EOF
salab wait --namespace sa-lab --for=condition=Ready pod/dojo-no-api --timeout=180s &&
  salab get pod dojo-no-api --namespace sa-lab \
    -o jsonpath='sa={.spec.serviceAccountName} automount={.spec.automountServiceAccountToken} volumes={.spec.volumes}{"\n"}' &&
  if out=$(salab exec dojo-no-api --namespace sa-lab -- timeout 20 sh -c '
    if test -e /var/run/secrets/kubernetes.io/serviceaccount/token; then
      echo "token file exists" >&2; exit 1
    fi
    echo "no ServiceAccount token file"' 2>&1); then
    printf '%s\n' "$out"
  elif [[ $out != *'no ServiceAccount token file'* ]]; then
    printf 'UNEXPECTED: the token check failed without "no ServiceAccount token file":\n%s\n' "$out" >&2
    false
  fi
```

Expected results: `pod/dojo-no-api created`, `pod/dojo-no-api condition met`, then `sa=default automount=false volumes=` and `no ServiceAccount token file`, and the block exits 0. Admission still assigned the `default` identity but added no volume, and the file is absent inside the container. Each command runs only when the one before it succeeded, so the empty `volumes=` and the final line come from a readable Pod, not from a failed command. The in-container check prints its success line only when the file is missing; if a token file exists the check fails and prints an `UNEXPECTED:` line, and `salab` reports `command terminated with exit code 1`, so the block's exit status, not only its output, tells you which happened.

- [ ] Explained why the Pod still has an identity but no credential.
- [ ] Proved the absence from the stored spec and from the container filesystem.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `SALAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SALAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
salab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SALAB_CREATED:-} == true && -n ${SALAB_CLUSTER:-} && -d ${SALAB_DIR:-} && -n ${SALAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SALAB_DIR =~ ^/tmp/ckad-salab\.[[:alnum:]]{8}$ ||
    $SALAB_CLUSTER != "ckad-salab-$(printf %s "${SALAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SALAB_DIR and $SALAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SALAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SALAB_DOCKER_ID" ]]; then
    echo "The daemon record $SALAB_DIR/docker-id is missing or differs from SALAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run salab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SALAB_CLUSTER" --kubeconfig "$SALAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SALAB_DIR until deletion of $SALAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SALAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SALAB_CLUSTER; run salab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SALAB_DIR/cache" && rm -f -- "$SALAB_DIR/kubeconfig" && if ! extra=$(find "$SALAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SALAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SALAB_DIR/docker-id" && rmdir -- "$SALAB_DIR" || { printf '%s\n' "$recorded" > "$SALAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SALAB_CLUSTER and $SALAB_DIR."
  unset SALAB_CREATED SALAB_CLUSTER SALAB_DIR SALAB_DOCKER_ID salab_minor salab_cgroup salab_granted salab_try
  unset -f salab salab_must_fail
}
if ! salab_cleanup; then
  echo "salab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "ckad-salab-..."`, then the final line reads `Removed kind cluster ckad-salab-<suffix> and /tmp/ckad-salab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the empty directory and clears the variables. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$SALAB_DIR/kubeconfig" "$SALAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `SALAB_DIR=...`, `SALAB_CLUSTER=...` and `SALAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-salab.*` shows run directories, and each cluster name is `ckad-salab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SALAB_DOCKER_ID=$(<"$SALAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SALAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SALAB_CLUSTER" --kubeconfig "$SALAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

> Engineers who learned Kubernetes on older clusters often expect a `SECRETS` column on `kubectl get serviceaccount` and a `Tokens:` line in `kubectl describe sa`. Kubernetes 1.35 removed both, so current clusters list only `NAME` and `AGE`, and the describe output shows labels, annotations, image pull Secrets and events. <!-- exam-version-literal: historical 1.35 -->

Before you move on, explain why nothing on the `default` ServiceAccount object mentions a token while a Pod using that ServiceAccount still has a bearer token under `/var/run/secrets/kubernetes.io/serviceaccount/token`. A solid answer separates the ServiceAccount object (no legacy auto-created token Secret, nothing to count) from Pod admission, which adds the `kube-api-access-` projected volume, and the kubelet, which requests a bound, short-lived JWT through the TokenRequest API and mounts it at runtime.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour was checked against the kind v0.33.0 release notes and source, and the curl image digest against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Understand ServiceAccounts" and "Understand authentication, authorization and admission control" under the 25% domain Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [Service Accounts](https://kubernetes.io/docs/concepts/security/service-accounts/) and [Configure Service Accounts for Pods](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/) — the `default` ServiceAccount per namespace, `serviceAccountName` in the Pod spec, opting out of automounting on the Pod or the ServiceAccount, `imagePullSecrets` on a ServiceAccount, and projected tokens with custom audiences and lifetimes.
- [Managing Service Accounts](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) — bound tokens and the supported binding objects, node information in Pod-bound tokens (stable since 1.32), the private claims, manual Secret management, the legacy token cleaner and its labels, the token controller, the ServiceAccount admission controller, and the TokenRequest API. <!-- exam-version-literal: historical 1.32 -->
- [ServiceAccount admission plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go) — mutation on create only, the `default` fallback, the `error looking up service account` refusal, `imagePullSecrets` copied when the Pod has none, the Pod field taking precedence over the ServiceAccount field for automounting, and the `kube-api-access-` volume with its `3607`-second token, `kube-root-ca.crt` and `namespace` sources. <!-- exam-version-literal: example 1.37 -->
- [Token claims, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/serviceaccount/claims.go) and [TokenRequest storage, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/serviceaccount/storage/token.go) — the claim set (`jti` and the `kubernetes.io` object with `pod`, `node` and `warnafter`), the one-year extension of Pod-bound `3607`-second API-server tokens, the stale-token audit annotation, Pod, Node and Secret binding, and the maximum-expiration warning. <!-- exam-version-literal: example 1.37 -->
- [kube-apiserver authentication options, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/authentication.go) — `--service-account-extend-token-expiration` on by default, `--service-account-max-token-expiration`, and `--api-audiences` defaulting to the issuer. [kubeadm control-plane flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go) set the issuer `https://kubernetes.default.svc.cluster.local`, and [kind v0.33.0 kubeadm configuration](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) does not override these flags. <!-- exam-version-literal: example 1.37 -->
- [TokenRequest validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/authentication/validation/validation.go), [TokenRequest defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/authentication/v1/defaults.go) and [Pod defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — the ten-minute minimum, the one-hour default for a TokenRequest and for a projected `serviceAccountToken` source. <!-- exam-version-literal: example 1.37 -->
- [Kubelet token manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/token/token_manager.go) — refresh once a token is older than 80% of its lifetime or 24 hours. <!-- exam-version-literal: example 1.37 -->
- [kubectl create token](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_token/) and [its source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_token.go) — `--duration` left to the server when unset, `--audience`, and `--bound-object-kind` accepting `Node`, `Pod` and `Secret`. kubernetes.io no longer publishes a TokenRequest API reference page (the old URL redirects to an unrelated CSIDriver field), so the TokenRequest API is cited through Managing Service Accounts. <!-- exam-version-literal: example 1.37 -->
- [ServiceAccount table printer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) and [kubectl describe, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go) — the `NAME` and `AGE` columns and the describe fields shown in this lesson. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and the [feature gate reference](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `ServiceAccountTokenJTI`, `ServiceAccountTokenPodNodeInfo` and `ServiceAccountTokenNodeBindingValidation` GA in 1.32, `ServiceAccountTokenNodeBinding` GA in 1.33, `KubeletServiceAccountTokenForCredentialProviders` beta and on since 1.34, and the removed legacy-token gates. <!-- exam-version-literal: historical 1.32 1.33 1.34 --> <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `kubectl get` and `describe` no longer counting referenced tokens and Secrets (1.35); `ExternalServiceAccountTokenSigner` GA (1.36); webhook-bound tokens alpha and the stale and legacy token metrics beta (1.37). Earlier changelogs: [v1.22](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.22.md) (bound token volume GA), [v1.24](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.24.md) (no auto-generated token Secrets by default), [v1.26](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.26.md) (no auto-generation GA; the [v1.26.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.26.0/pkg/features/kube_features.go) still allow switching it off, the [v1.27.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.27.0/pkg/features/kube_features.go) lock it on), [v1.28](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.28.md) (legacy token tracking GA, SelfSubjectReview and `kubectl auth whoami` GA) and [v1.30](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.30.md) (legacy token clean-up GA). <!-- exam-version-literal: historical 1.22 1.24 1.26 1.27 1.28 1.30 1.35 1.36 1.37 -->
- [Legacy ServiceAccount token cleaner, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/legacy_serviceaccount_token_cleaner.go), [its defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/config/v1alpha1/defaults.go) and [the token controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/tokens_controller.go) — only Secrets referenced from a ServiceAccount's `secrets` field are cleaned, a one-year default period, and manually created token Secrets still populated. <!-- exam-version-literal: example 1.37 -->
- [API reference: ServiceAccount v1](https://kubernetes.io/docs/reference/kubernetes-api/core/service-account-v1/), [SelfSubjectAccessReview v1](https://kubernetes.io/docs/reference/kubernetes-api/definitions/self-subject-access-review-v1-authorization/) and [SelfSubjectReview v1](https://kubernetes.io/docs/reference/kubernetes-api/definitions/self-subject-review-v1-authentication/) — the object fields; all three URLs loaded directly on 2026-12-02 (the previous `authentication-resources/` and `authorization-resources/` URLs now redirect to these).
- [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/), [Authenticating](https://kubernetes.io/docs/reference/access-authn-authz/authentication/) and [Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/) — Role and RoleBinding scope, ServiceAccount usernames and groups, anonymous requests as `system:anonymous`, 401 versus 403, impersonation, and `kubectl auth can-i`.
- [kubectl auth whoami](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/), [kubectl set serviceaccount](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_serviceaccount/) and [kubectl wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) — the commands' flags, including `--for=create`.
- [Projected Volumes](https://kubernetes.io/docs/concepts/storage/projected-volumes/) — `serviceAccountToken` sources with `audience`, `expirationSeconds` and `path`.
- [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — `kubectl exec` for in-container checks.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [curlimages/curl on Docker Hub](https://hub.docker.com/r/curlimages/curl) and [the image build scripts](https://github.com/curl/curl-container) — the `8.23.0` tag; its index digest `sha256:3fb7e13e5d179a845c97d78204f3f1064d1907037f26a3ebf91710571151fd93` was read from the registry on 2026-12-02 and pins every lab Pod; the image is Alpine-based, runs as the non-root `curl_user`, and keeps the BusyBox tools.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

## Next Module

[Module 4.6: Custom Resource Definitions (CRDs)](../module-4.6-crds/) - Extend the Kubernetes API with custom resources and schema validation.
