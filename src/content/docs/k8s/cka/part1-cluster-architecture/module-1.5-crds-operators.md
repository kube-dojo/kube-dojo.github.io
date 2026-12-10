---
revision_pending: false
title: "Module 1.5: CRDs & Operators - Extending Kubernetes"
slug: k8s/cka/part1-cluster-architecture/module-1.5-crds-operators
sidebar:
  order: 6
lab:
  id: cka-1.5-crds-operators
  url: https://killercoda.com/kubedojo/scenario/cka-1.5-crds-operators
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - CKA competency "Understand CRDs, install and configure operators" (Cluster Architecture, Installation and Configuration)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 1.1 (Control Plane understanding)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image, and the lab proof checks the exercise's expected results on that image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Daily Dojo practice for this module is not available yet; the [Daily Dojo hub](/daily/#cka-module-1.5) shows its status.

---

## Learning Outcomes

After this module, you will be able to:

- **Design** a Custom Resource Definition with a structural schema, CEL validation rules, scope, printer columns, selectable fields, and subresources that fit a real operational purpose.
- **Debug** CRD discovery, API group, version, validation, and deletion problems using `kubectl` and Kubernetes API metadata.
- **Implement** an operator-style reconciliation loop that turns a custom resource into ordinary Kubernetes objects and reports progress through the status subresource.
- **Evaluate** when a CRD and operator are better than built-in resources, Helm values, or plain configuration files.
- **Diagnose** operator reconciliation failures by inspecting custom resource status, events, finalizers, controller pods, and RBAC boundaries.

## Why This Module Matters

Hypothetical scenario: your platform team wants application teams to request TLS certificates, monitoring targets, and small databases without opening tickets for every supporting object. The teams do not want to learn every Secret, Service, StatefulSet, and certificate challenge detail, but the cluster still needs validation, auditability, RBAC, and repeatable operations. A Custom Resource Definition gives the API server a new resource type, and an operator gives that resource type behavior.

This is the extension model behind tools such as cert-manager, the Prometheus Operator, Argo CD, Istio, and many storage and database operators. Those tools do not ask the Kubernetes project to add a built-in `Certificate`, `ServiceMonitor`, or `PostgreSQL` kind. They register those kinds through CRDs, then run controllers that watch the new resources and reconcile ordinary Kubernetes objects until the cluster matches the desired state.

For the CKA, the point is not to become an operator author in one lesson. The point is to recognize what happens when the API grows beyond Pods and Deployments, know how to inspect the new types, install and configure an operator in the right order, and separate storage from behavior. A CRD by itself stores and validates data; an operator watches that data and acts on it. Confusing those two ideas is the fastest path to mystery failures during installation, upgrades, and incident response.

Think of Kubernetes like a public building with a front desk. Built-in resources are standard request forms the staff already knows how to process: Pod, Service, Deployment, ConfigMap. A CRD adds a new form to the desk, such as Certificate or Database. An operator is the trained staff member who reads that form, orders the right materials, checks progress, and updates the requester when the work is complete.

This module also matters because CRDs are often the first place where platform engineering becomes visible to application teams. A platform team can expose a small, stable API that says "I need a certificate for this DNS name" or "I need this workload monitored" while hiding the operational workflow behind the scenes. That is not merely convenience. It reduces the number of manual steps a team must remember, narrows who needs permission to touch sensitive resources, and gives the organization a consistent audit trail.

There is a cost to that power. Once a CRD is installed and teams begin committing custom resources to Git, the CRD becomes an API that people depend on. Renaming fields, changing defaults, altering scope, or removing versions can break deployments just as surely as changing a public REST API. Treat CRD design as contract design: start with the user problem, expose the smallest useful intent, and plan how the API can evolve without surprising every cluster that already stores those objects.

## Custom Resources Extend the API, Not the Scheduler

A CRD extends the Kubernetes API with a new resource type. After the CRD is accepted by the API server, the new kind participates in normal API machinery: discovery, validation, storage in etcd, watch streams, RBAC checks, `kubectl get`, `kubectl describe`, and deletion. That is powerful because clients do not need a separate database or side API to track platform intent; the cluster API becomes the shared contract.

**Pause and predict:** if you define a `Database` CRD and then create a `Database` object with `replicas: 3` before any operator is installed, which Kubernetes component accepts the object, and which component would have to create the database Pods or StatefulSets?

<details>
<summary>Check your prediction</summary>

The `Database` object is stored and schema-validated by the API server if it matches the CRD. No database Pods or StatefulSets appear until a controller watches that object and reconciles the requested state into ordinary workload resources.

</details>

The extension is deliberately narrow. Installing a CRD does not teach the scheduler how to place a database, does not create pods, and does not run backups. The API server stores custom resources and enforces the schema you provide. Behavior comes from a controller, often called an operator, that observes the custom resources and creates or updates other resources.

This split is the first diagnostic branch learners should practice, because each apply symptom maps to a different layer of the extension stack before any domain-specific workload appears. If `kubectl apply` says it has no match for a kind, discovery or CRD installation is broken. If an accepted object sits idle, keep looking for the missing behavior path instead of assuming the scheduler misunderstood a new kind. If the object is rejected with a field error, the CRD schema is doing its job and the manifest does not match the declared API contract.

A useful way to reason about CRDs is to compare them with ConfigMaps. Both can store structured information, and both can be read by controllers or applications. The difference is that a CRD gets its own resource identity, discovery metadata, schema, RBAC verbs, watch stream, status model, and lifecycle behavior. If the data is just configuration consumed by one application, a ConfigMap may be enough. If the data is a platform object that many users create, inspect, secure, and automate, a CRD becomes more appropriate.

Custom resources also fit Kubernetes' declarative style better than ad hoc scripts. A script can create several resources once, but it usually does not keep checking whether they still match the desired state. A custom resource can remain in the API as the long-lived statement of intent, while a controller repairs drift over time. That is the same mental model you already use with Deployments: you declare replicas, and a controller keeps working until the observed Pods match that declaration.

```
Built-in Resources:          Custom Resources (via CRDs):
├── Pod                      ├── Certificate (cert-manager)
├── Deployment               ├── Prometheus (prometheus-operator)
├── Service                  ├── PostgreSQL (postgres-operator)
├── ConfigMap                ├── VirtualService (istio)
└── ...                      └── YourOwnResource
```

Once a CRD exists, `kubectl` treats the new resource family like any other API resource. The plural name becomes the everyday command target, while short names can make interactive exploration faster. The commands below are intentionally ordinary because that is the design goal: custom resources should feel native to operators, scripts, admission policies, and humans who already know Kubernetes.

```bash
# Built-in resource
kubectl get pods

# Custom resources (after each project's CRDs are installed)
kubectl get certificates
kubectl get prometheuses
kubectl get postgresqls
```

### Anatomy of a CustomResourceDefinition

A CRD definition has several pieces that appear again in real clusters. The API group keeps your type separate from built-in groups and from other extension projects. The version list controls which versions are served and which single version is stored. The OpenAPI v3 schema tells the API server what shape valid custom resources must have, and with `apiextensions.k8s.io/v1` every version must carry one. Scope determines whether instances live inside namespaces or at cluster level. The CRD object itself is always cluster-scoped, even when the resources it defines are namespaced.

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: crontabs.stable.example.com    # <plural>.<group>
spec:
  group: stable.example.com            # API group
  versions:
    - name: v1                         # API version
      served: true                     # Enable this version
      storage: true                    # Exactly one version is stored in etcd
      schema:
        openAPIV3Schema:               # Validation schema (required in v1)
          type: object
          properties:
            spec:
              type: object
              properties:
                cronSpec:
                  type: string
                image:
                  type: string
                replicas:
                  type: integer
  scope: Namespaced                    # or Cluster
  names:
    plural: crontabs                   # kubectl get crontabs
    singular: crontab                  # kubectl get crontab
    kind: CronTab                      # Kind in YAML
    shortNames:
      - ct                             # kubectl get ct
```

The naming convention on `metadata.name` is not decorative. Kubernetes expects the CRD name to be the plural resource name followed by the API group, such as `crontabs.stable.example.com`. If that does not match `spec.names.plural` and `spec.group`, installation fails. This makes discovery unambiguous when many extension projects add resources with similar kinds.

The API group deserves careful naming because it becomes part of every custom resource manifest.

**Lesson advice.**

Choose a group under a domain your project or organization controls. Avoid generic groups such as `apps.example.com` in real production APIs unless they are only for training, because collisions and unclear ownership make later operations harder. The group should tell a future engineer where the type came from and which team owns its lifecycle.

```bash
# Apply the CRD and wait until the API server serves it
kubectl apply -f crontab-crd.yaml
kubectl wait --for=condition=Established crd/crontabs.stable.example.com --timeout=60s
kubectl api-resources --api-group=stable.example.com -o name
# crontabs.stable.example.com   (repeat until discovery lists it)

# Inspect it
kubectl get crd crontabs.stable.example.com
# NAME                          SCOPE        VERSIONS      CREATED AT
# crontabs.stable.example.com   Namespaced   v1(storage)   2026-11-30T09:00:00Z

# Now you can create instances
kubectl get crontabs
# No resources found in default namespace.
```

The API server builds the `kubectl get crd` table itself. Since Kubernetes 1.37 that table shows SCOPE and the served VERSIONS, with `(storage)` marking the storage version, beside NAME and CREATED AT; `kubectl get crd -o wide` adds GROUP, KIND, SHORTNAMES and ESTABLISHED. The 1.37 release note lists GROUP among the default columns, but the v1.37.0 source prints it only in wide output, so do not be surprised when it is missing from the plain listing. The v1.36 API server prints only NAME and CREATED AT for this table. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: historical 1.37 -->

CRDs are stored in etcd like built-in resources, but the API server is still stricter than a plain key-value store. It validates objects against the schema, exposes the type through discovery, enforces RBAC on verbs such as `get` and `update`, and lets clients watch for changes. That shared machinery is why custom resources work cleanly with GitOps tools, admission controllers, audit logs, and standard operational workflows. As with built-in objects, deleting a namespace deletes the custom resources in it.

That shared machinery is also why CRDs should be installed through the same controlled process as other cluster APIs. A broken CRD can block application installs, and a removed CRD deletes the custom resources that depended on it.

**Lesson advice.**

Review CRD changes like code, install the CRD before the custom resources that use it, and test upgrades. If a chart or manifest bundle mixes CRDs and custom resources, check the installation order before assuming a later error is a controller problem.

The first custom resource instance looks like any other manifest because the CRD has made `stable.example.com/v1` and `CronTab` recognizable to the API server. The object below records desired state, not an actual running cron implementation. Without a controller, it will sit in etcd as valid declarative data, visible and editable, but not acted upon by the cluster.

```yaml
apiVersion: stable.example.com/v1
kind: CronTab
metadata:
  name: my-cron-job
  namespace: default
spec:
  cronSpec: "* * * * */5"
  image: my-awesome-cron-image
  replicas: 3
```

```bash
kubectl apply -f my-crontab.yaml
kubectl get crontabs
kubectl get ct    # Using shortName
kubectl describe crontab my-cron-job
```

Standard operations work because the custom resource is now an API resource. You can list it across namespaces, edit it, delete it, watch it, and retrieve its stored YAML. The exact verbs available still depend on RBAC, so a developer might be able to create a `Certificate` in one namespace while only platform administrators can manage a cluster-scoped issuer.

The important habit is to read the resource through both the user view and the API view. The user view asks whether the object expresses the desired outcome clearly. The API view asks which group, version, scope, schema, status, and permissions control that object. When a cluster contains many operators, the second view keeps you from treating every unfamiliar kind as mysterious. It is still Kubernetes API machinery, just extended by a project-specific contract.

```bash
# Create
kubectl apply -f crontab.yaml

# List
kubectl get crontabs -A

# Describe
kubectl describe crontab my-cron-job

# Edit
kubectl edit crontab my-cron-job

# Delete
kubectl delete crontab my-cron-job

# Watch
kubectl get crontabs -w

# Get as YAML
kubectl get crontab my-cron-job -o yaml
```

Before running the next command sequence in a practice cluster, decide which layer you expect to answer each question. **Pause and predict:** when `kubectl api-resources` lists a custom type and `kubectl describe` succeeds against one instance, what have you proved, and what is still unchecked?

<details>
<summary>Check your prediction</summary>

`kubectl api-resources` proves that the API server knows the type through discovery; it does not prove the controller is healthy. `kubectl describe` on a custom resource can show the desired spec and any observed status the operator has written, so missing or stale status becomes evidence for the next troubleshooting branch.

</details>

That mental split makes CRD debugging feel much less random because every command is assigned to a specific layer before the cluster returns output.

Another practical detail is that a new type is not served the instant the CRD object exists. The API server creates the endpoint for each version, and serving starts once the CRD's `Established` condition is true and the handler has observed it; the Kubernetes documentation calls watching discovery for your resource the reliable readiness check. If you install a CRD and immediately apply a custom resource from a script, an ordering issue or a stale client discovery cache can produce a confusing "no matches" message. `kubectl wait --for=condition=Established`, a fresh `kubectl api-resources`, and applying CRDs before dependent resources are simple ways to avoid that noise. In exams, slow down and prove the type exists before chasing unrelated symptoms.

## Operators Turn Custom Resources Into Work

An operator is a controller that understands a specific domain and reconciles custom resources into real cluster changes. It watches the API, reads desired state from custom resources, compares that desired state with the actual objects in the cluster or an external system, and makes changes until the two match. The controller repeats this loop because Kubernetes is eventually consistent: pods restart, users edit objects, nodes fail, and external APIs return temporary errors.

The word operator is sometimes used loosely, but the CKA-relevant pattern is precise: CRDs define the API surface, and controllers implement the behavior. Many operators also ship RBAC, ServiceAccounts, Deployments, leader election configuration, admission webhooks, conversion webhooks, and status update logic. Those supporting pieces matter because a controller with the wrong permissions can watch resources successfully while failing to create the Deployment, Secret, or StatefulSet it is supposed to manage.

Operators are especially useful when the managed system has operational knowledge that does not fit into a static template. Databases need backups, failover, upgrades, and storage checks. Certificate systems need challenge handling, renewal timing, and external issuer communication. Monitoring systems need target discovery and generated configuration. A template can produce initial YAML, but an operator can keep interpreting intent as the world changes around it.

That does not mean every abstraction needs an operator. A controller is another running component with logs, metrics, RBAC, upgrades, and failure modes.

**Lesson advice.**

If the desired behavior is one-time rendering, a chart or Kustomize overlay may be simpler. If the behavior must react to changes, repair drift, talk to external systems, and publish status, the operator pattern earns its complexity. The best operators reduce the operational surface exposed to users while taking responsibility for the harder moving parts.

```
┌────────────────────────────────────────────────────────────────┐
│                     Operator Pattern                            │
│                                                                 │
│   You create:                                                   │
│   ┌─────────────────────────────────────────┐                  │
│   │ apiVersion: databases.example.com/v1    │                  │
│   │ kind: PostgreSQL                        │                  │
│   │ spec:                                   │                  │
│   │   version: "15"                         │                  │
│   │   replicas: 3                           │                  │
│   │   storage: 100Gi                        │                  │
│   └─────────────────────────────────────────┘                  │
│                          │                                      │
│                          ▼                                      │
│   ┌─────────────────────────────────────────┐                  │
│   │           Operator (Controller)          │                  │
│   │                                          │                  │
│   │   Watches PostgreSQL resources           │                  │
│   │   Creates:                               │                  │
│   │   • StatefulSet with 3 replicas          │                  │
│   │   • PVCs for 100Gi storage               │                  │
│   │   • Services for connections             │                  │
│   │   • Secrets for credentials              │                  │
│   │   • ConfigMaps for configuration         │                  │
│   │                                          │                  │
│   │   Manages:                               │                  │
│   │   • Automatic failover                   │                  │
│   │   • Backups                              │                  │
│   │   • Version upgrades                     │                  │
│   └─────────────────────────────────────────┘                  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

In this diagram, the custom resource is the order form and the generated Kubernetes objects are the work product. The operator is not a one-time installer like a Helm chart; it keeps watching after the first apply. If a managed Deployment is deleted, the operator may recreate it. If a desired replica count changes, the operator may update the child object. If an external certificate authority rejects a request, the operator may write that failure into status conditions.

Owner references often connect managed child objects back to the custom resource. By default, Kubernetes uses background cascading deletion: the API server deletes the owner object immediately and the garbage collector deletes dependents in the background, and a dependent is deleted once all of its owners are verified absent. A child that lists the custom resource in `metadata.ownerReferences` is one of those dependents, which is how a well-behaved operator avoids leaving orphans. That default does not apply when you choose foreground deletion, where only cached dependents whose owner reference has `blockOwnerDeletion: true` can block deletion of the owner, or when you orphan the dependents and leave them behind. Owner references cannot cross namespaces: a namespaced owner must live in the same namespace as its dependent. If a dependent names an owner in another namespace, that owner reference is treated as absent, the dependent is subject to deletion once all owners are verified absent, and the garbage collector reports a warning event with reason `OwnerRefInvalidNamespace`. They are therefore not the whole story. Operators may manage objects in other namespaces or resources in external systems such as DNS providers and cloud APIs, which garbage collection cannot see. That is why status, events, finalizers, and logs remain important. You need to know whether the operator intended to own the child object, whether cleanup is blocked, and whether external work completed.

The reconciliation loop is the controller's heartbeat. It starts with a watch event, reads desired and current state, calculates the difference, acts, and then waits for the next event or retry. Good controllers are idempotent, which means repeating the same reconciliation should be safe. That property is essential because watches can reconnect, retries can happen after partial work, and several resource changes can arrive while earlier work is still settling.

Reconciliation is easier to understand if you stop thinking in terms of commands and start thinking in terms of convergence. A user changes desired state, which increments the object's `metadata.generation`. The controller notices eventually. The controller makes one or more changes. The cluster or an external system reports new observed state. The controller records that observation in status, commonly with `status.observedGeneration` set to the generation it acted on, and decides whether more work remains. This loop may finish in seconds, or it may stay pending while waiting for storage, DNS, certificates, or human approval.

```
┌─────────────────────────────────────────────────────────────┐
│                  Reconciliation Loop                         │
│                                                              │
│   ┌─────────┐                                               │
│   │  Watch  │◄─────────────────────────────────────────┐    │
│   └────┬────┘                                          │    │
│        │ Event: PostgreSQL resource changed            │    │
│        ▼                                               │    │
│   ┌─────────┐                                          │    │
│   │  Read   │ Get current state from cluster           │    │
│   └────┬────┘                                          │    │
│        │                                               │    │
│        ▼                                               │    │
│   ┌─────────┐                                          │    │
│   │ Compare │ Current state vs. Desired state          │    │
│   └────┬────┘                                          │    │
│        │                                               │    │
│        ▼                                               │    │
│   ┌─────────┐                                          │    │
│   │  Act    │ Create/Update/Delete, then write status  │    │
│   └────┬────┘                                          │    │
│        │                                               │    │
│        └─────────────────────────────────────────────►─┘    │
│                  Repeat forever                              │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

Hypothetical scenario: a `Certificate` custom resource exists, but the Secret named in `spec.secretName` never appears. The first question is not "is Kubernetes broken?" It is "which controller should reconcile this type, and can that controller see the object and write the target Secret?" You would check the CRD, the custom resource status and events, the operator Deployment, the operator logs, and the RBAC binding that gives the controller permission to manage Secrets.

**Pause and predict:** if the cert-manager controller pod crashed while its CRDs remained installed, which of these would still work: creating a `Certificate`, serving TLS from Secrets that already exist, and issuing a new certificate?

<details>
<summary>What still works, and what stalls</summary>

You could still create `Certificate` custom resources because the API server knows the type, validates the schema, and stores accepted objects. Existing TLS Secrets would continue to serve traffic because they are ordinary Secrets already consumed by Ingresses or workloads. New issuance and renewal would stall until the controller recovered, because no active reconciliation loop would be processing those custom resources.

</details>

**Lesson advice.** Use that split as the first sort, not as a claim about how often it happens. When the API accepts an object but nothing follows, inspect the controller path. When the API rejects an object, inspect the CRD and schema path. When the child objects exist but drift back after manual edits, inspect which custom resource owns the desired state.

The API server stores an accepted custom resource whether or not a controller is running. Those three questions separate storage, schema, and reconciliation.

```bash
# Install cert-manager v1.21.3: CRDs, controllers, RBAC and webhook in one manifest
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.21.3/cert-manager.yaml

# Check CRDs created
kubectl get crd | grep cert-manager.io
# certificaterequests.cert-manager.io   Namespaced   v1(storage)   ...
# certificates.cert-manager.io          Namespaced   v1(storage)   ...
# challenges.acme.cert-manager.io       Namespaced   v1(storage)   ...
# clusterissuers.cert-manager.io        Cluster      v1(storage)   ...
# issuers.cert-manager.io               Namespaced   v1(storage)   ...
# orders.acme.cert-manager.io           Namespaced   v1(storage)   ...
```

The `Certificate` object below is a useful example because the custom resource is short while the actual workflow is not. A controller may need to create CertificateRequests, solve ACME challenges, update status conditions, handle retries, and write a Secret only after successful issuance. The learner-facing API stays compact because the operator hides the procedural work behind a declarative type.

```yaml
# Create a Certificate resource
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: myapp-tls
  namespace: default
spec:
  secretName: myapp-tls-secret
  issuerRef:
    name: letsencrypt-prod
    kind: ClusterIssuer
  dnsNames:
    - myapp.example.com
```

The cert-manager operator watches this Certificate and requests a certificate, completes the ACME challenge, stores the certificate in the named Secret, and renews before expiration. That list is not magic hidden inside the API server. It is controller behavior, so failures appear in the custom resource status, events, related resources, and controller logs rather than in scheduler output.

The user-facing resource is intentionally declarative. It names the Secret that should contain the certificate, references an issuer, and lists DNS names. It does not tell cert-manager how many retries to perform or which temporary resources to create for a challenge. That separation is the value of the operator pattern: the custom resource captures stable intent, while the controller can improve its implementation across releases without changing every application manifest.

The Prometheus Operator follows the same pattern with monitoring resources. A `Prometheus` custom resource declares a Prometheus instance, while `ServiceMonitor` and related resources describe scrape targets and rules. The operator watches those custom resources and produces StatefulSets, ConfigMaps, Services, and generated configuration. The result is a Kubernetes-native monitoring API rather than a pile of manually edited configuration files.

Monitoring resources also show why selectors and labels matter in operator APIs. Creating a `ServiceMonitor` does not guarantee that every Prometheus instance will select it. The Prometheus custom resource may define selectors that include only certain labels or namespaces. When scraping fails, the answer may be in the relationship between custom resources, not in the target application's Pods. Always read both sides of the declarative contract.

```bash
# Check Prometheus Operator CRDs (names in the v0.95.2 tree cited in Sources)
kubectl get crd -o name | grep monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/alertmanagerconfigs.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/alertmanagers.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/podmonitors.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/probes.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/prometheusagents.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/prometheuses.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/prometheusrules.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/scrapeconfigs.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/servicemonitors.monitoring.coreos.com
# customresourcedefinition.apiextensions.k8s.io/thanosrulers.monitoring.coreos.com
```

```yaml
# Create a Prometheus instance
apiVersion: monitoring.coreos.com/v1
kind: Prometheus
metadata:
  name: main
  namespace: monitoring
spec:
  replicas: 2
  serviceAccountName: prometheus
  serviceMonitorSelector:
    matchLabels:
      team: frontend
```

Discovery is the skill that keeps you oriented in an unfamiliar cluster. Start from CRDs to learn which custom types exist, then move to custom resources to find instances, then locate the controller that owns those types. Namespaces are often clues: cert-manager's manifest installs into `cert-manager`, monitoring stacks often run in `monitoring`, and platform teams may install operators in dedicated system namespaces.

In a real cluster, there may be dozens or hundreds of CRDs, so pattern recognition helps. Group names often identify products, such as `cert-manager.io` or `monitoring.coreos.com`. Resource names often identify the user-facing concept, such as certificates, issuers, servicemonitors, or prometheusrules. Controller pods often include the product or operator name. These clues are not proof by themselves, but together they form a fast map of which API extension belongs to which controller.

```bash
# List all CRDs in cluster (add -o wide for group, kind and short names)
kubectl get crd

# See all custom resources of a type
kubectl get certificates -A

# Check if operator is running
kubectl get pods -A | grep operator
kubectl get pods -A | grep -E "cert-manager|prometheus"
```

### Installing and Configuring an Operator

**Lesson advice.** Installing an operator is an ordering problem before it is anything else.

The CRDs must be established before any custom resource that uses them, and the controller Deployment must be running before anything reconciles. A validating, mutating, or conversion webhook has to be reachable when the API server calls it. The dynamic admission documentation's validating-webhook example marks `failurePolicy: Fail` as the fail-closed default: a webhook that does not respond rejects the request. `failurePolicy: Ignore` proceeds and skips that webhook. Most projects ship the CRDs, the controller, and the webhook in one manifest, a Helm chart, or both, but the dependency order inside it is the same.

```bash
# After applying the cert-manager v1.21.3 manifest above
kubectl wait --for=condition=Established crd/certificates.cert-manager.io --timeout=60s
kubectl -n cert-manager rollout status deployment/cert-manager --timeout=180s
kubectl -n cert-manager rollout status deployment/cert-manager-webhook --timeout=180s
kubectl -n cert-manager rollout status deployment/cert-manager-cainjector --timeout=180s

# What may the controller's ServiceAccount do? Check before blaming the operator.
kubectl auth can-i create secrets -n default --as=system:serviceaccount:cert-manager:cert-manager
```

Configuring an operator happens in two places. The operator's own settings live on its Deployment (container arguments and environment), in a ConfigMap it reads, in chart values, or in a configuration custom resource, and they decide things such as which namespaces it watches, whether leader election is on, and which feature flags it enables. The user's intent lives in the custom resources it reconciles. When behavior surprises you, read both: an operator that only watches one namespace will ignore a perfectly valid custom resource in another.

**Lesson advice.**

Pin the operator version you install, as the command above does, rather than a moving "latest" URL, so a reinstall during recovery gives you the same CRDs and controller.

> **Operator tooling snapshot — as of 2026-12 (checked 2026-12-10 against each project's GitHub releases page). Release numbers change fast; verify against the project before relying on them.**

| Project | What it is | Latest release | Released |
|---------|------------|----------------|----------|
| cert-manager | Operator for `cert-manager.io` certificates and issuers | v1.21.3 <!-- exam-version-literal: example 1.21 --> | 2026-10-23 |
| Prometheus Operator | Operator for `monitoring.coreos.com` resources | v0.95.2 | 2026-11-12 |
| Kubebuilder | Scaffolding for writing operators in Go | v4.16.0 | 2026-09-10 |
| Operator SDK | Operator Framework scaffolding and packaging tooling | v1.42.3 <!-- exam-version-literal: example 1.42 --> | 2026-06-26 |
| controller-runtime | Go library for controllers, used by Kubebuilder and Operator SDK | v0.25.3 | 2026-11-16 |

## Schema, Scope, Status, and Lifecycle

Schema validation turns a CRD from loose storage into a real API contract. Without a useful schema, the API server would accept misspelled fields and nonsensical values, leaving the operator to discover bad input later. With a schema, invalid objects are rejected early, field types are documented through discovery, and clients can produce better errors. Because `apiextensions.k8s.io/v1` makes a structural schema mandatory, a CRD created or updated through that version must define one. A stored CRD that breaks those rules reports the violation in its `NonStructural` condition rather than disappearing.

**Lesson advice.** Your design choice is how much of the contract to put in the schema.

### Structural Schemas, Defaulting, and Pruning

A structural schema gives every field a type: the root, every property of an object, and every item of an array, except nodes marked `x-kubernetes-int-or-string: true` or `x-kubernetes-preserve-unknown-fields: true`. It also keeps `allOf`, `anyOf`, `oneOf` and `not` from introducing fields or types that are not declared outside them, and it only allows restrictions on `metadata.name` and `metadata.generateName` inside `metadata`. Those rules exist so the API server can prune, default and validate every object the same way.

The example below adds required fields, a cron-like pattern, numeric bounds, and a default. It is still intentionally small, but it shows the mindset: put stable validation at the API boundary, then let the controller focus on behavior. Do not put every business rule into a static schema; rules that depend on external systems, current cluster state, or asynchronous work belong in admission webhooks or reconciliation status.

**Lesson advice.**

Good schemas reduce ambiguity for both people and machines. If a field is required, say so. If a number has safe bounds, enforce them. If a string has a small valid set, use an enum. If a field is optional but the controller assumes a default, declare that default in the CRD when appropriate. These choices make errors appear when the manifest is applied rather than minutes later in a controller log that the application team may not be allowed to read.

**Lesson advice.**

There is still a balance to keep. A schema that is too loose pushes every mistake into reconciliation, which makes failures slower and less predictable. A schema that is too rigid can block legitimate use cases or make version upgrades painful. For an exam scenario, focus on identifying where the rejection happens. For a real platform, review the schema with both API users and operator maintainers so the contract is useful without becoming brittle.

```yaml
schema:
  openAPIV3Schema:
    type: object
    required:
      - spec
    properties:
      spec:
        type: object
        required:
          - cronSpec
          - image
        properties:
          cronSpec:
            type: string
            pattern: '^(\d+|\*)(/\d+)?(\s+(\d+|\*)(/\d+)?){4}$'
          image:
            type: string
          replicas:
            type: integer
            minimum: 1
            maximum: 10
            default: 1
```

```bash
# A CronTab with replicas: 15 fails validation
kubectl apply -f bad-crontab.yaml
# The CronTab "my-new-cron-object" is invalid: spec.replicas: Invalid value: 15: spec.replicas in body should be less than or equal to 10
```

The manifest is not printed in full: it is a CronTab using the schema above, named `my-new-cron-object`, with `spec.replicas` set to 15.

Read the error from left to right: the kind and name, the field path, the rejected value, and the rule it broke. Since Kubernetes 1.36 the API server also enforces the range implied by a numeric `format` such as `int32`, `int64`, `float`, or `double`, while objects stored before the upgrade with an out-of-range value are kept through validation ratcheting, described below. <!-- exam-version-literal: historical 1.36 -->

Defaults fill in absent fields in three places: in the request to the API server, when an object is read from etcd, and after mutating admission. A default applied on read is not written back until the object is next updated. A default lives inside its parent, so `replicas: 1` appears only when `spec` exists; that is one reason the example also makes `spec` required.

Fields that the schema does not declare are pruned, which means the API server drops them before storing the object, unless a subtree is marked `x-kubernetes-preserve-unknown-fields: true`. You rarely see silent pruning from `kubectl`, because `kubectl apply` and `kubectl create` default to `--validate=strict`, which asks the API server to reject unknown fields instead. A typo such as `colour` under `spec` then fails with `strict decoding error: unknown field "spec.colour"`. With `--validate=warn` the field is dropped and you get a warning; with `--validate=false` it is dropped silently, which is why the documentation's pruning demonstration turns client validation off.

### CEL Validation Rules and Ratcheting

OpenAPI keywords handle constraints such as types, required properties and numeric bounds. Rules that relate fields, such as "production websites need at least two replicas", use the `x-kubernetes-validations` extension, which holds Common Expression Language (CEL) rules and has been stable since Kubernetes 1.29. Each rule is scoped to the place in the schema where it appears, and `self` is bound to the value at that place. Rules see only the current object: no cross-object lookups and no cluster state. The API server compiles and type-checks every rule, and estimates its cost, when the CRD is written, so a broken expression fails the CRD update rather than every later request. <!-- exam-version-literal: historical 1.29 -->

```yaml
spec:
  type: object
  x-kubernetes-validations:
    - rule: "self.tier != 'prod' || self.replicas >= 2"
      messageExpression: "'prod websites need at least 2 replicas'"
      fieldPath: .replicas
  properties:
    replicas:
      type: integer
      default: 1
    tier:
      type: string
      enum: [dev, prod]
      default: dev
      x-kubernetes-validations:
        - rule: "self == oldSelf"
          message: tier is immutable
```

Four optional fields shape the error a caller sees:

- `message` is a fixed error string.
- `messageExpression` builds the string with CEL from the same variables as the rule; when both are set it wins, and the API server falls back to `message` if the expression fails, returns an empty string, or returns a line break.
- `reason` sets the machine-readable failure: `FieldValueInvalid` (the default), `FieldValueForbidden`, `FieldValueRequired`, or `FieldValueDuplicate`, and the HTTP status follows the first failed rule.
- `fieldPath` reports the error at a field below the rule's location instead of at the location itself; it must name an existing field and cannot index arrays.

With the rules above, a `prod` website with one replica is rejected as `The Website "tiny-prod" is invalid: spec.replicas: Invalid value: prod websites need at least 2 replicas`. For a rule on an object or array, a current API server prints only the message after `Invalid value:`, while older documentation examples print the whole object there.

A rule that mentions `oldSelf` is a transition rule. It runs only on updates where an old value exists, so `self == oldSelf` makes a field immutable after creation without blocking the first write. The `optionalOldSelf` field changes that: the rule then also runs on create, with `oldSelf` as a CEL optional value.

Validation ratcheting lets an existing object keep an unchanged invalid value for constraints that support ratcheting. It has been GA and always on since Kubernetes 1.33: on an update, the API server accepts an object that is still invalid as long as every invalid part was not changed by the update. You still cannot change a value into an invalid one. Ratcheting covers most OpenAPI keywords and CEL rules that do not use `oldSelf`; it does not cover transition rules, changes to `required`, the `allOf`, `oneOf`, `anyOf` and `not` keywords, list types and map keys, added or removed property names, and the API server's built-in `metadata` checks. So tightening a `maximum` lets teams keep editing labels on old objects, while adding a new required field breaks every update until the objects are fixed. <!-- exam-version-literal: historical 1.33 -->

### Printer Columns, Field Selectors, and Subresources

Additional printer columns improve the day-two experience. A custom resource might have dozens of fields, but the most useful fields should appear in `kubectl get` without forcing every operator to read YAML. This is especially helpful during exams and incidents, where you need to scan status quickly. Choose columns that help answer operational questions, not every field that exists. Once you define columns, the default AGE column is replaced, so add a `date` column on `.metadata.creationTimestamp` if you still want it.

Printer columns are a small feature with a large usability effect. A certificate list that shows readiness and expiration is easier to operate than one that only shows names. A backup list that shows schedule, last run, and phase is easier to triage than a YAML-only interface. If users constantly need the same `jsonpath` command, that is a signal that the CRD should expose a better column.

```yaml
versions:
  - name: v1
    additionalPrinterColumns:
      - name: Schedule
        type: string
        jsonPath: .spec.cronSpec
      - name: Replicas
        type: integer
        jsonPath: .spec.replicas
      - name: Age
        type: date
        jsonPath: .metadata.creationTimestamp
```

```bash
kubectl get crontabs
# NAME          SCHEDULE       REPLICAS   AGE
# my-cron-job   * * * * */5    3          5m
```

Field selectors filter on the server. Every custom resource supports `metadata.name` and, when namespaced, `metadata.namespace`. Other fields become selectable only when the version lists them under `selectableFields`, at most eight per version; the feature has been GA since Kubernetes 1.32. Selecting on an undeclared field fails with `field label not supported` and the field name, which tells you the CRD, not your command, needs to change. <!-- exam-version-literal: historical 1.32 -->

```yaml
versions:
  - name: v1
    selectableFields:
      - jsonPath: .spec.tier
```

```bash
kubectl get websites --field-selector spec.tier=prod
```

Subresources split responsibilities inside the same custom resource. **Pause and predict:** before running this in a cluster, which writer should update `spec.replicas`, and which writer should update `status.replicas`?

<details>
<summary>Who writes spec, and who writes status</summary>

Users write desired state under `spec`, and controllers write observed state under `status`.

</details>

The `status` subresource lets controllers update observed state without racing with users who edit desired state under `spec`. The `scale` subresource lets generic tooling scale a custom resource when the CRD maps the desired and observed replica paths.

The spec-status split is one of the most important Kubernetes habits to preserve in custom APIs. With the status subresource enabled, writes to the main resource ignore changes to `status`, writes to `/status` ignore everything except `status`, and `metadata.generation` increases for every change except changes to `metadata` or `status`. When those responsibilities blur, field ownership becomes confusing and automation starts overwriting user intent. A clean status model lets users ask practical questions: has the controller seen my latest generation, what phase is it in, and what condition explains the current block?

```yaml
versions:
  - name: v1
    subresources:
      status: {}           # Enable /status subresource
      scale:               # Enable /scale for kubectl scale
        specReplicasPath: .spec.replicas
        statusReplicasPath: .status.replicas
```

```bash
# Generic scaling through /scale
kubectl scale crontab my-cron-job --replicas=5

# Writing observed state the way a controller does
kubectl patch crontab my-cron-job --subresource=status --type=merge -p '{"status":{"replicas":5}}'
```

The schema fragment above declares no `status`. It shows the command shape. The exercise CRD declares `status` before any task writes it.

`specReplicasPath` must point under `.spec` and `statusReplicasPath` under `.status`. A HorizontalPodAutoscaler also needs `labelSelectorPath`, which tells it how to find the Pods the custom resource manages.

### Scope

Scope is a design decision about ownership. Namespaced custom resources fit application or team-owned intent, such as a certificate for one namespace, a database for one service, or an application deployment policy. Cluster-scoped resources fit shared infrastructure, such as a cluster issuer, storage profile, global policy, or node-level integration. The wrong scope creates either unnecessary duplication or excessive centralization.

Scope also changes the security model. Namespaced resources can usually be delegated with Roles and RoleBindings, which lets teams manage their own instances without touching other namespaces. Cluster-scoped resources need ClusterRoles and cluster-wide names, so they should represent concepts that truly cross namespace boundaries. If you are unsure, ask where ownership and blast radius belong. The answer often tells you the correct scope before any YAML is written.

```yaml
# Namespaced: resources exist within a namespace
scope: Namespaced
# kubectl get crontabs -n myapp

# Cluster-scoped: resources are cluster-wide (like Nodes, PVs)
scope: Cluster
# kubectl get clusterissuers (cert-manager example)
```

`apiextensions.k8s.io/v1` has no default for `spec.scope`; every CRD states it.

| Scope | Use When | Examples |
|-------|----------|----------|
| **Namespaced** | Resource belongs to a team/app | Certificate, Database, Application |
| **Cluster** | Resource is shared/global | ClusterIssuer, StorageProfile |

### Deletion, Finalizers, and Versions

Deleting a CRD is a lifecycle event, not a harmless cleanup command. The CRD carries the `customresourcecleanup.apiextensions.k8s.io` finalizer, and when you delete it the API server stops accepting new objects of that type and deletes every existing custom resource before the CRD itself goes away. Objects created by an operator, such as Secrets or Deployments, may or may not be deleted depending on owner references, finalizers, and controller behavior. **Pause and predict:** if a CRD is deleted before the operator has removed its finalizers, what evidence would you look for to confirm which resources survived, and which evidence would be gone with the custom resource type?

<details>
<summary>Check your prediction</summary>

The custom resources whose finalizers are still set cannot finish deleting, so the CRD stays in a terminating state and waits for them; once they are gone, the type disappears with them. Child objects may remain, so look for terminating objects, leftover owner references, surviving Secrets, surviving Deployments, and any operator logs or events that explain how far cleanup progressed.

</details>

**Lesson advice.**

Uninstall needs the same care as install, because a finalizer can hold an object after the first delete, especially when a custom API represents stateful infrastructure rather than a disposable training object.

- Finalizers are another reason custom resources are more than simple YAML files.
- A finalizer is a domain-qualified string in `metadata.finalizers`, such as `stable.example.com/cleanup`, that blocks deletion until a controller finishes cleanup, such as removing external cloud resources or taking a final backup.
- The first delete request only sets `metadata.deletionTimestamp`; after that, finalizers can be removed but not added, and the object disappears when the list is empty.
- That makes deletion safer, but it also creates failure modes: if the controller is gone and the finalizer remains, the resource stays stuck in a terminating state, and a CRD whose instances are stuck shows a `Terminating` condition with reason `InstanceDeletionInProgress` or `InstanceDeletionCheck`.
- The fix should be deliberate because removing a finalizer tells Kubernetes to stop waiting for cleanup that may never have happened.

A CRD serves one or more versions and stores exactly one.

- The CRD records every version that has ever been the storage version in `status.storedVersions`.
- Mature APIs use multiple served versions to move users gradually from one shape to another.
- With the default `None` conversion strategy only `apiVersion` changes between versions; a schema change that needs custom conversion logic calls for a conversion webhook (`strategy: Webhook`).
- **Lesson advice.**

  When a custom resource manifest fails, check whether its version is served and which version the CRD stores.
- In production, you need a migration plan before removing a version: stop serving it, rewrite stored objects at the new storage version, and only then drop it from `spec.versions`, which the API server refuses while the version is still listed in `status.storedVersions`.
- Kubernetes 1.37 makes storage version migration GA: the `storagemigration.k8s.io/v1` API is enabled by default, a `StorageVersionMigration` object rewrites every stored object of a resource, and once it succeeds the old version is removed from the CRD's `status.storedVersions`. <!-- exam-version-literal: historical 1.37 -->

**Lesson advice.**

Treat CRD backups as part of cluster recovery. Backing up etcd may preserve custom resources, but GitOps manifests are often the faster human recovery path because they show which objects should exist and why. Exporting a CRD alone is not enough; you also need the custom resource instances and the operator configuration that gives them behavior. This is especially important before uninstalling an operator, because uninstall steps may remove CRDs and therefore the custom resources they define.

## Exam-Relevant Inspection and Troubleshooting

The most reliable CRD troubleshooting sequence starts with discovery. Ask whether the type exists, which group and version it belongs to, whether it is namespaced, and which short names are available. `kubectl api-resources` answers many of these questions without forcing you to read the full CRD. When a manifest fails with "no matches for kind", compare its `apiVersion` and `kind` to discovery output before chasing controller logs; `kubectl` adds the hint `ensure CRDs are installed first` to that error for a reason.

After discovery, separate object existence from object readiness. A custom resource can exist, be syntactically valid, and still represent work that has not completed. Read `metadata.generation` and any status field that records the observed generation if the operator provides one. If the observed generation lags behind, the controller may not have processed the latest spec. If generations match but a condition is false, the operator has processed the request and is telling you why it cannot finish.

```bash
# List all CRDs (wide adds group, kind, short names and Established)
kubectl get crd -o wide

# Get details about a CRD
kubectl describe crd certificates.cert-manager.io

# See the full CRD definition
kubectl get crd certificates.cert-manager.io -o yaml

# Read the schema of a custom resource field by field
kubectl explain certificates.spec
kubectl explain certificates.spec --recursive
```

`kubectl explain` works on custom resources because the API server publishes each CRD's structural schema as OpenAPI v3, the same document `kubectl` uses for client-side checks. Required fields carry `-required-` in its output, so it is often the fastest way to learn what a custom resource expects when the vendor documentation is not at hand.

Custom resource inspection comes next. A successful `kubectl get` proves the object exists, but `kubectl describe` and `kubectl get -o yaml` show the fields that matter during diagnosis. Look for `status.conditions`, events, observed generation, finalizers, `deletionTimestamp`, owner references, and whether the object is in the namespace you expect.

**Lesson advice.** Read status conditions before controller logs: they live on the object the user can already get.

Events are useful, but they are not a durable database of everything that happened. They can expire, and high-volume clusters can make them noisy. Status conditions tend to be more stable because they live on the object and are updated by the controller. Logs then give the controller's detailed view, especially when an external system rejects a request. Use all three sources together: events for recent hints, status for current state, and logs for controller reasoning.

```bash
# List custom resources
kubectl get <resource-name> -A

# Get specific resource
kubectl get certificate my-cert -o yaml

# Edit custom resource
kubectl edit certificate my-cert

# Delete custom resource
kubectl delete certificate my-cert
```

API discovery also helps you avoid guessing plural names. The kind may be `Certificate`, but the resource may be `certificates`; the kind may be `PrometheusRule`, but the resource name may be `prometheusrules`. The API group identifies the owning extension project, which helps you find the right documentation, controller Deployment, and RBAC rules when behavior is missing.

Plural names and short names can be deceptively important under time pressure. If a command fails because you guessed the wrong resource name, the error may look like a missing CRD even though the API is healthy. `kubectl api-resources` is faster and safer than guessing. It shows the resource name, short names, API group and version, namespaced status, and kind in one place, which is exactly the information you need to form the next command correctly.

```bash
# List all resource types (including custom)
kubectl api-resources

# Filter by group
kubectl api-resources --api-group=cert-manager.io

# Show only namespaced, or only cluster-scoped, types
kubectl api-resources --namespaced=true
kubectl api-resources --namespaced=false
```

**Lesson advice.** Do not stop once the CRD exists. If behavior is missing, inspect the controller Deployment, its logs, its leader election status if applicable, and the permissions on its ServiceAccount.

The CRD only proves the API server can store the object. A controller can fail quietly from the learner's perspective because the custom resource still appears healthy until you inspect its status or events.

Hypothetical scenario: a team applies a `ServiceMonitor`, but Prometheus never starts scraping the service.

**Lesson advice.**

A good diagnostic path is to verify the `servicemonitors.monitoring.coreos.com` CRD, list the `ServiceMonitor` in the right namespace, check labels against the Prometheus resource selector, inspect Prometheus Operator logs, and confirm RBAC allows the operator to read the namespace. Jumping straight to pod restarts skips the declarative contract that the operator is actually watching.

The same process works for validation failures. If the API server rejects the object, read the field path in the error and compare it with the CRD schema and its `x-kubernetes-validations` rules. If the object is accepted but the operator reports `Ready=False`, read status conditions and events. If status never changes, check whether the controller has the `update` or `patch` permission on the resource's status subresource. Each symptom points to a different boundary.

RBAC failures deserve special attention because they can look like operator bugs. A controller may have permission to list custom resources but not to create a child Secret, update a status subresource, or watch resources in another namespace. The resulting error usually appears in controller logs, and sometimes in status conditions. When a custom resource stays pending with no obvious schema problem, check the ServiceAccount, Roles, ClusterRoles, and bindings that belong to the operator, and test them with `kubectl auth can-i --as=system:serviceaccount:<namespace>:<name>`.

Admission can add another layer. Some operators install validating or mutating webhooks for their custom resources, and a cluster may also run ValidatingAdmissionPolicy (stable since Kubernetes 1.30) or MutatingAdmissionPolicy rules that match them, so an apply can fail even when the CRD schema looks permissive. The error message usually names the webhook or policy, which tells you the request reached admission but was rejected by extension logic. That is different from a missing CRD and different from a reconciliation failure after storage. Place the symptom on the request path before choosing a fix. <!-- exam-version-literal: historical 1.30 -->

## Patterns & Anti-Patterns

**Lesson advice.**

Good CRD design starts with a stable user-facing contract and hides unstable implementation details behind the controller. A learner should be able to read the custom resource and understand intent without knowing every generated child object. When the CRD mirrors every field in a Deployment or StatefulSet, it stops simplifying operations and becomes a second, less familiar API for the same problem.

**Lesson advice.**

Use these patterns when they make the cluster easier to operate, not merely because custom resources are available. CRDs are best when they encode reusable operational intent: certificate issuance, backup policy, database lifecycle, monitoring target discovery, or a platform-specific application abstraction. The operator then owns the procedural work that humans would otherwise repeat and forget during stressful moments.

**Lesson advice.**

A strong pattern is to design from the runbook backward. If an on-call engineer needs to answer whether a backup is scheduled, last completed, currently failing, or blocked by credentials, those answers should appear in fields, status conditions, printer columns, or related events. The CRD is not just a developer input format; it is also an operations surface. That perspective produces APIs that are easier to debug after the original author has moved on.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Intent-focused CRD | Teams need a simple resource such as `Certificate`, `Database`, or `BackupPolicy` | The CRD describes the desired outcome while the operator handles details | Keep the spec small and version it carefully as usage grows |
| Validation at the API boundary | Mistakes in a manifest are cheap to reject and expensive to reconcile | OpenAPI keywords and CEL rules reject bad input at apply time with a field path | Rely on ratcheting when tightening rules, and avoid new required fields on a live API |
| Status conditions | Users need to diagnose asynchronous work | Conditions expose observed state without changing desired state | Standardize condition names so dashboards and runbooks stay consistent |
| Namespaced ownership | Application teams own instances independently | RBAC and quotas can follow namespace boundaries | Provide cluster-scoped templates or issuers for shared defaults |
| Printer columns | Operators need fast `kubectl get` triage | Important fields appear in lists without reading full YAML | Avoid exposing volatile internals that change every reconcile loop |

Anti-patterns usually come from treating CRDs as either too magical or too trivial. They are not magic because a controller must still reconcile behavior. They are not trivial because once a CRD is widely used, changing schema, versions, and deletion behavior becomes API maintenance. A careless CRD can create long-lived operational debt because every GitOps repo, script, and user's muscle memory depends on it.

Another anti-pattern is hiding all errors in controller logs. Logs are necessary for maintainers, but API users should not need cluster-admin access to learn why their object is not ready.

**Lesson advice.** Put the reason an object is not ready into status conditions, events, and validation messages, so the person who can fix the manifest can see it without reading controller logs. That converts asynchronous work into a supportable API conversation.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| CRD without controller for behavior | Users create valid objects that never affect workloads | Either install the operator or document the CRD as data-only |
| Overloaded spec fields | The CRD becomes a copy of every underlying Kubernetes object | Expose intent and let the controller choose implementation details |
| No status subresource | Controllers and users race over the same object fields | Enable `status` and put observed state under `.status` |
| Unsafe CRD deletion | All custom resources of that type disappear unexpectedly | Back up manifests, delete instances intentionally, and understand finalizers |
| Removing a stuck finalizer by reflex | External resources the controller was cleaning up are left behind with nothing tracking them | Restore the controller first; remove the finalizer only after confirming cleanup by other means |

## Decision Framework

**Lesson advice.**

Choosing a CRD is an API design decision. Use one when the resource represents a durable concept in your platform, users need Kubernetes-native workflows, and a controller can reliably turn desired state into observed state. Avoid one when a simpler built-in resource, Helm chart value, ConfigMap, or documentation convention solves the problem without introducing a new API surface and lifecycle.

**Lesson advice.**

The question "could we build this as a CRD?" is less useful than "who benefits from this becoming an API?" If one team applies one manifest twice a year, a CRD may be ceremony. If many teams repeat a risky sequence every week, a CRD plus operator can remove toil and reduce mistakes. The stronger the operational knowledge behind the workflow, the stronger the case for an operator rather than a static template.

```
Need a new Kubernetes-facing abstraction?
        |
        v
Is the desired state durable and reusable across teams?
        |-- no --> Prefer built-in resources, Helm values, or a ConfigMap.
        |
       yes
        v
Does something need to reconcile or validate asynchronous work?
        |-- no --> A CRD may be data-only, but document that clearly.
        |
       yes
        v
Can you operate the controller, RBAC, upgrades, and status model?
        |-- no --> Use an existing operator or narrow the problem first.
        |
       yes
        v
Design a CRD with schema, CEL rules, scope, status, printer columns, and versioning.
```

**Lesson advice.**

The decision should also include who will be on call. A custom API can make application teams faster, but the platform team now owns API compatibility, controller health, upgrade paths, and documentation. If the abstraction saves ten teams from repeating risky manual procedures, that tradeoff is often worth it. If it hides two YAML fields behind a new controller, the operational cost usually outweighs the benefit.

**Lesson advice.**

Use the following final test before introducing a new custom API: can you explain the desired state in one or two sentences, can you validate the safest parts at admission time, can you expose progress through status, and can you recover if the controller is unavailable? If the answer is yes, you likely have a real Kubernetes extension. If the answer is no, narrow the API or choose a simpler mechanism until ownership is clearer.

| Choice | Use It When | Avoid It When |
|--------|-------------|---------------|
| Built-in resource | Kubernetes already models the thing directly | Users need a domain concept that spans several resources |
| Helm values | Installation-time templating is enough | The desired state must be watched and reconciled after install |
| ConfigMap | Consumers only need static configuration | You need validation, status, RBAC by resource type, or watches |
| CRD plus operator | The platform needs a durable API and active reconciliation | No team can own controller operations and version compatibility |

## Did You Know?

- `apiextensions.k8s.io/v1` has been available since Kubernetes 1.16, and the older `v1beta1` CRD API has not been served since 1.22, so every CRD a current cluster accepts declares its scope and a structural schema for each version. <!-- exam-version-literal: historical 1.16 1.22 -->
- A CRD can serve several versions while storing one version, which lets API authors migrate clients gradually instead of breaking every manifest at once.
- Operator SDK, Kubebuilder, and controller-runtime all build on the same Kubernetes watch and reconcile ideas, even though they package scaffolding differently.
- Finalizers are ordinary strings in metadata, but they can block deletion until a controller removes them after cleanup; the API server even warns when a finalizer name on a custom resource is not domain-qualified.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Creating a custom resource before the CRD | The API server has no registered kind or discovery entry yet | Install the CRD first, wait for `Established`, then reapply the custom resource |
| Using the wrong API group or version | Manifests are copied from another operator release or old documentation | Check `kubectl api-resources` and `kubectl get crd <name> -o yaml` for the served versions |
| Expecting a CRD to create workloads by itself | The CRD stores desired state, but no reconciliation logic is running | Install and verify the operator controller, then inspect custom resource status |
| Deleting a CRD before deleting instances | The type and its custom resources are removed together | Export or back up instances, delete them intentionally, and understand finalizers before CRD removal |
| Assuming every custom resource is namespaced | Some platform resources are cluster-scoped and ignore `-n` | Check `kubectl api-resources --namespaced=false` or read `spec.scope` on the CRD |
| Ignoring status conditions | Operators often report useful failures on the custom resource, not only in logs | Use `kubectl describe` and inspect `.status.conditions`, events, and observed generation |
| Reading an unknown-field error as a controller bug | `kubectl` validates strictly by default, so a typo fails at the API server | Fix the field name, using `kubectl explain` to see the schema |
| Granting the operator broad cluster-admin permissions | It is faster during installation but risky during incidents and audits | Use the documented RBAC, then narrow permissions to the resources and subresources it reconciles |
| Changing CRD schemas casually | Existing manifests, GitOps pipelines, and stored objects depend on the API contract | Version the API, rely on ratcheting only for compatible tightening, and test upgrades before rollout |

## Quiz

<details>
<summary>1. Your team applies a <code>Database</code> custom resource and it is accepted, but no StatefulSet appears. What do you check first, and why?</summary>

Start by proving which layer is working. The accepted custom resource means the CRD exists and the API server can store the object, so the next checks are the operator Deployment, its logs, its ServiceAccount permissions, and the custom resource status or events. A CRD alone does not create a StatefulSet, so repeatedly editing the custom resource is unlikely to help until a controller is watching and reconciling it. If status is empty, also check whether the controller has permission to update the status subresource.

</details>

<details>
<summary>2. A manifest fails with <code>no matches for kind "Certificate" in version "cert-manager.io/v1"</code>. How would you debug the API side before investigating cert-manager logs?</summary>

First run `kubectl get crd | grep cert-manager` and `kubectl api-resources --api-group=cert-manager.io` to confirm the CRD is installed and serving the expected version. If the CRD is missing, install or repair cert-manager before applying the resource. If the group exists but the version differs, update the manifest to a served version or upgrade the CRD according to the vendor documentation. Controller logs are secondary here because `kubectl` could not even map the kind to a resource, so no request reached a controller.

</details>

<details>
<summary>3. A platform engineer proposes a cluster-wide <code>BackupPolicy</code> CRD but sets <code>scope: Namespaced</code>. What operational problems should you raise?</summary>

Namespaced scope would force every namespace to duplicate what is meant to be a shared policy, increasing drift and making audit results harder to interpret. It also changes RBAC and command behavior because users would need namespace-specific permissions and `kubectl` commands. If the policy truly governs the whole cluster, `scope: Cluster` is the clearer API, with ClusterRoles and globally unique names. If teams need local overrides, use a separate namespaced resource or fields that reference a cluster-scoped policy.

</details>

<details>
<summary>4. You delete <code>certificates.cert-manager.io</code> while many <code>Certificate</code> resources exist. What survives, what is lost, and what recovery path is realistic?</summary>

Deleting the CRD removes the custom resources of that type because the API type is gone; if any of them still carries a finalizer, the CRD waits in a terminating state until those finalizers are removed. Secrets already written by cert-manager may continue to exist and keep serving existing TLS traffic, but the desired certificate objects and renewal intent are gone. Recovery usually means reinstalling the CRD and recreating the `Certificate` manifests from Git or backup. This is why CRD deletion should be treated as API removal, not ordinary cleanup.

</details>

<details>
<summary>5. A <code>CronTab</code> custom resource is rejected because <code>spec.replicas</code> is <code>15</code>, but the team insists the operator could handle that value. Where should the fix be made?</summary>

The rejection happened at the API validation boundary, so the manifest or CRD schema must change before the operator is involved. If replicas above `10` are truly valid, update the CRD schema through a planned API change and test stored objects and clients. If the limit is intentional, the team should correct the custom resource to fit the contract. Operators should not be expected to reconcile objects the API server refuses to store.

</details>

<details>
<summary>6. Prometheus is not scraping a service after a <code>ServiceMonitor</code> is created. Which CRD and operator-specific clues help you diagnose the problem?</summary>

Confirm that the `servicemonitors.monitoring.coreos.com` CRD exists and the `ServiceMonitor` is in the namespace expected by the Prometheus resource. Then compare labels and selectors between the `ServiceMonitor` and the `Prometheus` custom resource because the operator may only select monitors with matching labels. Inspect the Prometheus Operator logs and the status of related resources for reconciliation errors. This path checks the declarative link before assuming the workload pods are the problem.

</details>

<details>
<summary>7. An operator-managed Deployment is manually scaled from two replicas to five, but later returns to two. What does this tell you about reconciliation?</summary>

It shows that the operator treats the custom resource as the source of truth and repairs drift in child resources. Manual changes to generated objects may appear to work briefly, but the next reconciliation loop compares actual state with desired state and updates the child object back to the declared value. The durable fix is to edit the custom resource field that controls replicas, if the CRD exposes one. This is expected behavior, not the Deployment controller fighting the user by itself.

</details>

<details>
<summary>8. A CRD author lowers the <code>maximum</code> of <code>spec.replicas</code> from 10 to 6. A team can still add a label to an old object that stores 8 replicas, but changing it to 9 is rejected. Why, and what change would have broken their label edits too?</summary>

Validation ratcheting lets an update through when every invalid part of the object was left unchanged. The label edit leaves `spec.replicas: 8` untouched, so the new maximum does not block it; changing the value to 9 touches the field, so the new rule applies and the update fails with a `spec.replicas` error. Adding a new entry under `required`, or a transition rule that uses `oldSelf`, is not ratcheted, so that kind of change would have rejected every update, including the label edit, until the object was fixed.

</details>

## Hands-On Exercise

In this exercise you will install a `Website` CRD with a structural schema, CEL rules, printer columns, a selectable field, and status and scale subresources, then trigger each kind of rejection, run a small educational operator, and watch finalizers hold up deletion of a custom resource and of the CRD itself. No task pulls a container image: the operator's child objects are ConfigMaps, so the only image the exercise needs is the kind node image.

The expected results below are what the lab proof on kind checks for the Kubernetes 1.37 version that proof pins: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

A platform team wants a `Website` API. Each site names a URL, a tier, and a replica count, and the cluster should reject a bad request, show the important fields in `kubectl get`, and keep a ConfigMap in step with the object. Tasks 1 through 6 are that request. You decide what each result proves. Read each task as a miniature troubleshooting lab, not just a typing exercise. After each apply, ask which component accepted the request and which component, if any, is expected to act on it. When an object does not appear, use discovery. When an object is rejected, use the schema and its rules. When an object exists but nothing else changes, use the controller path. That repetition is the point of the lab.

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses a second run in this shell, checks the client and Docker, records the daemon, and creates a private kind cluster plus the helpers the tasks use.

<details>
<summary>What Setup checks, and what a refusal means</summary>

- The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names.
- It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. <!-- exam-version-literal: example 1.36 1.38 -->
- Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster.
- It makes a private, empty directory with `mktemp -d` and derives a cluster name from that directory's random suffix.
- It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed.
- It then creates the `crd-lab` namespace.
- The block defines `crdlab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `crd-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory.
- It also defines `crdlab_wait_discovery`, which tries up to 30 times, sleeping two seconds between attempts, until fresh discovery lists exactly the resources a task expects: a CRD's `Established` condition does not guarantee that discovery has caught up, in either direction.
- It accepts an answer only when `kubectl` itself succeeded, so a failed call, which prints nothing, never counts as the empty list a task waits for.

</details>

```bash
crdlab() {
  command kubectl --kubeconfig "${CRDLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$CRDLAB_DIR/cache" \
    --context "kind-${CRDLAB_CLUSTER:?run the Setup block first}" --namespace crd-lab "$@"
}
crdlab_wait_discovery() {  # usage: crdlab_wait_discovery <api group> <expected `-o name` output, or ''>
  local attempt names
  for attempt in {1..30}; do
    if names=$(crdlab api-resources --api-group="$1" -o name) && [[ $names == "$2" ]]; then
      return 0
    fi
    sleep 2
  done
  echo "Discovery for $1 did not show '${2:-nothing}' within a minute." >&2
  return 1
}
crdlab_must_fail() {  # usage: crdlab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
crdlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CRDLAB_CREATED:-} || -n ${CRDLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CRDLAB_CLUSTER:-unknown}'; run crdlab_cleanup first." >&2; false
elif [[ -z $crdlab_minor || $crdlab_minor -lt 36 || $crdlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${crdlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! CRDLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CRDLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CRDLAB_DOCKER_ID; false
else
  CRDLAB_DIR=$(mktemp -d /tmp/cka-crdlab.XXXXXXXX) &&
    CRDLAB_CLUSTER=cka-crdlab-$(printf %s "${CRDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$CRDLAB_DOCKER_ID" > "$CRDLAB_DIR/docker-id" &&
    printf 'CRDLAB_DIR=%s\nCRDLAB_CLUSTER=%s\nCRDLAB_DOCKER_ID=%s\n' "$CRDLAB_DIR" "$CRDLAB_CLUSTER" "$CRDLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CRDLAB_CLUSTER" \
      --kubeconfig "$CRDLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    CRDLAB_CREATED=true &&
    command kubectl --kubeconfig "$CRDLAB_DIR/kubeconfig" --cache-dir "$CRDLAB_DIR/cache" \
      --context "kind-$CRDLAB_CLUSTER" create namespace crd-lab &&
    crdlab version
fi
```

Continue only when Setup printed the three `CRDLAB_` lines, kind reported the cluster ready, the namespace was created, and the server version is `v1.37.0`. Stop if `kind create cluster` fails, and use the matching recovery below.

<details>
<summary>If Setup fails</summary>

- Continue only when the block printed the `CRDLAB_DIR=...`, `CRDLAB_CLUSTER=...` and `CRDLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/crd-lab created` appeared, and `crdlab version` shows a server version of `v1.37.0`.
- Stop if `kind create cluster` fails.
- If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$CRDLAB_DIR/docker-id"); rm -f "$CRDLAB_DIR/docker-id" && rmdir "$CRDLAB_DIR" && unset CRDLAB_DIR CRDLAB_CLUSTER CRDLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CRDLAB_DIR/docker-id"; false; }`, and run Setup again for a new name.
- For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$CRDLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name.
- When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup.
- If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers.
- If the name is listed and you know this run created the cluster, run `CRDLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created it, keep the run directory and stop.
- If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$CRDLAB_DIR/kubeconfig"; kept_id=$(<"$CRDLAB_DIR/docker-id"); rm -f "$CRDLAB_DIR/docker-id" && rmdir "$CRDLAB_DIR" && unset CRDLAB_DIR CRDLAB_CLUSTER CRDLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CRDLAB_DIR/docker-id"; false; }`.

</details>

`crdlab` refuses to run when `CRDLAB_DIR` or `CRDLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `CRDLAB_DIR: run the Setup block first` and runs nothing. CRDs are cluster-scoped, so `crdlab` commands on `crd` objects ignore its namespace; they still use this run's kubeconfig and context.

### Task 1: Prove the Type Is Missing, Then Install the Website CRD

Start from an empty API: try to create a `Website` before its CRD exists, then install the CRD and prove discovery from four angles. The CRD declares `spec.url` as required, bounds and defaults `spec.replicas`, limits `spec.tier` to `dev` or `prod`, adds a CEL rule that relates tier and replicas, makes `tier` immutable, and enables printer columns, a selectable field, and the status and scale subresources.

```bash
crdlab get crd
crdlab_must_fail 'no matches for kind "Website" in version "stable.example.com/v1"' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: shop
spec:
  url: https://shop.example.com
EOF
```

Expected results: `No resources found`, because a new kind cluster has no CRDs. The apply fails before anything reaches the API server's storage, with an error that ends in `no matches for kind "Website" in version "stable.example.com/v1"` and a second line, `ensure CRDs are installed first`. Each expected refusal in this exercise runs through `crdlab_must_fail`, which passes only when the command fails and its output contains the text the task names, and which keeps that command inside an `if`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the command succeeded or failed with a different message, so stop and explain it.

```bash
crdlab apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: websites.stable.example.com
spec:
  group: stable.example.com
  scope: Namespaced
  names:
    plural: websites
    singular: website
    kind: Website
    shortNames:
      - ws
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          required:
            - spec
          properties:
            spec:
              type: object
              required:
                - url
              x-kubernetes-validations:
                - rule: "self.tier != 'prod' || self.replicas >= 2"
                  messageExpression: "'prod websites need at least 2 replicas'"
                  fieldPath: .replicas
              properties:
                url:
                  type: string
                replicas:
                  type: integer
                  minimum: 1
                  maximum: 10
                  default: 1
                tier:
                  type: string
                  enum:
                    - dev
                    - prod
                  default: dev
                  x-kubernetes-validations:
                    - rule: "self == oldSelf"
                      message: tier is immutable
            status:
              type: object
              properties:
                phase:
                  type: string
                configMap:
                  type: string
                replicas:
                  type: integer
                observedGeneration:
                  type: integer
      subresources:
        status: {}
        scale:
          specReplicasPath: .spec.replicas
          statusReplicasPath: .status.replicas
      selectableFields:
        - jsonPath: .spec.tier
      additionalPrinterColumns:
        - name: URL
          type: string
          jsonPath: .spec.url
        - name: Tier
          type: string
          jsonPath: .spec.tier
        - name: Replicas
          type: integer
          jsonPath: .spec.replicas
        - name: Phase
          type: string
          jsonPath: .status.phase
        - name: Age
          type: date
          jsonPath: .metadata.creationTimestamp
EOF
crdlab wait --for=condition=Established crd/websites.stable.example.com --timeout=60s
crdlab_wait_discovery stable.example.com websites.stable.example.com
crdlab get crd websites.stable.example.com
crdlab get crd websites.stable.example.com -o wide
crdlab api-resources --api-group=stable.example.com
crdlab_tries=0
until crdlab explain websites.spec >/dev/null 2>&1 || (( ++crdlab_tries >= 15 )); do sleep 2; done
crdlab explain websites.spec
```

Expected results: `customresourcedefinition.apiextensions.k8s.io/websites.stable.example.com created`, then `condition met`, then `crdlab_wait_discovery` returns without output once discovery lists `websites.stable.example.com`, usually at once. If it prints its timeout message instead, the API server has not published the type: describe the CRD and read its conditions before going on. `get crd` prints one row with SCOPE `Namespaced`, VERSIONS `v1(storage)`, and a CREATED AT timestamp; the wide form adds GROUP `stable.example.com`, KIND `Website`, SHORTNAMES `ws`, and ESTABLISHED `true`. `api-resources` lists `websites` with short name `ws`, APIVERSION `stable.example.com/v1`, NAMESPACED `true`, and KIND `Website`. `explain` names group `stable.example.com`, kind `Website`, and version `v1`, and lists the `replicas`, `tier`, and `url` fields with `url` marked `-required-`. If `explain` cannot find the resource yet, the published schema is a few seconds behind the CRD, so the block first retries `explain` quietly every 2 seconds, at most 15 times, and then runs it once more to print the answer.

<details>
<summary>Solution notes</summary>

The failed apply and the successful one bracket the whole discovery story: before the CRD exists, `kubectl` cannot map the kind to a resource at all, and after it is established, four independent views (the CRD table, its wide form, discovery, and the published schema) agree on the type. If any of them disagrees with the manifest, fix the CRD before creating instances.

</details>

### Task 2: Create Websites, Read Defaults, and Trigger Schema Rejections

Create two valid objects, one of them with almost no fields so you can see the defaults, then send four invalid ones. Predict the field path in each error before you run it.

```bash
crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: shop
spec:
  url: https://shop.example.com
  tier: prod
  replicas: 8
---
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: blog
spec:
  url: https://blog.example.com
EOF
crdlab get websites
crdlab get website blog -o jsonpath='{.spec.replicas} {.spec.tier}{"\n"}'
```

Expected results: `website.stable.example.com/shop created` and `website.stable.example.com/blog created`. The list uses the printer columns: NAME, URL, TIER, REPLICAS, PHASE, AGE, with `shop` showing `prod` and `8`, `blog` showing `dev` and `1`, and no PHASE value for either, because nothing has written status yet. The jsonpath line prints `1 dev`: both values came from schema defaults.

```bash
crdlab_must_fail 'spec.replicas in body should be less than or equal to 10' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: too-big
spec:
  url: https://big.example.com
  replicas: 15
EOF
crdlab_must_fail 'Unsupported value: "staging"' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: staging-site
spec:
  url: https://staging.example.com
  tier: staging
EOF
crdlab_must_fail 'unknown field "spec.colour"' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: typo
spec:
  url: https://typo.example.com
  colour: blue
EOF
crdlab_must_fail 'spec.url: Required value' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: no-url
spec:
  tier: dev
EOF
crdlab get websites
```

Expected results, one error per apply: `The Website "too-big" is invalid: spec.replicas: Invalid value: 15: spec.replicas in body should be less than or equal to 10`; `The Website "staging-site" is invalid: spec.tier: Unsupported value: "staging": supported values: "dev", "prod"`; an error for `typo` that contains `strict decoding error: unknown field "spec.colour"`, because `kubectl` validates strictly by default; and `The Website "no-url" is invalid: spec.url: Required value`. The final list still shows only `shop` and `blog`.

<details>
<summary>Solution notes</summary>

Every rejection names a field path under `spec`, which places all four failures at the API validation boundary: no controller was involved, and none of these objects was stored. The unknown-field error is the only one that depends on the client: with `--validate=false` the API server would have accepted `typo` and silently pruned `colour`.

</details>

### Task 3: Exercise the CEL Rules, Then Tighten the Schema Safely

Send an object that breaks the cross-field rule, try to change an immutable field, then lower the replica maximum from 10 to 6 while `shop` still stores 8 and see what ratcheting allows.

```bash
crdlab_must_fail 'prod websites need at least 2 replicas' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: tiny-prod
spec:
  url: https://tiny.example.com
  tier: prod
EOF
crdlab_must_fail 'tier is immutable' crdlab patch website shop --type=merge -p '{"spec":{"tier":"dev"}}'
```

Expected results: `The Website "tiny-prod" is invalid: spec.replicas: Invalid value: prod websites need at least 2 replicas`. The rule sits on `spec`, but `fieldPath` reports it at `spec.replicas`. The patch fails with `The Website "shop" is invalid: spec.tier: Invalid value: "dev": tier is immutable`, from the transition rule.

```bash
crdlab patch crd websites.stable.example.com --type=json \
  -p '[{"op":"replace","path":"/spec/versions/0/schema/openAPIV3Schema/properties/spec/properties/replicas/maximum","value":6}]'
crdlab_tries=0
until crdlab_must_fail 'should be less than or equal to 6' crdlab patch website shop --type=merge -p '{"spec":{"replicas":9}}' --dry-run=server >/dev/null 2>&1 || (( ++crdlab_tries >= 15 )); do sleep 2; done
crdlab_must_fail 'should be less than or equal to 6' crdlab patch website shop --type=merge -p '{"spec":{"replicas":9}}' --dry-run=server
```

Expected results: `customresourcedefinition.apiextensions.k8s.io/websites.stable.example.com patched`, then a rejected server dry run: `The Website "shop" is invalid: spec.replicas: Invalid value: 9: spec.replicas in body should be less than or equal to 6`. The dry run stores nothing. If it is accepted instead, printing `patched (server dry run)` and an `UNEXPECTED:` line, the API server has not loaded the new schema yet, so the block first retries only that dry run quietly every 2 seconds, at most 15 times, and then runs it once more to print the rejection.

```bash
crdlab label website shop owner=web-team
crdlab patch website shop --type=merge -p '{"spec":{"replicas":4}}'
crdlab get website shop
```

Expected results: `website.stable.example.com/shop labeled`, even though `shop` still stores 8 replicas, which the tightened schema forbids: the label update left `spec.replicas` unchanged, so ratcheting accepts it. Then `website.stable.example.com/shop patched`, and the list shows `shop` with 4 replicas.

<details>
<summary>Solution notes</summary>

The two CEL rules show the difference between a rule about the current object and a rule about a change. Ratcheting then shows why tightening an existing field is usually safe for a live API: old objects keep working until someone touches the invalid field, and the first write that does touch it must make it valid.

</details>

### Task 4: Prove which writes bump generation

A reviewer asks you to prove, on the `shop` Website from Task 3, which writes change `metadata.generation` and which leave it alone. Decide that before you open the commands. Which of these moves it: a status write through `/status`, a status write through the main resource, and a scale? And which fields can `--field-selector` filter on?

<details>
<summary>Hint: commands that test the selector, status, and scale</summary>

```bash
crdlab get websites --field-selector spec.tier=prod
crdlab_must_fail 'field label not supported: spec.url' crdlab get websites --field-selector spec.url=https://shop.example.com
crdlab get website shop -o jsonpath='{.metadata.generation}{"\n"}'
crdlab patch website shop --subresource=status --type=merge -p '{"status":{"phase":"Pending"}}'
crdlab patch website shop --type=merge -p '{"status":{"phase":"Hacked"}}'
crdlab get website shop -o jsonpath='{.status.phase} {.metadata.generation}{"\n"}'
crdlab scale website shop --replicas=5
crdlab get website shop -o jsonpath='{.spec.replicas} {.metadata.generation}{"\n"}'
```

</details>

Expected results: the `spec.tier=prod` selector lists only `shop`. The `spec.url` selector fails with an error that contains `field label not supported: spec.url`, because only `.spec.tier` is declared in `selectableFields`. Note the generation number. The status patch prints `website.stable.example.com/shop patched`. The second patch succeeds, but it goes to the main resource, which ignores `status`, so the next line prints `Pending` followed by the same generation: neither write changed `spec`. `crdlab scale` prints `website.stable.example.com/shop scaled`, and the last line prints `5` with a generation one higher, because scaling wrote `spec.replicas` through the scale subresource.

<details>
<summary>Solution notes</summary>

The status subresource is what lets a controller and a user share an object safely: the user cannot overwrite observed state by accident, and the controller's status writes do not look like new desired state. Generation is the counter a controller compares with its own `status.observedGeneration` to know whether it has acted on the latest spec.

</details>

### Task 5: Run an Educational Operator

This task builds a tiny controller from Bash so the reconciliation loop is visible. It is not a production operator: real controllers watch instead of polling and use a client library. `reconcile_websites` lists every `Website`, applies a ConfigMap named `<website>-site` that holds its desired values and names the `Website` as its controller in `ownerReferences`, then writes `phase`, `configMap`, `replicas`, and `observedGeneration` to the `Website` status subresource. Applying the same desired state again changes nothing, which is what makes the loop safe to repeat.

```bash
reconcile_websites() {
  local name uid url tier replicas generation
  crdlab get websites -o jsonpath='{range .items[*]}{.metadata.name} {.metadata.uid} {.spec.url} {.spec.tier} {.spec.replicas} {.metadata.generation}{"\n"}{end}' |
    while read -r name uid url tier replicas generation; do
      crdlab apply -f - >/dev/null <<EOF || continue
apiVersion: v1
kind: ConfigMap
metadata:
  name: ${name}-site
  labels:
    app.kubernetes.io/managed-by: website-operator
  ownerReferences:
    - apiVersion: stable.example.com/v1
      kind: Website
      name: ${name}
      uid: ${uid}
      controller: true
data:
  url: "${url}"
  tier: "${tier}"
  replicas: "${replicas}"
EOF
      crdlab patch website "$name" --subresource=status --type=merge -p \
        "{\"status\":{\"phase\":\"Ready\",\"configMap\":\"${name}-site\",\"replicas\":${replicas},\"observedGeneration\":${generation}}}" >/dev/null
    done
}
reconcile_websites
crdlab get websites
crdlab get configmaps -l app.kubernetes.io/managed-by=website-operator
crdlab get configmap shop-site -o jsonpath='{.data.replicas} {.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name}{"\n"}'
crdlab get website shop -o jsonpath='{.metadata.generation} {.status.observedGeneration}{"\n"}'
```

Expected results: both websites now show PHASE `Ready`. Two ConfigMaps exist, `blog-site` and `shop-site`, each with 3 data keys. The `shop-site` line prints `5 Website/shop`. The last line prints the same number twice: the status records the generation this pass acted on.

Now run the loop in the background every three seconds, the way a controller keeps reconciling, and test it three ways: delete a child, edit a child by hand, and change the desired state.

```bash
( while true; do reconcile_websites; sleep 3; done ) >"$CRDLAB_DIR/operator.log" 2>&1 &
CRDLAB_OPERATOR_PID=$!
echo "CRDLAB_OPERATOR_PID=$CRDLAB_OPERATOR_PID"

old_uid=$(crdlab get configmap shop-site -o jsonpath='{.metadata.uid}')
crdlab delete configmap shop-site
crdlab wait --for=create configmap/shop-site --timeout=30s
echo "before: $old_uid  after: $(crdlab get configmap shop-site -o jsonpath='{.metadata.uid}')"

crdlab patch configmap shop-site --type=merge -p '{"data":{"replicas":"9"}}'
crdlab wait --for=jsonpath='{.data.replicas}'=5 configmap/shop-site --timeout=30s

crdlab patch website shop --type=merge -p '{"spec":{"replicas":3}}'
crdlab wait --for=jsonpath='{.status.replicas}'=3 website/shop --timeout=30s
crdlab get website shop -o jsonpath='{.metadata.generation} {.status.observedGeneration}{"\n"}'
crdlab get configmap shop-site -o jsonpath='{.data.replicas}{"\n"}'
```

Expected results: the PID line prints. `configmap "shop-site" deleted from crd-lab namespace`, then the create wait returns within a few seconds and the two UIDs differ: the loop made a new object. The manual edit prints `configmap/shop-site patched`, and the jsonpath wait returns once the loop has put `5` back. The spec patch prints `website.stable.example.com/shop patched`; the status wait returns, the generation and observed generation are equal again, and the ConfigMap holds `3`. If a wait times out, read `"$CRDLAB_DIR/operator.log"` for the loop's errors.

Finally, delete a `Website` and let garbage collection remove its child, then stop the operator.

```bash
crdlab delete website blog
crdlab wait --for=delete configmap/blog-site --timeout=60s
kill "$CRDLAB_OPERATOR_PID"
crdlab_op_rc=0
wait "$CRDLAB_OPERATOR_PID" 2>/dev/null || crdlab_op_rc=$?
if [[ $crdlab_op_rc -eq 143 ]]; then
  unset CRDLAB_OPERATOR_PID
  jobs
elif [[ $crdlab_op_rc -eq 0 ]]; then
  printf 'UNEXPECTED: the command succeeded:\nwait status %s\n' "$crdlab_op_rc" >&2
  false
elif [[ $crdlab_op_rc -ne 143 ]]; then
  printf 'UNEXPECTED: the command failed without "stopped by SIGTERM" (wait status %s)\n' "$crdlab_op_rc" >&2
  false
fi
```

Expected results: `website.stable.example.com "blog" deleted from crd-lab namespace`, then the delete wait returns: the garbage collector removed `blog-site` because its owner is gone, and the loop no longer lists `blog`. `wait` must return 143, the status of the loop `kill` stopped with SIGTERM; status 0 or any other status prints `UNEXPECTED:` and the block stops. The reconciliation loop is no longer listed by `jobs`.

<details>
<summary>Solution notes</summary>

Each test matches a real operator behavior: a deleted child is recreated, a hand edit of a child is reverted to the custom resource's desired state, and a spec change flows to the child and back into status with a matching `observedGeneration`. Garbage collection, not the loop, deleted `blog-site`; that is the job owner references do. If a child is not recreated, check that `crdlab get websites` lists its owner and that the loop is still running.

</details>

### Task 6: Watch Finalizers Hold Up Deletion

The operator is stopped, so nothing will process finalizers now; that is the situation after an operator is uninstalled too early. First hold up deletion of one custom resource, then of the whole CRD.

```bash
crdlab patch website shop --type=merge -p '{"metadata":{"finalizers":["stable.example.com/cleanup"]}}'
crdlab delete website shop --wait=false
crdlab get website shop -o jsonpath='{.metadata.deletionTimestamp} {.metadata.finalizers}{"\n"}'
crdlab get configmap shop-site
```

Expected results: `website.stable.example.com/shop patched`, then `website.stable.example.com "shop" deleted from crd-lab namespace`. Despite that message, `shop` still exists: the jsonpath line prints a deletion timestamp and `["stable.example.com/cleanup"]`, and `shop-site` is still listed, because its owner has not been removed yet. A real controller would now finish its cleanup and remove its finalizer; here you play that controller.

```bash
crdlab patch website shop --type=json -p '[{"op":"remove","path":"/metadata/finalizers"}]'
crdlab wait --for=delete website/shop --timeout=30s
crdlab wait --for=delete configmap/shop-site --timeout=60s
```

Expected results: `website.stable.example.com/shop patched`, then both waits return: once the finalizer list was empty, the API server removed `shop`, and the garbage collector removed its ConfigMap.

Now create a held object and delete the CRD itself.

```bash
crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: held
  finalizers:
    - stable.example.com/cleanup
spec:
  url: https://held.example.com
EOF
crdlab delete crd websites.stable.example.com --wait=false
crdlab wait --for=condition=Terminating crd/websites.stable.example.com --timeout=60s
crdlab get crd websites.stable.example.com -o jsonpath='{range .status.conditions[?(@.type=="Terminating")]}{.status} {.reason}: {.message}{"\n"}{end}'
crdlab_must_fail 'create not allowed while custom resource definition is terminating' crdlab apply -f - <<'EOF'
apiVersion: stable.example.com/v1
kind: Website
metadata:
  name: late
spec:
  url: https://late.example.com
EOF
```

Expected results: `website.stable.example.com/held created`, then `customresourcedefinition.apiextensions.k8s.io "websites.stable.example.com" deleted`, then `condition met`. The condition line prints `True InstanceDeletionInProgress: CustomResource deletion is in progress`; after about a minute of waiting it can instead read `True InstanceDeletionCheck: could not confirm zero CustomResources remaining: ...`. The CRD still exists because `held` cannot finish deleting. The `late` apply fails with an error that contains `create not allowed while custom resource definition is terminating`.

```bash
crdlab patch website held --type=json -p '[{"op":"remove","path":"/metadata/finalizers"}]'
crdlab wait --for=delete crd/websites.stable.example.com --timeout=120s
crdlab_wait_discovery stable.example.com ''
crdlab_must_fail "doesn't have a resource type" crdlab get websites
```

Expected results: `website.stable.example.com/held patched` (updates are still allowed while the CRD terminates; only creates are refused), then the CRD wait returns, usually within a minute, because the API server's cleanup retries until no instances remain. `crdlab_wait_discovery` returns without output once fresh discovery lists nothing in `stable.example.com`, and because each of its `api-resources` calls refreshes this run's discovery cache, the last command fails in `kubectl` itself with `error: the server doesn't have a resource type "websites"`: the type is gone with its CRD, and the client knows it.

<details>
<summary>Solution notes</summary>

A finalizer turns a delete into a request: the object gets a deletion timestamp and waits. A CRD uses the same mechanism for its own cleanup, so one stuck custom resource keeps the whole type in a terminating state. This same pattern applies when any controller-managed object stays in `Terminating`: the timestamp means deletion was requested, and the finalizer list names the cleanup that has not finished. In a real incident, removing a finalizer is the last step, taken only after you have confirmed that the cleanup it stood for has happened another way. The discovery wait matters because `kubectl` caches discovery: run `crdlab get websites` straight after the CRD wait and it can still map `websites` from the cache the earlier tasks filled, send the list request, and fail with an `Error from server (NotFound)` that contains `the server could not find the requested resource`. `kubectl api-resources` refreshes the cache unless you pass `--cached`.

</details>

### Task 7: Design a Backup CRD

Design and implement a CRD for a `Backup` resource with group `backup.example.com`, required fields `source`, `destination`, and `schedule`, an optional integer `retention` defaulting to seven days, and schedule validation as a string field. Then create a sample `Backup` resource in the `crd-lab` namespace and query it through its short name.

```bash
# YOUR TASK: Create the CRD and a sample Backup resource with crdlab
```

<details>
<summary>Hint 1: naming and group</summary>

A `Backup` is a namespaced kind in its own group. The CRD's `metadata.name` is the plural, then a dot, then the group. Discovery does not list the kind until the CRD is established and this run's discovery cache has been refreshed.

</details>

<details>
<summary>Hint 2: required fields and the default</summary>

Put `source`, `destination`, and `schedule` under `spec`, and mark those three required. Give `retention` type integer and a default of 7. Serve and store one version, `v1`.

</details>

<details>
<summary>Hint 3: if apply says the kind has no match</summary>

Apply the CRD, wait for `Established`, then refresh discovery the way Task 1 does. If the Backup apply fails with `no matches for kind "Backup" in version "backup.example.com/v1"`, the type is not in this run's discovery cache yet: run the discovery wait again, then apply the Backup. `crdlab get bk` uses the short name.

</details>

<details>
<summary>Solution</summary>

```bash
crdlab apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.backup.example.com
spec:
  group: backup.example.com
  names:
    kind: Backup
    plural: backups
    shortNames:
      - bk
  scope: Namespaced
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          required:
            - spec
          properties:
            spec:
              type: object
              required:
                - source
                - destination
                - schedule
              properties:
                source:
                  type: string
                destination:
                  type: string
                schedule:
                  type: string
                retention:
                  type: integer
                  default: 7
EOF
crdlab wait --for=condition=Established crd/backups.backup.example.com --timeout=60s
crdlab_wait_discovery backup.example.com backups.backup.example.com
crdlab_tries=0
until crdlab explain backups.spec >/dev/null 2>&1 || (( ++crdlab_tries >= 15 )); do sleep 2; done
crdlab apply -f - <<'EOF'
apiVersion: backup.example.com/v1
kind: Backup
metadata:
  name: daily-db-backup
spec:
  source: /data/postgres
  destination: s3://backups/postgres
  schedule: "0 2 * * *"
  retention: 14
EOF

crdlab get bk
crdlab delete backup daily-db-backup
crdlab delete crd backups.backup.example.com
```

Expected results: the CRD is created and established, the discovery wait returns without output, and the published schema can be a few seconds behind that listing, so the block retries `explain backups.spec` quietly every 2 seconds, at most 15 times, before it creates `daily-db-backup` once. `crdlab get bk` lists it with NAME and AGE only, because this CRD defines no printer columns. The two deletes print `backup.backup.example.com "daily-db-backup" deleted from crd-lab namespace` and `customresourcedefinition.apiextensions.k8s.io "backups.backup.example.com" deleted`.

</details>

### Prediction cards: place the failure layer

These cards practise the last two outcomes: choose between a CRD and a simpler configuration, and diagnose an operator failure by the layer that actually failed.

**Card A: A custom resource is rejected in the minute after the operator manifest is applied.** The CRD object is already in the cluster. The apply of a custom resource that matches it is rejected. Predict which part of the install is still unfinished, and which words in the error would tell that apart from a missing CRD.

<details>
<summary>Where this rejection sits</summary>

**Failure layer:** The CRD can be established while a validating webhook is not yet serving. With `failurePolicy: Fail`, a webhook that does not respond rejects the request at admission. A missing CRD fails earlier, in `kubectl`, with a message that the kind has no match.

**Lesson advice.**

**Next action:** Wait for the CRD `Established` condition and for the webhook Deployment to be ready, then read the error for a webhook name. Do not start in the controller logs until you know the request was stored.

</details>

**Card B: A valid custom resource is ignored.** The object is stored, its schema accepts it, and the operator Deployment is running, but nothing it should create ever appears. The object is in namespace `team-b`. Predict what you would read before the controller logs, and which result would explain why nothing happens.

<details>
<summary>What the operator is watching</summary>

**Failure layer:** An operator that watches one namespace does not reconcile a valid custom resource in another. The object is stored because the API accepted it. The absence of child objects is the watch boundary, not a schema rejection.

**Lesson advice.**

**Next action:** Read the operator's configuration for the namespaces it watches, compare that list with the custom resource's namespace, and only then read controller logs for a watch or RBAC error.

</details>

**Card C: Helm values, a ConfigMap, or a CRD plus an operator.** One need is a set of install-time settings that never changes after the chart is applied. Another need is a desired state that must be watched and retried whenever someone deletes the child objects. Predict which design fits each need, and what in the case decides it.

<details>
<summary>Who still does the work</summary>

**Decision:** Helm values fit the install-time need: they template objects once and do not watch the cluster afterward. A ConfigMap stores static settings for a consumer to read; it does not recreate deleted children. A CRD plus an operator fits the need that must be watched and retried, and only while that controller is running. If the controller is absent, the CRD is stored intent with no behavior.

**Lesson advice.**

**Next action:** Name which need is install-time and which must survive a deleted child, then decide. If you choose the CRD, name who is on call for the controller.

</details>

**Card D: Ready is true, and the observed generation is behind.** A custom resource shows a Ready condition whose status is True, while `status.observedGeneration` is one less than `metadata.generation`. Predict what that pair says about the latest spec, and what you would check before treating the new spec as in effect.

<details>
<summary>Which generation Ready describes</summary>

**Failure layer:** Ready=True describes the generation the controller last recorded, not the generation the user just wrote. The lag means reconciliation of the new spec is unfinished or not happening. It does not mean the API server rejected the object.

**Lesson advice.**

**Next action:** Compare `metadata.generation` with `status.observedGeneration`, then read the object's events and the controller logs for the newer generation. Do not treat Ready=True as proof that the latest spec is in effect.

</details>

**Success Criteria**:

- [ ] Explain why applying a custom resource before its CRD fails in `kubectl` rather than at a controller, and prove a new type with the CRD table, discovery, and `kubectl explain`.
- [ ] Trigger and read OpenAPI rejections for a maximum, an enum, an unknown field, and a required field, and show which values came from defaults.
- [ ] Trigger a CEL rule reported through `fieldPath` and `messageExpression`, a transition rule, and a ratcheted update after tightening the schema.
- [ ] Show that status writes through the main resource are ignored and that only spec changes increment `metadata.generation`, and use a selectable field and the scale subresource.
- [ ] Run a reconciliation loop that recreates and reverts a child object, reports `observedGeneration`, and relies on owner references for cleanup.
- [ ] Diagnose a custom resource and a CRD held in deletion by finalizers, and release them deliberately.
- [ ] Design a CRD with a valid group, names, scope, version, schema, and defaults.

### Transfer

This same pattern applies when a controller's child object is missing or stuck in deletion: separate the API type, the stored intent, and the reconciliation loop before you change the cluster.

**Now apply this to a different problem.** An operator created a PersistentVolumeClaim in namespace `archives` for a custom resource that lives in namespace `data`. The custom resource is deleted. Without running another command, write whether that claim is removed by its owner reference, and why. Then, still on paper, write the status conditions and the finalizer a `Backup` operator would need so a delete waits until the remote archive is gone. Do not apply either design in this cluster.

### Cleanup

Cleanup removes only this run's kind cluster and its private directory, and it refuses any other target.

<details>
<summary>What Cleanup checks before it deletes</summary>

- Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory.
- The function refuses to run unless this session created the cluster and `CRDLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `CRDLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create.
- It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster.
- It stops the background operator loop if it is still one of this shell's jobs, deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, the operator log, and the now empty directory.
- It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

</details>

```bash
crdlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${CRDLAB_CREATED:-} == true && -n ${CRDLAB_CLUSTER:-} && -d ${CRDLAB_DIR:-} && -n ${CRDLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $CRDLAB_DIR =~ ^/tmp/cka-crdlab\.[[:alnum:]]{8}$ ||
    $CRDLAB_CLUSTER != "cka-crdlab-$(printf %s "${CRDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CRDLAB_DIR and $CRDLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$CRDLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CRDLAB_DOCKER_ID" ]]; then
    echo "The daemon record $CRDLAB_DIR/docker-id is missing or differs from CRDLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run crdlab_cleanup again." >&2; return 1
  fi
  if [[ -n ${CRDLAB_OPERATOR_PID:-} ]] && jobs -p | grep -qx -- "$CRDLAB_OPERATOR_PID"; then
    kill -- "$CRDLAB_OPERATOR_PID"; wait "$CRDLAB_OPERATOR_PID" 2>/dev/null || true
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CRDLAB_CLUSTER" --kubeconfig "$CRDLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CRDLAB_DIR until deletion of $CRDLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$CRDLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CRDLAB_CLUSTER; run crdlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$CRDLAB_DIR/cache" && rm -f -- "$CRDLAB_DIR/kubeconfig" "$CRDLAB_DIR/operator.log" &&
    if ! extra=$(find "$CRDLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $CRDLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$CRDLAB_DIR/docker-id" && rmdir -- "$CRDLAB_DIR" || { printf '%s\n' "$recorded" > "$CRDLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $CRDLAB_CLUSTER and $CRDLAB_DIR."
  unset CRDLAB_CREATED CRDLAB_CLUSTER CRDLAB_DIR CRDLAB_DOCKER_ID CRDLAB_OPERATOR_PID crdlab_minor old_uid
  unset -f crdlab crdlab_must_fail crdlab_wait_discovery reconcile_websites
}
if ! crdlab_cleanup; then
  echo "crdlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

On success, kind prints `Deleting cluster "cka-crdlab-..."` and the block ends with `Removed kind cluster cka-crdlab-<suffix> and /tmp/cka-crdlab.<suffix>.` There is no automatic EXIT cleanup. If a step refuses, use the matching recovery.

<details>
<summary>If Cleanup stops or the shell is gone</summary>

- Expected result: kind prints `Deleting cluster "cka-crdlab-..."`, then the final line reads `Removed kind cluster cka-crdlab-<suffix> and /tmp/cka-crdlab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it.
- If you stopped in the middle of Task 5 and are still in the same shell, the cleanup stops the loop first; if you stopped in Task 6, deleting the cluster also removes the held objects, because they exist only inside this run's cluster.
- If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again.
- If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$CRDLAB_DIR/kubeconfig" "$CRDLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else.
- If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again.
- If you lose the Bash session, recover in a new one with the `CRDLAB_DIR=...`, `CRDLAB_CLUSTER=...` and `CRDLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-crdlab.*` shows run directories, and each cluster name is `cka-crdlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `CRDLAB_DOCKER_ID=$(<"$CRDLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone).
- Set the variables to those values and confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name.
- If the loop survives the old shell, it is not a job of the new shell, so the Cleanup block cannot stop it.
- Stop it first.
- `lsof -t -- "$CRDLAB_DIR/operator.log"` prints the process ID of everything that still has this run's operator log open: the loop, the command it is running at that moment, and any viewer you opened on the log.
- Stop them with `kill` followed by those IDs, and run the `lsof` command again until it prints nothing.
- Do not kill the `CRDLAB_OPERATOR_PID` number Task 5 printed without this check: once the loop has ended, the system can give that number to an unrelated process.
- Then run `CRDLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig.
- Do this only for a run directory and cluster you know this exercise created.

</details>

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes. The snapshot table's release cells were re-checked on 2026-12-10 against each project's GitHub releases page, and the versions and dates were unchanged. The hands-on expected results are checked by the lab proof on the kind node image this lesson pins. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Understand CRDs, install and configure operators" under Cluster Architecture, Installation and Configuration. <!-- exam-version-literal: example 1.37 -->
- [Custom Resources](https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/) — custom resources as API extensions, and the operator pattern as custom resources plus custom controllers.
- [Extend the Kubernetes API with CustomResourceDefinitions](https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/) — the `<plural>.<group>` name, the `Established` condition and discovery as the readiness check, deletion of all instances with the CRD, the structural schema rules, pruning and `x-kubernetes-preserve-unknown-fields`, finalizers on custom objects, validation rules and their `message`, `messageExpression`, `reason`, `fieldPath` and `optionalOldSelf` fields, transition rules, validation ratcheting and its exceptions, defaulting, OpenAPI publishing for `kubectl explain`, printer columns, `selectableFields`, and the status and scale subresources.
- [Versions in CustomResourceDefinitions](https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/) and [Migrate Kubernetes Objects Using Storage Version Migration](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/storage-version-migration/) — served and storage versions, the `None` and `Webhook` conversion strategies, `status.storedVersions`, version removal, and the `storagemigration.k8s.io/v1` API enabled by default.
- [Deprecated API Migration Guide: CustomResourceDefinition](https://kubernetes.io/docs/reference/using-api/deprecation-guide/#customresourcedefinition-v122) — `apiextensions.k8s.io/v1beta1` no longer served as of v1.22, `v1` available since v1.16, `spec.scope` no longer defaulted, and a required structural schema. <!-- exam-version-literal: historical 1.16 1.22 -->
- [apiextensions-apiserver feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/features/kube_features.go) — `CRDValidationRatcheting` GA and locked on since 1.33; `CustomResourceFieldSelectors` GA and locked on since 1.32. <!-- exam-version-literal: historical 1.32 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [CRD validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/validation/validation.go), [CEL rule errors, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/schema/cel/validation.go) and [field error formatting, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/field/errors.go) — the `Invalid value`, `Unsupported value` and `Required value` errors with their field paths, `fieldPath` applied to the reported path, the value omitted for rules on objects and arrays, and `reason` mapped to the field error type. <!-- exam-version-literal: example 1.37 -->
- [CRD table columns, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresourcedefinition/tableconvertor/tableconvertor.go) — default NAME, SCOPE, VERSIONS and CREATED AT, `(storage)` on the storage version, and GROUP, KIND, SHORTNAMES and ESTABLISHED only in wide output. <!-- exam-version-literal: example 1.37 -->
- [CRD finalizer controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/finalizer/crd_finalizer.go) and [custom resource handler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/customresource_handler.go) — the `customresourcecleanup.apiextensions.k8s.io` finalizer, the `Terminating` condition reasons `InstanceDeletionInProgress` and `InstanceDeletionCheck` with the one-minute wait, `create not allowed while custom resource definition is terminating`, updates still allowed, and `strict decoding error: unknown field`. The `field label not supported` error is in [the custom resource converter](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/conversion/converter.go). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — the new `kubectl get crd` columns, listing GROUP with SCOPE, VERSIONS and CREATED AT (#131599), and StorageVersionMigration promoted to GA and enabled by default with the StorageMigration/v1 API (#138560). The `storagemigration.k8s.io/v1` name is the migration guide's, linked above. <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — CRD validation enforcing the ranges of numeric formats, with existing out-of-range objects kept through ratcheting (#136582). <!-- exam-version-literal: historical 1.36 -->
- [kubectl validate flag, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go), [kubectl delete, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go) and [resource mapping, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/mapper.go) — `--validate=strict` as the default with `warn` and `ignore`, the `The <Kind> "<name>" is invalid` error form, `deleted from <namespace> namespace`, and `ensure CRDs are installed first`. [kubectl api-resources, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apiresources/apiresources.go) invalidates the discovery cache unless `--cached` is set, and [its printer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apiresources/print_flags.go) prints `<resource>.<group>` for `-o name`; [the resource builder, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/builder.go) reports `the server doesn't have a resource type` for a name discovery does not list; [kubectl's client flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/config_flags.go) keep the discovery and HTTP caches under `--cache-dir` (default `KUBECACHEDIR` or the `.kube/cache` directory in your home) with a 6-hour discovery cache. <!-- exam-version-literal: example 1.37 -->
- [Common Expression Language in Kubernetes](https://kubernetes.io/docs/reference/using-api/cel/) — CEL variables, functions and cost limits used by validation rules.
- [Field Selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/) — server-side filtering with `--field-selector`.
- [Finalizers](https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/) — `deletionTimestamp`, removal-only after deletion starts, and the warning against removing finalizers from stuck objects without understanding them.
- [Owners and Dependents](https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/) and [Garbage Collection](https://kubernetes.io/docs/concepts/architecture/garbage-collection/) — `ownerReferences`, no cross-namespace owners, a cross-namespace owner reference treated as absent with an `OwnerRefInvalidNamespace` warning event, deletion of a dependent once all of its owners are verified absent, background cascading deletion as the default, foreground deletion blocked only by dependents with `blockOwnerDeletion` set to true, and orphaning.
- [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/) and [Operator pattern](https://kubernetes.io/docs/concepts/extend-kubernetes/operator/) — the control loop and operators as controllers for custom resources.
- [Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/) — checking API access with `kubectl auth can-i`, including `--as` impersonation.
- [Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/) — `failurePolicy: Fail` marked as the fail-closed default in the validating-webhook example, and `failurePolicy: Ignore` proceeding while skipping the webhook.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [cert-manager v1.21.3 release](https://github.com/cert-manager/cert-manager/releases/tag/v1.21.3) — the pinned `cert-manager.yaml` manifest with six CRDs and the `cert-manager`, `cert-manager-cainjector` and `cert-manager-webhook` Deployments in the `cert-manager` namespace; [cert-manager documentation](https://cert-manager.io/docs/) for the `Certificate` API. <!-- exam-version-literal: example 1.21 -->
- [Prometheus Operator documentation](https://prometheus-operator.dev/docs/getting-started/introduction/) and [v0.95.2 CRDs](https://github.com/prometheus-operator/prometheus-operator/tree/v0.95.2/example/prometheus-operator-crd) — the `monitoring.coreos.com` resources and the `Prometheus` fields used above.
- [Kubebuilder book](https://book.kubebuilder.io/), [Operator SDK documentation](https://sdk.operatorframework.io/docs/) and [controller-runtime](https://pkg.go.dev/sigs.k8s.io/controller-runtime) — the operator tooling named in the snapshot; release numbers from [Kubebuilder](https://github.com/kubernetes-sigs/kubebuilder/releases), [Operator SDK](https://github.com/operator-framework/operator-sdk/releases), [controller-runtime](https://github.com/kubernetes-sigs/controller-runtime/releases) and [Prometheus Operator](https://github.com/prometheus-operator/prometheus-operator/releases) releases.

## Next Module

[Module 1.6: RBAC](../module-1.6-rbac/) - Role-Based Access Control for securing your cluster.
