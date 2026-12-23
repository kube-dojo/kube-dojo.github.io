---
title: "Module 3.1: Network Policies, Gateway TLS, Encryption & Pod AuthN/AuthZ"
slug: k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz
sidebar:
  order: 41
---
> **Complexity**: `[COMPLEX]` - Four security layers on one cluster: who may connect, who can read the traffic, who the peer is, and what it may ask for
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 75 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [CKA 3.6: Network Policies](/k8s/cka/part3-services-networking/module-3.6-network-policies/), [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) for `Gateway`, `HTTPRoute` and status conditions, [cert-manager](/platform/toolkits/infrastructure-networking/platforms/module-7.3-cert-manager/) for issuers and certificates, and [Istio Security & Troubleshooting](/k8s/ica/module-1.3-istio-security-troubleshooting/) for sidecars
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-20; if the exam moves to a newer minor before the lab does, the lab still runs 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Restrict** Pod traffic with `NetworkPolicy`, then by HTTP method and path and by DNS name with `CiliumNetworkPolicy`, and **diagnose** which policy layer refused a request from the answer the client got.
- **Enable** WireGuard encryption between nodes, **prove** it with a packet capture, and **compare** what it protects with what mTLS between Pods protects.
- **Serve** TLS on a `Gateway` with certificates that cert-manager issues, including a certificate from another namespace, and **choose** between terminating TLS at the gateway and passing it through.
- **Encrypt** the hop from the gateway to the backend with a `BackendTLSPolicy`, and **verify** that the gateway really checks the backend's certificate.
- **Require** mTLS between Pods, and **authorize** requests by workload identity, path and token with Istio's policies.

---

## Why This Module Matters

Domain 4 of the CKNE curriculum, Network Security and Policy, is 25% of the exam. Its four competencies are securing traffic with network policies, implementing node and Pod level encryption, managing TLS certificates for the Gateway API, and implementing Pod-level authentication and authorization.

Each of these controls answers a different question, and each one can look like it answers more. An encrypted link does not say who is on the other end. A valid certificate on the gateway says nothing about the hop behind it. A policy that allows a Pod does not limit what the Pod asks for. Most mistakes in this domain come from treating one control as proof of another.

Hypothetical scenario: an audit asks whether traffic to the payments API is encrypted. The team shows a browser padlock on the public host name and closes the finding. The gateway terminates TLS and speaks plain HTTP to the Pods, and every Pod in the cluster can reach the payments Service directly. The padlock was real. It answered a question about one hop, and the audit had asked about three.

---

## Exam Knowledge and Lab Scaffolding

The lab runs on kind, so some of its steps exist only to make a laptop behave like a cluster you can attack and observe. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| A privileged `capture` Pod in the node's network | Lab scaffolding for running `tcpdump` on a node | `ssh <host>`, then `sudo -i`, following [Part 0](/k8s/ckne/part0-exam-readiness/) |
| The `seclab` helpers | Wrappers that pin this run's kubeconfig and context, or repeat a request until its answer is stable | Plain `kubectl` (or `k`), `helm`, `istioctl` and `curl`; repeat your own checks after a policy change |
| A self-signed CA in cert-manager | Lab scaffolding, so that certificates can be issued offline | The issuer the task names |
| Istio as the Gateway API controller | One implementation. The lab needs Istio for mTLS anyway, so it uses one controller for both jobs | Whatever controller the task's cluster runs; read `kubectl get gatewayclass` first |
| `curl --resolve` | Stands in for a public DNS record | Often useful in a task as well |
| `NetworkPolicy`, `Gateway`, `HTTPRoute`, `TLSRoute`, `ReferenceGrant`, `BackendTLSPolicy` | Portable Kubernetes and Gateway API objects | The same objects |
| `CiliumNetworkPolicy`, Cilium's encryption values, `Certificate`, Istio's `PeerAuthentication`, `AuthorizationPolicy` and `RequestAuthentication` | One implementation of each competency. The Linux Foundation lists Cilium, cert-manager, Istio and the Gateway API among its example tools | Know what each object does and where its documentation is |

`docs.cilium.io` and `istio.io/latest/docs` are on the CKNE's allowed list. The sites of cert-manager and of the Gateway API are not, unless a task's Quick Reference box links to them, so check the box first. The Cilium documentation helps with both: its Gateway API section has an HTTPS example with the cert-manager annotation and a `BackendTLSPolicy` example. For everything else about those objects, use `kubectl explain`, for example `kubectl explain backendtlspolicy.spec.validation`.

---

## Four Places to Protect

Follow one request into the cluster and between two Pods. Four places need a decision, and a different object controls each one:

```text
  client ---(1)---> Gateway ---(2)---> backend Pod
         TLS from            TLS only if a
         the listener        BackendTLSPolicy
                             asks for it

  Pod A ------------(3)--------------> Pod B
         mTLS between the two sidecars,
         on the same node or not

  node 1 ===========(4)==============> node 2
         WireGuard around Pod-to-Pod
         packets that cross nodes
```

On top of these, three kinds of rule decide who may use a path at all. They act at different points, so they fail in different ways. This table is the most useful one in the module: it turns the client's error into the name of the layer.

| The client sees | Who refused | Where to look |
|---|---|---|
| A timeout (`curl` exit 28) | The network plugin dropped packets for a `NetworkPolicy` or a layer 3 or 4 rule | Policies that select either Pod |
| A connection that opens and closes without an HTTP answer (`curl` exit 56 in the lab) | A sidecar that accepts only mTLS got plaintext, or an `AuthorizationPolicy` refused a connection on a port that is not HTTP | `PeerAuthentication`, and whether the client has a sidecar; then `AuthorizationPolicy` |
| `403` with the body `Access denied` | Cilium's HTTP rule | `CiliumNetworkPolicy` with `rules.http` |
| `403` with the body `RBAC: access denied` | Istio's authorization | `AuthorizationPolicy` for the called Pod |
| `401` with a message about the JWT | Istio rejected the token itself, or its absence where a rule requires one | `RequestAuthentication`: issuer, keys, `presence`; the token |
| `503` from a gateway | The gateway could not open a verified connection to the backend, or found no healthy one | The gateway's access log |

The codes and texts are what the lab shows on its pinned versions. A dropped packet can also mean a routing fault, so confirm a timeout with the list of policies before you change one.

---

## Restricting Traffic with Policies

### What NetworkPolicy already settles

[CKA 3.6](/k8s/cka/part3-services-networking/module-3.6-network-policies/) and [CKS 1.1](/k8s/cks/part1-cluster-setup/module-1.1-network-policies/) teach `NetworkPolicy` in depth: selectors, default deny, DNS egress. Four rules from the Kubernetes documentation carry over to everything in this section:

- A Pod accepts all traffic in a direction until some policy selects it for that direction. From then on, only what a policy allows gets through.
- Policies add up. There is no order and no deny rule: what any one of them allows is allowed.
- Both ends count. The source's egress policies and the destination's ingress policies must both allow the connection.
- A network plugin has to enforce the object. Without one that does, the API server stores the policy and nothing changes.

The same page lists what the API does not offer. Three entries matter here: anything about TLS, explicit deny rules, and defaults for all namespaces. It also has no field for an HTTP path or a DNS name.

### Rules that read HTTP

A `CiliumNetworkPolicy` can go further than addresses and ports. Below a port, `rules.http` lists what a request may look like:

```yaml
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: api-l7
spec:
  endpointSelector:            # the Pods this policy protects
    matchLabels: {app: api}
  ingress:
  - fromEndpoints:             # who may connect
    - matchLabels: {role: frontend}
    toPorts:
    - ports:
      - {port: "8080", protocol: TCP}
      rules:
        http:                  # what a connected client may ask for
        - {method: GET, path: "/hostname"}
```

The kernel can match labels and ports, but not a URL. For a port with HTTP rules, Cilium sends the traffic through an Envoy proxy on the node. That is why two refusals from the same policy look different. A client that `fromEndpoints` does not match never gets a connection: its packets are dropped. A client that matches, and then asks for the wrong path, gets `403` from the proxy. `method` and `path` are regular expressions, matched against the request's method and path.

The rule about adding up still holds, across both kinds of policy. Task 2 shows a consequence that surprises many people, so work out your own answer there first.

### Rules that name a DNS name

`toFQDNs` allows egress to a name instead of an address range. It is useful for external services whose addresses change. It always needs a partner:

```yaml
  egress:
  - toEndpoints:               # 1. allow DNS, and let Cilium's proxy read the answers
    - matchLabels:
        k8s:io.kubernetes.pod.namespace: kube-system
        k8s:k8s-app: kube-dns
    toPorts:
    - ports:
      - {port: "53", protocol: ANY}
      rules:
        dns:
        - {matchPattern: "*"}
  - toFQDNs:                   # 2. allow the addresses those answers contained
    - {matchName: kubernetes.io}
    toPorts:
    - ports:
      - {port: "443", protocol: TCP}
```

Cilium does not look names up itself. Its DNS proxy reads the answers that Pods receive, and the agent then allows the addresses in them for the policies that name them, until their lifetime ends. Two things follow:

- **The DNS part is not optional.** The policy selects the Pod for egress, so without rule 1 even the DNS query is blocked. With port 53 open but no `rules.dns`, queries work and Cilium learns nothing.
- **The rule allows addresses.** Another name that resolves to the same address is reachable too. A name rule narrows egress. It does not inspect which site the client asks for.

Cilium's documentation asks you to intercept DNS only towards the cluster's own DNS service, because the rule trusts whatever server answers.

### Rules for the whole cluster

*The lab does not run the objects in this subsection.* A namespace's owner can always add one more allow rule, so a platform team that wants a rule nobody can override needs a cluster-scoped object with an order. The Network Policy API project, a Kubernetes SIG project outside core Kubernetes, defines one: `ClusterNetworkPolicy`. It has a `tier` and a `priority`, and its rules say `Accept`, `Deny` or `Pass`:

1. The **Admin** tier is evaluated first. An `Accept` or `Deny` there is final.
2. Then `NetworkPolicy` decides for the Pods that it selects. Cilium puts its own policies in this tier too.
3. The **Baseline** tier applies to what is left: a default that a namespace may override.

Its rules do not select Pods that run in the host network.

You may still meet two older kinds, `AdminNetworkPolicy` and `BaselineAdminNetworkPolicy`. They belong to the API's `v1alpha1` version, and `ClusterNetworkPolicy` replaced both. Before you write either, ask the cluster what it serves:

```bash
kubectl api-resources | grep -i networkpolic
```

Cilium supports `ClusterNetworkPolicy` from version 1.20, but only after you install its CRD and enable it. Cilium also has a cluster-scoped kind of its own, `CiliumClusterwideNetworkPolicy`, and both of its kinds accept deny rules (`ingressDeny`, `egressDeny`), which win over every allow rule in the same tier. Deny rules cannot name an HTTP path or a DNS name. A policy with only deny rules still puts the Pods it selects into default deny for that direction. If the rest of their traffic must continue, set `enableDefaultDeny` to `false` for the direction, or add an allow rule. <!-- exam-version-literal: example 1.20 -->

---

## Encrypting Between Nodes and Between Pods

### Two layers, two promises

[CKS 4.5](/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/) explains how both mechanisms work and how to operate them. For a CKNE task, you mainly have to choose the right one and prove that it works:

| | Cilium with WireGuard | Istio mTLS with sidecars |
|---|---|---|
| Protects | Packets between Pods on different nodes | TCP connections between two workloads in the mesh |
| Two Pods on one node | Not encrypted, by design | Encrypted |
| Identity it proves | The node's key | The workload's ServiceAccount |
| Applications see | Nothing | Nothing, but each Pod gets a proxy |
| Outside its scope by default | Traffic from or to a node itself, or a Pod in the host network | UDP, and any peer without a sidecar |
| You enable it with | Two Helm values and an agent restart | Sidecar injection, then `PeerAuthentication` to require it |

Neither row makes the other redundant. WireGuard covers Pods that are not in the mesh. mTLS gives the receiver a name to authorize. The lab runs both on the same cluster.

### Turn on encryption, then prove it

On a running cluster, set `encryption.enabled=true` and `encryption.type=wireguard`, and restart the agents. The nodes must be able to reach each other on UDP port 51871, and the kernel must support WireGuard. Each agent creates its own key pair and publishes the public key in its `CiliumNode` object, so there is no Secret to manage.

Read the state from the agent, then do not stop there:

```bash
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | grep Encryption
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg encrypt status
```

The number of peers should be the number of nodes minus one. That says the tunnel is configured. It does not say that the traffic you care about uses it. For that, send a request with a text you can recognise between two Pods on different nodes, and capture on the interface that leaves the node. In Task 1 you do this before and after the change, because a capture that shows nothing proves something only if the same capture showed the text before.

### What stays readable

*The lab does not run the options in this subsection.* By default, Cilium encrypts Pod-to-Pod traffic and leaves out the nodes. `encryption.nodeEncryption=true` adds node-to-node, node-to-Pod and Pod-to-node traffic. Cilium marks it as beta, and nodes with the control-plane label opt out, so that a worker with a new key can still reach the API server to publish it.

IPsec is the other in-kernel option (`encryption.type=ipsec`). It leaves same-node traffic alone as well. The operational difference is the key: you create and rotate a Secret named `cilium-ipsec-keys`, where WireGuard's keys need no work. Choose IPsec when a requirement names it.

---

## Managing TLS on the Gateway

[CKS 1.3: Ingress Security](/k8s/cks/part1-cluster-setup/module-1.3-ingress-security/) secures the edge with a certificate you create by hand: HTTPS listeners, redirects, client certificates and security headers. This section lets cert-manager issue the certificates, and the lab breaks the name and the CA check behind the gateway on purpose.

### Where the certificate comes from

A listener with `protocol: HTTPS` needs a Secret of type `kubernetes.io/tls` in `certificateRefs`. cert-manager can fill it in two ways:

| | Annotate the Gateway | Write a `Certificate` |
|---|---|---|
| How | `cert-manager.io/cluster-issuer` or `cert-manager.io/issuer` on the `Gateway` | A `Certificate` whose `secretName` the listener refers to |
| Names in the certificate | Copied from the listener's `hostname` | You list them in `dnsNames` |
| Secret in another namespace | Not possible: cert-manager skips the listener | Works; the reference then needs a `ReferenceGrant` |
| Choose it when | The Gateway's owner also decides about certificates | A separate team owns certificates, or you need something that the annotations do not offer (duration, renewal and key settings do have annotations) |

The annotation depends on three settings that are easy to miss. cert-manager must run with its Gateway API support enabled (`config.gatewayAPI.enabled=true` in its Helm chart). The Gateway API CRDs must exist before cert-manager starts, or its Deployment needs a restart. And cert-manager uses a listener only if it has a `hostname`, `mode: Terminate` and a Secret name in the Gateway's own namespace. A listener that fails one of these conditions is skipped, and no `Certificate` appears for it.

By default, a certificate lasts 90 days, and cert-manager renews it after two thirds of its life. The CA behind a `ca` issuer is a different matter: the documentation warns that the CA certificate is not rotated in the issuer's Secret, and that a new CA does not re-issue the certificates the old one signed.

### Certificates across namespaces

A platform team often keeps certificates in one namespace and gateways in another. `certificateRefs` accepts a `namespace`, but the reference works only if the Secret's namespace agrees. It agrees with a `ReferenceGrant`, the same object that [Module 1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) used for a Service:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: edge-gateway
  namespace: certs                          # where the Secret lives
spec:
  from:
  - {group: gateway.networking.k8s.io, kind: Gateway, namespace: edge}
  to:
  - {group: "", kind: Secret, name: shared-tls}   # without a name: every Secret in certs
```

Until the grant exists, that listener reports `ResolvedRefs=False` with the reason `RefNotPermitted`. The Gateway's other listeners are separate and keep working.

### Terminate or pass through

`tls.mode` decides who holds the private key that the client sees:

| | `Terminate` with `HTTPRoute` | `Passthrough` with `TLSRoute` |
|---|---|---|
| Client's TLS session ends at | The gateway | The backend Pod |
| The gateway can route by | Host, path, headers, method | The server name in the TLS handshake (SNI) |
| Certificate and key live in | A Secret the Gateway refers to | The backend |
| Next hop | Plain HTTP, unless a `BackendTLSPolicy` asks for TLS | The same encrypted stream |

Pass TLS through when the gateway must not see the content, or when the backend checks client certificates itself. The price is everything the gateway does with HTTP: no path routing, no header changes, no authorization by path.

### The hop behind the gateway

Terminating TLS starts a new connection, and by default it is plain HTTP. A `BackendTLSPolicy` in the backend Service's namespace changes that:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: BackendTLSPolicy
metadata:
  name: backend
  namespace: edge
spec:
  targetRefs:
  - {group: "", kind: Service, name: backend}
  validation:
    caCertificateRefs:                      # who may have signed the certificate
    - {group: "", kind: ConfigMap, name: lab-ca}   # key: ca.crt
    hostname: backend.edge.svc.cluster.local       # server name to send
    subjectAltNames:                        # names to accept
    - {type: Hostname, hostname: backend.edge.svc.cluster.local}
```

The policy has two checks: was the certificate signed by the CA, and is it for the right name? The specification says that `hostname` is both the server name to send and, if `subjectAltNames` is absent, the name to check. An implementation may fall short of that. Istio 1.32.2, which the lab uses, sends `hostname` and does not check it unless its control plane runs with `ENABLE_GATEWAY_API_TLS_HOSTNAME_VALIDATION=true`. Its release notes say that otherwise "any certificate signed by the configured CA is accepted". In a cluster where one internal CA signs for every Service, that is nearly no name check at all. List the name in `subjectAltNames` as well: the lab shows that Istio then does check it. `subjectAltNames` and the whole policy have "Extended" support in the specification, so read your implementation's documentation, and test the failure, not only the success. <!-- exam-version-literal: example 1.32 -->

Do not point a passthrough `TLSRoute` at a Service that has a `BackendTLSPolicy`. The specification describes the policy for a `TLSRoute` that terminates TLS. In a feasibility trial for this lab on Istio 1.32.2, the client got `wrong version number` until the route used a second Service without the policy. <!-- exam-version-literal: example 1.32 -->

### Which hop is broken?

| Evidence | Hop | Next check |
|---|---|---|
| `curl` reports a certificate problem | Client to gateway | `kubectl get certificate`: is it `Ready`, for this name, from a CA the client trusts? |
| Listener condition `ResolvedRefs=False`, reason `RefNotPermitted` | Client to gateway | The `ReferenceGrant` in the Secret's namespace |
| Listener condition `ResolvedRefs=False`, reason `InvalidCertificateRef` | Client to gateway | The Secret: missing, empty or the wrong type |
| Policy condition `ResolvedRefs=False`, reason `InvalidCACertificateRef` | Gateway to backend | The ConfigMap, and its key `ca.crt` |
| `503`, and `CERTIFICATE_VERIFY_FAILED` in the gateway's access log | Gateway to backend | The rest of that log line: a name mismatch and an unknown issuer have different texts |

The client cannot tell the last two apart. Turn on the gateway's access log before you need it.

---

## Authenticating and Authorizing Pods

### Two identities in one request

A request can carry two identities. The **peer** identity says which workload opened the connection. Istio takes it from the client's mTLS certificate, which names a ServiceAccount in SPIFFE form: `spiffe://cluster.local/ns/mesh/sa/client-a`. The **request** identity says on whose behalf the call is made. It comes from a JSON Web Token (JWT). [ICA 1.3](/k8s/ica/module-1.3-istio-security-troubleshooting/) covers Istio's objects one by one, and the [SPIFFE/SPIRE lesson](/platform/toolkits/security-quality/security-tools/module-4.8-spiffe-spire/) covers the identity format. Three objects work together, and none of them does another's job:

| Object | Question | On its own, it does not |
|---|---|---|
| `PeerAuthentication` | Must the connection use mTLS? | Limit which workload may call |
| `RequestAuthentication` | If there is a token, is it valid? | Require a token, unless its rule says so (see below) |
| `AuthorizationPolicy` | May this identity make this request? | Verify a certificate or a token; it relies on the other two |

By default, `RequestAuthentication` lets a request without a token pass. Istio 1.32 added a field that changes this: with `presence: REQUIRED` in a JWT rule, a missing token gets 401 as well. The field says nothing about who the token belongs to or what the request may do. That still needs an `AuthorizationPolicy`, which also works on older versions. <!-- exam-version-literal: example 1.32 -->

### Requiring mTLS

This module uses Istio's sidecar mode. In ambient mode, Pods have no sidecar: a proxy on each node (ztunnel) handles mTLS, and HTTP rules need a separate waypoint proxy. Check which mode a cluster uses before you look for a missing sidecar.

Sidecars use mTLS with each other as soon as both exist. The default mode, `PERMISSIVE`, also accepts plaintext, so that you can add sidecars to a running system step by step. `STRICT` refuses plaintext. A policy applies to one workload (with a `selector`), a namespace, or the whole mesh (in Istio's root namespace, usually `istio-system`), and the narrowest one wins.

Switch to `STRICT` after every client has a sidecar. To check the mode that applies to a Pod, use `istioctl x describe pod <pod>`. Older material names `istioctl authn tls-check`; the pinned `istioctl` has no such command. The kubelet's probes keep working, because Istio rewrites them to go through the sidecar agent by default.

`STRICT` also makes authorization trustworthy. Istio's documentation strongly recommends it for every rule that uses `principals` or `namespaces`, because these values come from the client's certificate, and plaintext has none.

### Reading an AuthorizationPolicy

Istio evaluates policies for the called Pod in a fixed order: `CUSTOM`, then `DENY`, then `ALLOW`.

1. If a `CUSTOM` policy matches, an external authorizer is asked. If it says no, the request is refused.
2. If a `DENY` rule matches, the request is refused.
3. If no `ALLOW` policy applies to the workload, the request is allowed.
4. Otherwise some `ALLOW` rule has to match.

So the first `ALLOW` policy you apply closes everything it does not mention. Inside a rule, `from`, `to` and `when` must all match. Several rules, and several `ALLOW` policies, are alternatives.

Two details are easy to miss:

- **A `DENY` rule with HTTP fields can match more than you mean.** On a plain TCP port there is no path or header to compare, and Istio treats the missing value as a match in a `DENY` rule. Name the port in `to.operation.ports`.
- **Paths are cleaned up only in part.** By default Istio resolves `/a/../b` to `/b`, but it does not merge slashes. So `/data//secret` does not match a `DENY` rule for `/data/secret`, while an application may treat both as the same page. Prefer `ALLOW` rules with `paths`, where a strange path is refused, or configure stricter path normalization.

### After a change, ask more than once

Policies travel from the API server to every proxy and every node, and that takes a moment. Istio's documentation says that it cannot guarantee that all workloads receive a policy at the same time. In the feasibility trials for this lab, calls one second apart after a new `AuthorizationPolicy` returned a mix of old and new answers for a few seconds before they settled. One correct answer right after a change proves little. The lab asks for up to ten in a row. Connections that already exist are a further case: Kubernetes leaves it to the network plugin whether a changed `NetworkPolicy` affects them.

---

## Combining the Layers

Each layer closes a gap that the others leave open, so use several. Three combinations deserve thought.

**Cilium and Istio need matching settings.** The lab keeps kube-proxy, which Cilium's Istio guide recommends for most installations. On a cluster where Cilium replaces kube-proxy, as in Module 1.2, set `socketLB.hostNamespaceOnly=true`. Otherwise Cilium picks a backend inside the Pod's own socket call, before the sidecar sees the Service address. With or without kube-proxy, set `cni.exclusive=false` if you use Istio's CNI plugin, which ambient mode requires. By default, Cilium disables the configuration of other CNI plugins on the node. The lab does not use that plugin. The guide also says that `istiod` must run with `hostNetwork: true` when automatic sidecar injection meets an overlay network, so that the API server can reach it. In the hosted runs of this lab, injection worked without it. Remember the setting if the API server refuses new Pods with `failed calling webhook`.

**`NetworkPolicy` under a mesh works well.** The sidecar shares the Pod's network with the application, and a process that has enough rights inside the Pod could bypass it. Istio's security guide therefore recommends network policies as a second layer. A policy that admits only the namespaces that should call a Service also keeps everyone else from reaching the sidecar at all. You build this one in Task 12. In ambient mode, the policy must also allow TCP port 15008, because traffic between mesh Pods arrives through a tunnel on that port. On Cilium, the kubelet's probes need an exception too: in ambient mode they arrive from `169.254.7.127`, and Istio's platform guide has a policy that allows this address.

**Cilium's HTTP rules and Istio's mTLS do not mix on the same traffic.** Cilium's proxy sits outside the Pods. With mTLS between the sidecars, it sees only encrypted bytes and cannot find a path in them. Cilium's Istio guide tells you to pick one of the two for HTTP rules: either write them as an `AuthorizationPolicy`, or disable mTLS for the workloads that Cilium should inspect. In a mesh, the first choice keeps the encryption.

A rule of thumb for a new Service: a `NetworkPolicy` for who may connect, mTLS for who the peer is, an `AuthorizationPolicy` for what it may ask, and node encryption for whatever is not in the mesh.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-22. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Kubernetes, kind | 1.37.0 node image, kind 0.33.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Policies are `cilium.io/v2`. Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | Istio | 1.32.2, sidecar mode, `minimal` profile <!-- exam-version-literal: example 1.32 --> | Its support table lists Kubernetes 1.33 to 1.37 and Gateway API v1.6.1 for the 1.32 release; the lab uses newer CRDs. <!-- exam-version-literal: example 1.33 1.37 1.32 --> |
> | Gateway API CRDs | 1.7.1, standard channel | `Gateway`, `HTTPRoute`, `TLSRoute`, `ReferenceGrant` and `BackendTLSPolicy` are served as `v1`. |
> | cert-manager | 1.22.0 | Its release table lists Kubernetes 1.34 to 1.38. <!-- exam-version-literal: example 1.34 1.38 --> |
> | Network Policy API | not installed | Release 0.3.1 defines `ClusterNetworkPolicy` in `v1alpha2` and `v1beta1`. Cilium 1.20's guide uses the CRD of release 0.2. <!-- exam-version-literal: example 1.20 --> |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or a later 3.x release; Helm 4 is untested here. |
> | Lab images | `agnhost` 2.68.0, `netshoot` v0.17 | Illustrative tooling, pinned by digest. |
>
> Other Gateway API implementations, for example Envoy Gateway and Cilium's own, support `BackendTLSPolicy` as well. Behaviour that this page describes as Istio's was seen on the version above and may differ elsewhere.

---

## Did You Know?

- **A broken policy can fail open.** In August 2026, Istio fixed CVE-2026-144418: when a `BackendTLSPolicy` named a CA that could not be found, sidecar proxies sent the traffic in plaintext instead of refusing it. Gateways were not affected. The specification requires such connections to fail. It is a good reason to test the wrong CA and not only the right one.
- **With WireGuard and Cilium's default tunnel mode, a packet is wrapped twice.** It first goes into VXLAN and then into WireGuard. That is why a capture on Cilium's WireGuard device shows VXLAN packets.
- **An empty rule and no rules are opposites.** An `ALLOW` policy without `rules` matches nothing, so it closes the workload. An `ALLOW` policy with one empty rule, `rules: [{}]`, matches everything.
- **cert-manager names the certificate after the Secret.** For an annotated Gateway, the `Certificate` gets the name in `certificateRefs`. Two listeners that share a Secret name share one certificate with both host names.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Writing `toFQDNs` without a DNS rule | The name rule looks complete | Allow DNS to the cluster's DNS service with `rules.dns`, so that Cilium can learn the addresses |
| Calling traffic encrypted because the agent lists peers | `Peers` looks like a connection count | Capture on the interface that leaves the node, before and after |
| Expecting WireGuard to protect two Pods on one node | "Transparent encryption" sounds complete | Use mTLS where same-node traffic matters |
| Waiting for a certificate that never appears | The annotation is there, but the listener has no `hostname`, or its Secret is in another namespace | Fix the listener, or write the `Certificate` yourself |
| Accepting a 200 as proof of backend TLS verification | The gateway answers, so the policy "works" | Change the name and the CA to wrong values and require a failure |
| Checking a backend by `hostname` alone | The specification says it is enough | List the name in `subjectAltNames` too, and test your implementation |
| Applying `RequestAuthentication` and calling the API protected | A bad token is refused in the first test | Test with no token; add an `AuthorizationPolicy` with `requestPrincipals` |
| Adding a first `ALLOW` policy for one client in a busy namespace | The rule only names what should work | List every caller first; everything unmentioned is refused from then on |
| Writing a manifest for `AdminNetworkPolicy` from an old article | The kind was renamed | Check `kubectl api-resources`; the current kind is `ClusterNetworkPolicy` |

---

## Quiz

<details>
<summary>1. A Pod may call only <code>api.example.com</code>. Its policy has one egress rule, <code>toFQDNs</code> with that name on port 443. The application logs "could not resolve host". A colleague adds a plain allow rule for port 53 to the cluster's DNS service. The name now resolves, but the connection still times out. Explain both failures.</summary>

The policy selects the Pod for egress, so everything it does not allow is dropped, DNS queries included. That is the first failure. The colleague's rule lets queries through, but it has no `rules.dns` part, so the traffic does not pass Cilium's DNS proxy. Cilium never sees the answer, so no address is linked to the name and the `toFQDNs` rule allows nothing. Add `rules.dns` with a `matchPattern` to the port 53 rule. The application has to resolve the name again before the connection works, because Cilium learns from new answers.

</details>

<details>
<summary>2. Three clients call the same API Pod. The first times out, the second gets <code>403</code> with the body <code>RBAC: access denied</code>, the third gets <code>401</code> with a message about the JWT. Which layer refused each one, and what did each client already pass?</summary>

The first was stopped by the network plugin: a `NetworkPolicy` or a layer 3 or 4 rule dropped its packets, so it never reached the Pod. The second passed the network rules and reached the API's sidecar, which refused the request because of an `AuthorizationPolicy`. If mTLS is `STRICT`, it also proved an identity. The third reached the sidecar too, where `RequestAuthentication` did not accept its token, or missed one that a rule with `presence: REQUIRED` demands. Its identity as a workload is not the problem. Fix the policy that selects the Pods for the first, the authorization rule for the second, and the token or the issuer's keys for the third. A timeout can also be a routing fault, so check that a policy selects one of the Pods before you change anything.

</details>

<details>
<summary>3. A three-node cluster runs Cilium with WireGuard. Every agent reports <code>Peers: 2</code>. An auditor asks for proof that traffic between the <code>web</code> and <code>cache</code> Pods is encrypted. Both run on node 2. What do you tell the auditor?</summary>

That this traffic is not encrypted by WireGuard, and the peer count does not change that. Two peers on each of three nodes is the right number and shows that the tunnels are configured. Cilium does not encrypt packets between Pods on the same node; its documentation says that this is intended, because the raw traffic can be observed on the node anyway. If the requirement covers same-node traffic, use mTLS between the Pods, and prove it with a capture on the node. For Pods on different nodes, a capture on the interface that leaves the node is the evidence.

</details>

<details>
<summary>4. A platform team must guarantee that no Pod on the Pod network, in any namespace, can reach the cloud metadata address, whatever application teams write in their own policies. Why can a <code>NetworkPolicy</code> in each namespace not give that guarantee, and what kind of object can?</summary>

`NetworkPolicy` has only allow rules, and they add up. A team can always add a policy that allows the address again, and a new namespace starts without any policy. The guarantee needs a cluster-scoped rule that is evaluated first or that wins. A `ClusterNetworkPolicy` in the `Admin` tier with a `Deny` rule does this, if the network plugin supports it. On a Cilium cluster, a `CiliumClusterwideNetworkPolicy` with `egressDeny` also works against anything application teams write, because deny rules take precedence over the allow rules of `NetworkPolicy` and Cilium's own policies. Check with `kubectl api-resources` which kinds the cluster serves. Written for Pods, neither rule covers a Pod with `hostNetwork: true`, which uses the node's own address. Restrict who may create such Pods, for example with Pod Security admission, or enable Cilium's host firewall and write a second `CiliumClusterwideNetworkPolicy` with a `nodeSelector`. Set `enableDefaultDeny.egress: false` in both Cilium policies. Without it, a policy that contains only `egressDeny` also blocks all other egress of the Pods or nodes it selects, unless another policy allows it.

</details>

<details>
<summary>5. A Gateway carries <code>cert-manager.io/cluster-issuer</code>. Its first listener got a certificate within seconds. You add a listener with <code>certificateRefs</code> pointing to the Secret <code>wild-tls</code> in the namespace <code>certs</code>, and create a matching <code>ReferenceGrant</code>. Ten minutes later there is still no certificate. What is missing?</summary>

Somebody has to create it. cert-manager skips listeners whose Secret is in a different namespace from the Gateway, so the annotation has no effect on this one. The `ReferenceGrant` allows the Gateway to read the Secret; it does not make cert-manager write one. Create a `Certificate` in `certs` with `secretName: wild-tls` and the listener's host name in `dnsNames`. The listener's condition also tells the two problems apart: `RefNotPermitted` means that the grant is missing, and `InvalidCertificateRef` means that the reference is allowed but the Secret is missing or malformed.

</details>

<details>
<summary>6. A penetration tester deploys a Pod with a certificate for <code>reports.edge.svc.cluster.local</code>, issued by the company's internal CA, and redirects the gateway's traffic for the <code>payments</code> Service to it. The gateway runs Istio 1.32.2 with default settings. Its <code>BackendTLSPolicy</code> names the internal CA and sets <code>hostname</code> to the payments name. Does the gateway notice, and what is the smallest fix?</summary>

No. By default, this Istio version uses `hostname` only as the server name it sends, and accepts any certificate that the configured CA signed. The tester's certificate has a valid signature. The smallest fix is to add the payments name to `validation.subjectAltNames`. The gateway then refuses the certificate, and its access log shows a name mismatch. The control plane setting `ENABLE_GATEWAY_API_TLS_HOSTNAME_VALIDATION=true` also makes `hostname` count, for every policy at once. Either way, prove the fix with a wrong name, on a fresh gateway Pod.

</details>

<details>
<summary>7. A team wants <code>/v1</code> and <code>/v2</code> of one host name to go to different Services. Its security policy says that traffic must be encrypted on every hop. A colleague proposes a <code>Passthrough</code> listener, "so that nothing is ever decrypted on the way". Evaluate the proposal.</summary>

It cannot do the routing. With `Passthrough`, the gateway sees the server name in the TLS handshake and nothing after it, so it cannot tell `/v1` from `/v2`. Path routing needs `Terminate` and an `HTTPRoute`. The requirement, encryption on every hop, is still met if each backend Service has a `BackendTLSPolicy` and the backends serve TLS: the traffic is decrypted inside the gateway and encrypted again. `Passthrough` would be right if the policy said that the gateway must not see the content. Read which of the two the policy demands.

</details>

<details>
<summary>8. A workload serves an HTTP API on port 8080 and a plain TCP database protocol on port 5432. To block writes to the API, someone applies an <code>AuthorizationPolicy</code> with <code>action: DENY</code> and <code>methods: ["POST", "PUT", "DELETE"]</code>. Reads and writes to the API behave as intended, but every database connection now fails. Why?</summary>

A method exists only in HTTP. On the TCP port there is none, and in a `DENY` rule Istio treats an attribute that is missing as a match, so the rule refuses all TCP traffic that the policy covers. Add `ports: ["8080"]` to the same `operation`, and the rule applies only where a method exists. `kubectl apply` prints a warning about exactly this when a DENY rule uses only HTTP attributes.

</details>

<details>
<summary>9. A namespace uses Istio with <code>STRICT</code> mTLS. A security engineer who knows Cilium well writes a <code>CiliumNetworkPolicy</code> that allows only <code>GET /health</code> from the monitoring Pods, which also have sidecars. What is wrong with the design, and how would you express the same rule?</summary>

Cilium's HTTP rules need to read the request, and between two sidecars the request is encrypted. The proxy on the node cannot find a method or a path in it, so the rule cannot work as intended on this traffic. Express it in the layer that sees the request: an `AuthorizationPolicy` on the called workload with the monitoring ServiceAccount in `principals`, `methods: ["GET"]` and `paths: ["/health"]`. Remember that it becomes the workload's first `ALLOW` policy, so list the other callers too. A `CiliumNetworkPolicy` or `NetworkPolicy` that limits which Pods may connect to the port is still useful below it. Turning mTLS off for the workload would let Cilium read the path, at the price of the encryption and the identity.

</details>

---

## Hands-On Exercise

This exercise follows the module on one disposable two-node kind cluster. You read Pod traffic off the wire, encrypt it, restrict it by identity, HTTP path and DNS name, serve a certificate from cert-manager on a Gateway, encrypt and verify the hop behind it, and then decide which workload and which token may call which path. Each task states the results to expect. The repository's lab harness runs every block of this exercise and checks the main results on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need an x86-64 Linux machine with Docker and a running daemon, kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or a later 3.x release, `curl`, `tar`, `sha256sum`, and network access to the Helm repositories, the container registries, GitHub and `kubernetes.io`. The nodes share your machine's kernel, which must support WireGuard. The exercise has run only on Linux amd64 with Helm 3.22.1; Helm 4, arm64 and Docker Desktop are untested, and the block refuses Helm 4 and other platforms. Use one Bash session for the whole exercise. Give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the platform, the `kubectl` client or Helm is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The kind configuration sets `disableDefaultCNI: true`, so kind installs no network plugin; it keeps kube-proxy. The cluster's kubeconfig is written only into the run directory.

Five helpers keep the later blocks short. `seclab`, `seclab_helm` and `seclab_istioctl` run `kubectl`, `helm` and `istioctl` with this run's kubeconfig and context. `seclab_get` sends one request from a client Pod and prints the body and the HTTP status. `seclab_until` repeats one request from a client Pod until the wanted HTTP status has come back a given number of times in a row, and gives up after three minutes. You need it because a changed policy reaches each data path a moment after the API server accepts it.

```bash
seclab() {
  command kubectl --kubeconfig "${SECLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SECLAB_DIR/cache" --context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_helm() {
  HELM_CACHE_HOME="${SECLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$SECLAB_DIR/helm/config" HELM_DATA_HOME="$SECLAB_DIR/helm/data" \
    command helm --kubeconfig "$SECLAB_DIR/kubeconfig" \
    --kube-context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_istioctl() {
  "${SECLAB_DIR:?run the Setup block first}/files/istio-1.32.2/bin/istioctl" \
    --kubeconfig "$SECLAB_DIR/kubeconfig" --context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_get() {  # usage: seclab_get <namespace> <pod> <url> [curl options]; prints the body and the HTTP status (000: no HTTP response)
  local ns=$1 pod=$2 url=$3; shift 3
  seclab -n "$ns" exec "$pod" -c client -- curl -sS --max-time 4 -w ' (HTTP %{http_code})\n' "$@" "$url"
}
seclab_until() {  # usage: seclab_until <HTTP status> <calls in a row> <namespace> <pod> <url> [curl options]
  local want=$1 need=$2 got='' row=0 deadline=$((SECONDS + 180)); shift 2
  : "${SECLAB_DIR:?run the Setup block first}"
  while (( row < need )); do
    got=$(seclab_get "$@" 2>/dev/null | tail -n 1)
    if [[ $got == *"(HTTP $want)" ]]; then row=$((row + 1))
    elif (( SECONDS >= deadline )); then echo "gave up after 3 minutes: wanted HTTP $want, last answer: ${got:-none}" >&2; return 1
    else row=0; sleep 1; fi
  done
  echo "$need calls in a row: HTTP $want"
}
seclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
seclab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
seclab_missing=$(for seclab_tool in docker kind curl tar sha256sum; do command -v "$seclab_tool" >/dev/null || printf '%s ' "$seclab_tool"; done)
if [[ -n ${SECLAB_CREATED:-} || -n ${SECLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${SECLAB_CLUSTER:-unknown}'. Follow the Cleanup block if SECLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo "This lab downloads Linux x86-64 tools and reads the node's own interfaces; $(uname -sm) is not supported." >&2; false
elif [[ -n $seclab_missing ]]; then
  echo "Missing tools: ${seclab_missing}- install them first." >&2; false
elif [[ -z $seclab_minor || $seclab_minor -lt 36 || $seclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${seclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $seclab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${seclab_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! SECLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SECLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SECLAB_DOCKER_ID; false
else
  SECLAB_DIR=$(mktemp -d /tmp/ckne-seclab.XXXXXXXX) &&
    SECLAB_CLUSTER=ckne-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SECLAB_DOCKER_ID" > "$SECLAB_DIR/docker-id" &&
    printf 'SECLAB_DIR=%s\nSECLAB_CLUSTER=%s\n%s\n' "$SECLAB_DIR" "$SECLAB_CLUSTER" 'SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")' &&
    mkdir "$SECLAB_DIR/files" &&
    cat > "$SECLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SECLAB_CLUSTER" --kubeconfig "$SECLAB_DIR/kubeconfig" \
      --config "$SECLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SECLAB_CREATED=true &&
    SECLAB_CP=$SECLAB_CLUSTER-control-plane && SECLAB_WORKER=$SECLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$SECLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$SECLAB_CP $SECLAB_WORKER " ]] &&
    seclab version && echo "helm $seclab_helm_version" &&
    seclab get nodes
fi
```

Continue only when the block printed the `SECLAB_DIR=...`, `SECLAB_CLUSTER=...` and `SECLAB_DOCKER_ID=...` lines, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it or a later line of the block fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$SECLAB_DIR/files/kind.yaml"; rmdir "$SECLAB_DIR/files"; kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SECLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `SECLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/files/kind.yaml"; rmdir "$SECLAB_DIR/files"; kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`.

The helpers never fall back to another cluster. A new terminal does not have them, so Bash prints `command not found`. When they exist but `SECLAB_DIR` or `SECLAB_CLUSTER` is unset, Bash names the missing variable, prints `run the Setup block first`, and does not run that command.

### Task 1: Read Pod Traffic off the Wire, Then Encrypt It

Install Cilium without encryption first, so that you can see what WireGuard changes. Then place a server on the worker, a client on the control-plane node, and a Pod with `tcpdump` in the worker's own network namespace.

```bash
seclab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --set ipam.mode=kubernetes --set operator.replicas=1
seclab -n kube-system rollout status daemonset/cilium --timeout=300s
seclab wait --for=condition=Ready node --all --timeout=300s
seclab create namespace wire
seclab -n wire apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: server
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_WORKER:?run the Setup block first}
  containers:
  - name: server
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_CP:?run the Setup block first}
  tolerations:
  - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: capture
spec:
  hostNetwork: true
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_WORKER:?run the Setup block first}
  containers:
  - name: tcpdump
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
    securityContext:
      privileged: true
EOF
seclab -n wire wait --for=condition=Ready pod --all --timeout=300s
SECLAB_SERVER_IP=$(seclab -n wire get pod server -o jsonpath='{.status.podIP}') && echo "server Pod: $SECLAB_SERVER_IP"
```

Expected results: `STATUS: deployed`, both nodes `condition met`, three Pods `condition met`, and the server's Pod address.

Define two capture helpers and take the first capture. `seclab_watch` starts a 15-second capture on one of the worker's interfaces in the background and returns once `tcpdump` listens. `seclab_seen` counts the lines of a saved capture that contain a text.

```bash
seclab_watch() {  # usage: seclab_watch <interface> <file name> <filter>
  local try
  : "${SECLAB_DIR:?run the Setup block first}"
  seclab -n wire exec capture -- timeout 15 tcpdump -l -A -nn -i "$1" "$3" \
    > "${SECLAB_DIR:?run the Setup block first}/files/$2" 2>&1 &
  SECLAB_WATCH+=("$!")
  for try in {1..20}; do grep -aq 'listening on' "$SECLAB_DIR/files/$2" && return; sleep 0.5; done
  echo "tcpdump did not start on $1" >&2; return 1
}
seclab_watched() { wait "${SECLAB_WATCH[@]}"; SECLAB_WATCH=(); }  # waits for the running captures to end
seclab_seen() { grep -acF -- "$1" "${SECLAB_DIR:?run the Setup block first}/files/$2" || true; }  # usage: seclab_seen <text> <file name>
SECLAB_WATCH=()
seclab_until 200 1 wire client "http://$SECLAB_SERVER_IP:8080/hostname"
seclab_watch eth0 before-eth0.txt 'udp port 8472 or tcp port 8080'
seclab_get wire client "http://$SECLAB_SERVER_IP:8080/echo?msg=wire-secret"
seclab_watched
echo "eth0 before encryption: $(seclab_seen wire-secret before-eth0.txt) lines show the message"
grep -a -m 2 -F "$SECLAB_SERVER_IP.8080" "$SECLAB_DIR/files/before-eth0.txt"
```

Expected results: the server echoes `wire-secret` with `HTTP 200`, and at least one line of the capture shows the same text. The Pods' addresses are visible too, inside VXLAN packets between the nodes. Anyone who can read that network can read the request.

Turn WireGuard on. The value changes the agent's configuration, and each agent reads it when it starts, so restart them. **Predict first:** the next block captures on `eth0` and on Cilium's WireGuard device `cilium_wg0` at the same time. Where will the message appear?

```bash
seclab_helm upgrade cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --reuse-values --set encryption.enabled=true --set encryption.type=wireguard
seclab -n kube-system rollout restart daemonset/cilium
seclab -n kube-system rollout status daemonset/cilium --timeout=300s
seclab_peers() {  # prints one line per node: the agent's encryption status
  local pod
  : "${SECLAB_DIR:?run the Setup block first}"
  for pod in $(seclab -n kube-system get pods -l k8s-app=cilium -o name); do
    seclab -n kube-system exec "$pod" -c cilium-agent -- cilium-dbg status | grep Encryption
  done
}
: "${SECLAB_DIR:?run the Setup block first}"; for seclab_try in {1..60}; do [[ $(seclab_peers 2>/dev/null | grep -c 'Peers: 1') -eq 2 ]] && break; sleep 3; done
seclab_peers
seclab -n kube-system exec daemonset/cilium -c cilium-agent -- cilium-dbg encrypt status
seclab_until 200 5 wire client "http://$SECLAB_SERVER_IP:8080/hostname"
seclab_watch eth0 after-eth0.txt 'udp port 51871 or udp port 8472 or tcp port 8080'
seclab_watch cilium_wg0 after-wg0.txt 'udp port 8472'
seclab_get wire client "http://$SECLAB_SERVER_IP:8080/echo?msg=wire-secret"
seclab_watched
echo "eth0 after encryption: $(seclab_seen wire-secret after-eth0.txt) lines show the message, $(seclab_seen "$SECLAB_SERVER_IP.8080" after-eth0.txt) packets name the server Pod, $(seclab_seen '.51871 >' after-eth0.txt) are WireGuard packets"
echo "cilium_wg0 after encryption: $(seclab_seen wire-secret after-wg0.txt) lines show the message"
```

Expected results: both agents report `Encryption: Wireguard` with `Peers: 1`, one peer for each other node. On `eth0`, no line shows the message and no packet names the server Pod; only UDP port 51871 is left for this traffic. The same request is readable on `cilium_wg0`.

<details>
<summary>Solution notes for Task 1</summary>

`cilium_wg0` is where Cilium hands a packet to WireGuard, so a capture there shows the traffic before encryption (or after decryption), still inside VXLAN. That is not a leak. The proof is the pair of captures: readable on `cilium_wg0`, unreadable on the interface that leaves the node. `Peers: 1` alone proves only that the peer is configured.

You may still see a few packets on UDP port 8472 in `after-eth0.txt`. They belong to the nodes themselves, for example Cilium's health checks from a node to a remote Pod address. By default Cilium encrypts Pod-to-Pod traffic only.

</details>

### Task 2: Allow Traffic by Identity, Then by HTTP Path

Run an API and three clients in one namespace. The labels, not the names, decide what a policy applies to.

```bash
seclab create namespace shop
seclab -n shop apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
  labels: {app: api}
spec:
  containers:
  - name: api
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: {app: api}
  ports: [{port: 8080}]
---
apiVersion: v1
kind: Pod
metadata:
  name: frontend
  labels: {role: frontend}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: other
  labels: {role: other}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: reports
  labels: {role: reports}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
seclab -n shop wait --for=condition=Ready pod --all --timeout=300s
seclab_until 200 3 shop other http://api:8080/hostname
cat > "${SECLAB_DIR:?run the Setup block first}/files/api-l4.yaml" <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-l4
spec:
  podSelector:
    matchLabels: {app: api}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - podSelector:
        matchLabels: {role: frontend}
    ports:
    - {protocol: TCP, port: 8080}
EOF
seclab -n shop apply -f "$SECLAB_DIR/files/api-l4.yaml"
seclab_until 000 3 shop other http://api:8080/hostname
seclab_get shop other http://api:8080/hostname || echo "other: curl exit $?"
seclab_get shop frontend 'http://api:8080/echo?msg=any-path'
```

Expected results: `other` reaches the API before the policy (`HTTP 200`) and gets no answer after it (`HTTP 000`). `curl` exits with 28, a timeout, because the packets are dropped. `frontend` still reaches it, on any path.

Now replace it with a policy that reads HTTP. It allows the same client, but only `GET /hostname`.

```bash
seclab -n shop delete networkpolicy api-l4
seclab -n shop apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: api-l7
spec:
  endpointSelector:
    matchLabels: {app: api}
  ingress:
  - fromEndpoints:
    - matchLabels: {role: frontend}
    toPorts:
    - ports:
      - {port: "8080", protocol: TCP}
      rules:
        http:
        - {method: GET, path: "/hostname"}
EOF
seclab_until 403 5 shop frontend 'http://api:8080/echo?msg=any-path'
seclab_get shop frontend 'http://api:8080/echo?msg=any-path'
seclab_get shop frontend http://api:8080/hostname
seclab_until 000 3 shop other http://api:8080/hostname
```

Expected results: `/echo` now returns `Access denied` with `HTTP 403`, `/hostname` returns `api` with `HTTP 200`, and `other` still gets no HTTP answer at all.

**Predict first:** a colleague applies the first policy again "as a second layer of defence". Both policies now select the API Pod. Does `frontend` get 403 or 200 on `/echo`?

```bash
seclab -n shop apply -f "$SECLAB_DIR/files/api-l4.yaml"
seclab_until 200 5 shop frontend 'http://api:8080/echo?msg=any-path'
seclab -n shop delete networkpolicy api-l4
seclab_until 403 5 shop frontend 'http://api:8080/echo?msg=any-path'
```

<details>
<summary>Check the result and the reason</summary>

`HTTP 200`: the second policy opened what the first had closed. Allow rules add up. `api-l4` allows every request from `frontend` on port 8080, and Cilium's documentation says that the layer 7 part of a rule has no effect when a similar layer 4 rule without one is also specified. Deleting `api-l4` brings the 403 back. When an L7 rule seems to be ignored, list every policy that selects the Pod: `kubectl get networkpolicy,ciliumnetworkpolicy -n shop` and any `CiliumClusterwideNetworkPolicy`.

</details>

### Task 3: Allow Egress to One DNS Name

The `reports` Pod may call `kubernetes.io` over HTTPS and nothing else outside the cluster. Write the DNS rule together with the name rule: Cilium learns the addresses behind a name from the DNS answers that its proxy sees.

```bash
seclab_until 200 1 shop reports https://github.com
seclab -n shop apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: reports-egress
spec:
  endpointSelector:
    matchLabels: {role: reports}
  egress:
  - toEndpoints:
    - matchLabels:
        k8s:io.kubernetes.pod.namespace: kube-system
        k8s:k8s-app: kube-dns
    toPorts:
    - ports:
      - {port: "53", protocol: ANY}
      rules:
        dns:
        - {matchPattern: "*"}
  - toFQDNs:
    - {matchName: kubernetes.io}
    toPorts:
    - ports:
      - {port: "443", protocol: TCP}
EOF
seclab_until 000 3 shop reports https://github.com
seclab_until 200 1 shop reports https://kubernetes.io/ -o /dev/null
seclab_get shop reports https://github.com -o /dev/null || echo "reports: curl exit $?"
seclab -n shop exec reports -c client -- dig +short github.com
SECLAB_AGENT=$(seclab -n kube-system get pods -l k8s-app=cilium --field-selector "spec.nodeName=$SECLAB_WORKER" -o jsonpath='{.items[0].metadata.name}')
seclab -n kube-system exec "$SECLAB_AGENT" -c cilium-agent -- cilium-dbg fqdn cache list | grep -E 'kubernetes\.io|github\.com'
```

Expected results: before the policy `github.com` answers `HTTP 200`; after it, nothing, and `curl` exits with 28. `kubernetes.io` answers `HTTP 200`. The name `github.com` still resolves, because the DNS rule allows every query, and the agent's cache lists the addresses it learned. The block is at the connection, not at the lookup.

### Task 4: Install the Gateway API, cert-manager and Istio

Install in this order: cert-manager looks for the Gateway API resources when it starts. `istioctl` comes from the release archive; each download is checked against its recorded digest before it is used.

```bash
seclab_fetch() {  # usage: seclab_fetch <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${SECLAB_DIR:?run the Setup block first}/files/$1" "$3" &&
    echo "$2  $SECLAB_DIR/files/$1" | sha256sum -c -
}
seclab_fetch gateway-api.yaml cf9ea2a1d53aec68bacc6cc47985cdd8143b6fb217ef6e6944693555acb67f54 \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml &&
  seclab apply --server-side -f "$SECLAB_DIR/files/gateway-api.yaml" >/dev/null &&
  seclab wait --for=condition=Established --timeout=60s crd/gateways.gateway.networking.k8s.io \
    crd/backendtlspolicies.gateway.networking.k8s.io crd/tlsroutes.gateway.networking.k8s.io
seclab_helm install cert-manager cert-manager --repo https://charts.jetstack.io --version v1.22.0 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --set config.gatewayAPI.enabled=true \
  --wait --timeout 5m
seclab_fetch istio.tar.gz a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11 \
  https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz &&
  tar -xzf "$SECLAB_DIR/files/istio.tar.gz" -C "$SECLAB_DIR/files" &&
  seclab_istioctl install -y --set profile=minimal --set meshConfig.accessLogFile=/dev/stdout
seclab get gatewayclass
```

Expected results: `OK` for both downloads, `STATUS: deployed` for cert-manager, and a `GatewayClass` named `istio` with `ACCEPTED` `True`. The `minimal` profile installs only the control plane; Istio creates a gateway's Deployment and Service when you create a `Gateway`.

### Task 5: Serve a cert-manager Certificate on a Gateway

Build a small private CA first: a self-signed issuer signs one CA certificate, and a second issuer signs with that CA. Then run a backend that speaks only HTTPS, and a client that trusts the CA.

```bash
seclab apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: selfsigned
spec:
  selfSigned: {}
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: lab-root-ca
  namespace: cert-manager
spec:
  isCA: true
  commonName: ckne-lab-root-ca
  secretName: lab-root-ca
  privateKey: {algorithm: ECDSA, size: 256}
  issuerRef: {name: selfsigned, kind: ClusterIssuer}
---
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: lab-ca
spec:
  ca:
    secretName: lab-root-ca
EOF
seclab -n cert-manager wait --for=condition=Ready certificate/lab-root-ca --timeout=120s
seclab wait --for=condition=Ready clusterissuer/lab-ca --timeout=120s
seclab create namespace edge
seclab -n cert-manager get secret lab-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "${SECLAB_DIR:?run the Setup block first}/files/lab-ca.crt"
seclab -n edge create configmap lab-ca --from-file=ca.crt="$SECLAB_DIR/files/lab-ca.crt"
seclab -n edge apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: backend-tls
spec:
  secretName: backend-tls
  dnsNames: ["backend.edge.svc.cluster.local"]
  issuerRef: {name: lab-ca, kind: ClusterIssuer}
---
apiVersion: v1
kind: Pod
metadata:
  name: backend
  labels: {app: backend}
spec:
  containers:
  - name: backend
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8443", "--tls-cert-file=/tls/tls.crt", "--tls-private-key-file=/tls/tls.key"]
    volumeMounts:
    - {name: tls, mountPath: /tls, readOnly: true}
  volumes:
  - name: tls
    secret: {secretName: backend-tls}
---
apiVersion: v1
kind: Service
metadata:
  name: backend
spec:
  selector: {app: backend}
  ports: [{port: 8443}]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
    volumeMounts:
    - {name: ca, mountPath: /lab-ca, readOnly: true}
  volumes:
  - name: ca
    configMap: {name: lab-ca}
EOF
seclab -n edge wait --for=condition=Ready pod --all --timeout=300s
```

Expected results: `condition met` for the CA certificate, the `lab-ca` issuer and both Pods. The backend Pod could start only after cert-manager had created its Secret.

Create the `Gateway` with the issuer annotation. Nobody writes a `Certificate` for `gw.ckne.test`; look for the one that appears.

```bash
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge
  annotations:
    cert-manager.io/cluster-issuer: lab-ca
    networking.istio.io/service-type: ClusterIP
spec:
  gatewayClassName: istio
  listeners:
  - name: https
    hostname: gw.ckne.test
    port: 443
    protocol: HTTPS
    tls:
      mode: Terminate
      certificateRefs:
      - {name: gw-tls}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: backend
spec:
  parentRefs:
  - {name: edge}
  hostnames: ["gw.ckne.test", "shared.ckne.test"]
  rules:
  - backendRefs:
    - {name: backend, port: 8443}
EOF
for seclab_try in {1..60}; do seclab -n edge get certificate gw-tls >/dev/null 2>&1 && break; sleep 2; done
seclab -n edge wait --for=condition=Ready certificate/gw-tls --timeout=120s
seclab -n edge wait --for=condition=Programmed gateway/edge --timeout=300s
seclab -n edge get certificate gw-tls -o jsonpath='names: {.spec.dnsNames}, issuer: {.spec.issuerRef.name}, owner: {.metadata.ownerReferences[0].kind}{"\n"}'
seclab -n edge get gateway edge -o jsonpath='address: {.status.addresses[0].type}={.status.addresses[0].value}{"\n"}'
SECLAB_GW_IP=$(seclab -n edge get service edge-istio -o jsonpath='{.spec.clusterIP}') && echo "gateway Service: $SECLAB_GW_IP"
SECLAB_TLS=(--cacert /lab-ca/ca.crt)
for seclab_name in gw.ckne.test:443 shared.ckne.test:443 audit.ckne.test:443 backend.edge.svc.cluster.local:8443; do SECLAB_TLS+=(--resolve "$seclab_name:$SECLAB_GW_IP"); done
seclab_until 400 3 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}" -v --stderr - | grep -E 'subjectAltName|issuer:|verify result|^Client sent|HTTP 4'
```

Expected results: a `Certificate` for `gw.ckne.test`, issued by `lab-ca` and owned by the `Gateway`. The gateway's address is a host name, because the lab asks for a ClusterIP Service, so the client uses `--resolve` with that Service's address. The handshake verifies: `issuer: CN=ckne-lab-root-ca` and `subjectAltName: "gw.ckne.test" matches`. The answer is still an error, `HTTP 400` with `Client sent an HTTP request to an HTTPS server.` (`--stderr -` makes curl write its `-v` lines to the same output as the body, so `kubectl exec` cannot mix the two mid-line.) Which hop failed?

<details>
<summary>Check the hop</summary>

The client's hop works: its certificate was verified before any HTTP was sent. The second hop fails. The gateway ended the client's TLS session and opened a plain HTTP connection to a backend that expects HTTPS, and the message is the backend's. Nothing in the `Gateway` or the `HTTPRoute` tells the gateway to use TLS towards the Service.

</details>

### Task 6: Encrypt and Verify the Hop Behind the Gateway

A `BackendTLSPolicy` tells the gateway to use TLS towards a Service, which CA to trust, and which name to expect.

```bash
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: BackendTLSPolicy
metadata:
  name: backend
spec:
  targetRefs:
  - {group: "", kind: Service, name: backend}
  validation:
    caCertificateRefs:
    - {group: "", kind: ConfigMap, name: lab-ca}
    hostname: backend.edge.svc.cluster.local
    subjectAltNames:
    - {type: Hostname, hostname: backend.edge.svc.cluster.local}
EOF
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab -n edge get backendtlspolicy backend -o jsonpath='{range .status.ancestors[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

Expected results: `backend (HTTP 200)`, and the policy reports `Accepted=True` and `ResolvedRefs=True`. The pair can appear more than once, because the status has one entry for each object through which the policy applies.

A 200 proves that the hop works. It does not prove that the gateway checks anything. Test the checks by breaking them, one at a time: first the name, then the CA. `seclab_gateway_restart` replaces the gateway's Pod before each test, because a gateway with open connections to the backend can keep answering after the policy changed.

```bash
seclab_upstream() {  # prints the TLS settings of the gateway's connection to the backend
  seclab_istioctl proxy-config cluster deployment/edge-istio -n edge --fqdn backend.edge.svc.cluster.local -o json |
    grep -oE '"(sni|exact)": "[^"]*"|configmap://[^"]*' | sort -u
}
seclab_gateway_restart() {  # usage: seclab_gateway_restart <text the gateway's TLS settings must show first>
  local try
  : "${SECLAB_DIR:?run the Setup block first}"
  for try in {1..60}; do [[ $(seclab_upstream) == *"$1"* ]] && break; sleep 2; done
  [[ $(seclab_upstream) == *"$1"* ]] || { echo "the gateway never received '$1'" >&2; return 1; }
  seclab -n edge delete pod -l gateway.networking.k8s.io/gateway-name=edge >/dev/null &&
    seclab -n edge rollout status deployment/edge-istio --timeout=180s
}
seclab_tls_error() {  # prints the first upstream certificate failure in the gateway's access log
  : "${SECLAB_DIR:?run the Setup block first}"
  seclab -n edge logs deployment/edge-istio | grep -oE 'CERTIFICATE_VERIFY_FAILED[^" }]*' | awk 'NR == 1 {print; found = 1} END {exit !found}'
}
seclab_upstream
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"subjectAltNames":[{"type":"Hostname","hostname":"wrong.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart wrong.edge.svc.cluster.local
seclab_until 503 10 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
for seclab_try in {1..15}; do seclab_tls_error && break; sleep 2; done
```

Expected results: before the change, the gateway's settings show the CA from the ConfigMap, the server name to send (`sni`) and the name to accept (`exact`). After it, ten answers with `HTTP 503`, and an access-log entry with `CERTIFICATE_VERIFY_FAILED` and `verify_cert_failed:_SAN_matcher`. The client sees only the 503. The gateway's log has the reason.

Repair the name and point the policy at a CA that did not sign the backend's certificate.

```bash
seclab apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: other-root-ca
  namespace: cert-manager
spec:
  isCA: true
  commonName: ckne-other-root-ca
  secretName: other-root-ca
  privateKey: {algorithm: ECDSA, size: 256}
  issuerRef: {name: selfsigned, kind: ClusterIssuer}
EOF
seclab -n cert-manager wait --for=condition=Ready certificate/other-root-ca --timeout=120s
seclab -n cert-manager get secret other-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "${SECLAB_DIR:?run the Setup block first}/files/other-ca.crt"
seclab -n edge create configmap other-ca --from-file=ca.crt="$SECLAB_DIR/files/other-ca.crt"
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"other-ca"}],"subjectAltNames":[{"type":"Hostname","hostname":"backend.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart other-ca
seclab_until 503 10 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
for seclab_try in {1..15}; do seclab_tls_error && break; sleep 2; done
```

Expected results: `HTTP 503` again, and this time the log says `unable_to_get_local_issuer_certificate`. The two faults look the same to the client and different in the log.

One more test, of the pinned Istio rather than of the API: remove `subjectAltNames` and put the wrong name in `hostname`, with the right CA.

```bash
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"lab-ca"}],"hostname":"wrong.edge.svc.cluster.local","subjectAltNames":null}}}'
seclab_gateway_restart wrong.edge.svc.cluster.local
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_upstream
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"hostname":"backend.edge.svc.cluster.local","subjectAltNames":[{"type":"Hostname","hostname":"backend.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart '"exact": "backend.edge.svc.cluster.local"'
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
```

Expected results: `HTTP 200`, although the backend's certificate does not contain the name. The gateway's settings still show `sni` with the wrong name, but no `exact` line: nothing is compared. The specification requires this connection to fail. Istio 1.32.2 uses `hostname` only as the server name it sends, unless its control plane runs with `ENABLE_GATEWAY_API_TLS_HOSTNAME_VALIDATION=true`; the release notes say so. The block then restores the correct policy.

### Task 7: Use a Certificate from Another Namespace

A platform team keeps certificates in the namespace `certs`. Add a listener that refers to one of them.

```bash
seclab create namespace certs
seclab -n certs apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: shared-tls
spec:
  secretName: shared-tls
  dnsNames: ["shared.ckne.test"]
  issuerRef: {name: lab-ca, kind: ClusterIssuer}
EOF
seclab -n certs wait --for=condition=Ready certificate/shared-tls --timeout=120s
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"https-shared","hostname":"shared.ckne.test","port":443,"protocol":"HTTPS","tls":{"mode":"Terminate","certificateRefs":[{"name":"shared-tls","namespace":"certs"}]}}}]'
seclab_listener() {  # usage: seclab_listener <listener> <reason>; waits until the listener's ResolvedRefs condition shows the reason
  local try got=''
  : "${SECLAB_DIR:?run the Setup block first}"
  for try in {1..60}; do
    got=$(seclab -n edge get gateway edge -o jsonpath="{.status.listeners[?(@.name=='$1')].conditions[?(@.type=='ResolvedRefs')].reason}")
    [[ $got == "$2" ]] && { echo "listener $1: ResolvedRefs reason $got"; return; }; sleep 2
  done
  echo "listener $1 still reports '${got:-nothing}'" >&2; return 1
}
seclab_listener https-shared RefNotPermitted
seclab_listener https ResolvedRefs
seclab_until 200 3 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab -n certs apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: edge-gateway
spec:
  from:
  - {group: gateway.networking.k8s.io, kind: Gateway, namespace: edge}
  to:
  - {group: "", kind: Secret, name: shared-tls}
EOF
seclab_listener https-shared ResolvedRefs
seclab_until 200 3 edge client https://shared.ckne.test/hostname "${SECLAB_TLS[@]}"
```

Expected results: the new listener reports `RefNotPermitted`, while the first listener stays `ResolvedRefs` and still answers `HTTP 200`. After the grant it reports `ResolvedRefs`, and `shared.ckne.test` answers `HTTP 200` with a certificate that the client verified. cert-manager's annotation did not create this certificate: it skips a listener whose Secret is in another namespace, so the block creates a `Certificate` in `certs`.

### Task 8: Pass TLS Through to the Backend

With `Passthrough`, the gateway reads the requested server name and forwards the encrypted stream. The client then sees the backend's own certificate. Give the route a Service of its own, without a `BackendTLSPolicy`.

```bash
seclab -n edge expose pod backend --name=backend-passthrough --port=8443
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"passthrough","hostname":"backend.edge.svc.cluster.local","port":8443,"protocol":"TLS","tls":{"mode":"Passthrough"},"allowedRoutes":{"kinds":[{"kind":"TLSRoute"}]}}}]'
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: TLSRoute
metadata:
  name: backend-passthrough
spec:
  parentRefs:
  - {name: edge, sectionName: passthrough}
  hostnames: ["backend.edge.svc.cluster.local"]
  rules:
  - backendRefs:
    - {name: backend-passthrough, port: 8443}
EOF
seclab_until 200 3 edge client https://backend.edge.svc.cluster.local:8443/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://backend.edge.svc.cluster.local:8443/hostname "${SECLAB_TLS[@]}" -v --stderr - | grep -E 'subjectAltName|issuer:|HTTP 200'
seclab -n edge get gateway edge -o jsonpath='{range .status.listeners[*]}{.name}: {.attachedRoutes} route(s){"\n"}{end}'
```

Expected results: `subjectAltName: "backend.edge.svc.cluster.local" matches`, which is the backend's certificate and not one of the gateway's, and one attached route on each listener.

### Task 9: Require mTLS Between Pods

Start an API and two clients with Istio sidecars, each with its own ServiceAccount, and a `legacy` client without a sidecar. They all run on the worker, so WireGuard does not encrypt anything between them.

```bash
seclab create namespace mesh && seclab label namespace mesh istio-injection=enabled && seclab create namespace legacy
for seclab_name in api client-a client-b; do seclab -n mesh create serviceaccount "$seclab_name"; done
seclab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
  namespace: mesh
  labels: {app: api}
spec:
  serviceAccountName: api
  containers:
  - name: api
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: mesh
spec:
  selector: {app: api}
  ports: [{name: http, port: 8080}]
---
apiVersion: v1
kind: Pod
metadata:
  name: client-a
  namespace: mesh
spec:
  serviceAccountName: client-a
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client-b
  namespace: mesh
spec:
  serviceAccountName: client-b
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: legacy
  namespace: legacy
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
seclab -n mesh wait --for=condition=Ready pod --all --timeout=300s && seclab -n legacy wait --for=condition=Ready pod --all --timeout=300s
seclab get pods -A -o wide | grep -E '^(NAMESPACE|mesh|legacy)'
seclab_until 200 3 mesh client-a http://api.mesh:8080/hostname
seclab_until 200 3 legacy legacy http://api.mesh:8080/hostname
SECLAB_CLIENT_A_IP=$(seclab -n mesh get pod client-a -o jsonpath='{.status.podIP}')
seclab_watch any mesh.txt 'tcp port 8080'
seclab_get legacy legacy 'http://api.mesh:8080/echo?msg=from-legacy'
seclab_get mesh client-a 'http://api.mesh:8080/echo?msg=from-client-a'
seclab_watched
echo "legacy: $(seclab_seen from-legacy mesh.txt) lines readable; client-a: $(seclab_seen from-client-a mesh.txt) lines readable in $(seclab_seen "IP $SECLAB_CLIENT_A_IP." mesh.txt) packets"
```

Expected results: both requests return `HTTP 200`. On the worker's interfaces the `legacy` message is readable, and the `client-a` message is not, although its packets are there. The sidecars used mTLS without any policy, and the API still accepted plaintext from `legacy`: the default mode is `PERMISSIVE`.

Now accept mTLS only, and look at the identity that the API's sidecar verified.

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
spec:
  mtls:
    mode: STRICT
EOF
seclab_until 000 5 legacy legacy http://api.mesh:8080/hostname
seclab -n legacy exec legacy -c client -- curl -sS --max-time 4 http://api.mesh:8080/hostname || echo "legacy: curl exit $?"
seclab_get mesh client-a 'http://api.mesh:8080/header?key=X-Forwarded-Client-Cert' | tr ';' '\n' | grep -E '^URI|^By'
seclab_istioctl x describe pod api -n mesh | grep -i mtls
```

Expected results: `legacy` gets no HTTP answer, and `curl` exits with 56, because the API's sidecar accepts the TCP connection and then closes it. The header shows `URI=spiffe://cluster.local/ns/mesh/sa/client-a`, and `istioctl` reports `Workload mTLS mode: STRICT`.

### Task 10: Decide Which Workload May Call Which Path

Allow `client-a`, and only `GET` on two paths.

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-allow
spec:
  selector:
    matchLabels: {app: api}
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/mesh/sa/client-a"]
    to:
    - operation:
        methods: ["GET"]
        paths: ["/hostname", "/header"]
EOF
seclab_until 403 10 mesh client-b http://api.mesh:8080/hostname
seclab_get mesh client-b http://api.mesh:8080/hostname
seclab_until 200 10 mesh client-a http://api.mesh:8080/hostname
seclab_until 403 10 mesh client-a 'http://api.mesh:8080/echo?msg=hi'
```

Expected results: `client-b` gets `RBAC: access denied` with `HTTP 403`, although no rule mentions it. `client-a` gets 200 on `/hostname` and 403 on `/echo`. The checks ask for ten answers in a row, because old and new answers can alternate for a few seconds after a change.

Now deny requests that carry a debug header. `client-a`'s request to `/hostname` then matches an ALLOW rule and a DENY rule at the same time, so the evaluation order decides.

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-deny-debug
spec:
  selector:
    matchLabels: {app: api}
  action: DENY
  rules:
  - to:
    - operation:
        ports: ["8080"]
    when:
    - key: request.headers[x-debug]
      values: ["true"]
EOF
seclab_until 403 10 mesh client-a http://api.mesh:8080/hostname -H 'x-debug: true'
seclab_until 200 10 mesh client-a http://api.mesh:8080/hostname
```

Expected results: with the header, `client-a` gets 403 on the path it is allowed to call; without it, 200.

<details>
<summary>Solution notes for Task 10</summary>

Istio checks DENY policies before ALLOW policies, whatever order you applied them in. Without the header, no DENY rule matches, and the ALLOW rule decides. The DENY rule names port 8080 on purpose. Istio's reference recommends scoping a DENY rule that uses HTTP attributes to a port, because on plain TCP traffic the missing attributes count as matches.

</details>

### Task 11: Require a Valid Token

Service identity says which workload calls. A JSON Web Token says on whose behalf. Remove Task 10's policies, so that you see each object on its own, and add Istio's sample issuer.

```bash
seclab -n mesh delete authorizationpolicy api-allow api-deny-debug
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname
seclab_fetch jwks.json 140682cf86b98a53c51b10d42b8047027d412608bd8663964670c0708746e020 \
  https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/jwks.json &&
  seclab_fetch demo.jwt 040a3ece426701f8bb68540cb81844971f78b0ef6815af58d440a0e0d75e80d5 \
    https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/demo.jwt &&
  SECLAB_BEARER="Authorization: Bearer $(tr -d '\n' < "$SECLAB_DIR/files/demo.jwt")"
seclab -n mesh apply -f - <<EOF
apiVersion: security.istio.io/v1
kind: RequestAuthentication
metadata:
  name: api-jwt
spec:
  selector:
    matchLabels: {app: api}
  jwtRules:
  - issuer: testing@secure.istio.io
    jwks: '$(tr -d '\n' < "$SECLAB_DIR/files/jwks.json")'
EOF
seclab_until 401 10 mesh client-b http://api.mesh:8080/hostname -H 'Authorization: Bearer not.a.token'
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname -H "$SECLAB_BEARER"
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname
```

Expected results: a malformed token gets `HTTP 401`, the sample token gets 200, and a request **without** a token also gets 200. With its default settings, `RequestAuthentication` checks a token that is there and does not ask for one. An `AuthorizationPolicy` can demand a token from a certain issuer and subject, for certain paths:

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-require-token
spec:
  selector:
    matchLabels: {app: api}
  action: ALLOW
  rules:
  - from:
    - source:
        requestPrincipals: ["testing@secure.istio.io/testing@secure.istio.io"]
    to:
    - operation:
        paths: ["/hostname"]
EOF
seclab_until 403 10 mesh client-b http://api.mesh:8080/hostname
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname -H "$SECLAB_BEARER"
seclab_until 401 10 mesh client-b http://api.mesh:8080/hostname -H 'Authorization: Bearer not.a.token'
```

Expected results: no token gives 403, the sample token 200, and the malformed token still 401. The two codes separate the two questions: 401 means the token was not accepted, 403 means the request was understood and is not allowed.

### Task 12: Secure a New Consumer Yourself

Build this without copying from the tasks above. Use the Kubernetes, Cilium and Istio documentation, as you would on the exam:

1. The gateway `edge` must also serve `https://audit.ckne.test/`, with a certificate of its own from the issuer `lab-ca`, and forward it to `backend`. Do not write a `Certificate`.
2. `client-b` must be able to call `GET /clientip` on the mesh API without a token. Everything that Task 11 refuses must stay refused.
3. A Pod on the Pod network outside the namespace `mesh` must not be able to open a connection to the mesh API at all. Use the portable Kubernetes object, not a Cilium one.

Decide first which existing objects you have to change, and which requirement needs a new one.

<details>
<summary>One solution</summary>

```bash
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"https-audit","hostname":"audit.ckne.test","port":443,"protocol":"HTTPS","tls":{"mode":"Terminate","certificateRefs":[{"name":"audit-tls"}]}}}]'
seclab -n edge patch httproute backend --type=json -p '[{"op":"add","path":"/spec/hostnames/-","value":"audit.ckne.test"}]'
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-audit
spec:
  selector:
    matchLabels: {app: api}
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/mesh/sa/client-b"]
    to:
    - operation:
        methods: ["GET"]
        paths: ["/clientip"]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-from-mesh
spec:
  podSelector:
    matchLabels: {app: api}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - namespaceSelector:
        matchLabels: {kubernetes.io/metadata.name: mesh}
    ports:
    - {protocol: TCP, port: 8080}
EOF
```

The `Gateway` already carries the issuer annotation, so a listener with a host name and a Secret name is enough for cert-manager. ALLOW policies add up, so a second one opens one path for one identity and leaves the token rule alone. The `NetworkPolicy` works below the sidecar.

</details>

Check your own version, or the solution, with this block. It creates nothing:

```bash
seclab_until 200 3 edge client https://audit.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab -n edge get certificate -o custom-columns=NAME:.metadata.name,NAMES:.spec.dnsNames,READY:.status.conditions[0].status
seclab_until 200 10 mesh client-b http://api.mesh:8080/clientip
seclab_until 403 5 mesh client-a http://api.mesh:8080/clientip
seclab_until 403 5 mesh client-b http://api.mesh:8080/hostname
for seclab_try in {1..30}; do SECLAB_EXIT=0; seclab -n legacy exec legacy -c client -- curl -s --max-time 4 http://api.mesh:8080/hostname 2>/dev/null || SECLAB_EXIT=$?; [[ $SECLAB_EXIT -eq 28 ]] && break; sleep 2; done
echo "legacy: curl exit $SECLAB_EXIT"
```

Expected results: `audit.ckne.test` answers with a verified certificate, and a third `Certificate` exists in `edge`. `client-b` gets 200 on `/clientip` and 403 on `/hostname`; `client-a` gets 403. `legacy` now exits with 28, a timeout, and no longer with 56: before, the sidecar closed the connection; now the network plugin drops the packets, and the sidecar never sees them.

Before you clean up, record what ran:

```bash
seclab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
seclab_helm list -A
```

Expected results: the Cilium, cert-manager, Istio, agnhost and netshoot images with their digests, and two Helm releases at the versions in this module's snapshot.

### Prediction and Transfer Cards

Use these cards to practise the encryption and backend TLS outcomes on cases the tasks did not run. Decide what you would expect, and the next step, before you open each answer.

**Card A.** Task 1's cluster gets a Prometheus Pod on the control-plane node. It scrapes a node exporter on the worker, and the exporter runs with `hostNetwork: true`. You capture on the worker's `eth0` while it scrapes.

<details>
<summary>Check what the capture shows</summary>

Readable metrics. The exporter uses the node's own address, so for Cilium this is traffic from a Pod to a node, and the default WireGuard setting covers only Pod-to-Pod traffic. `encryption.nodeEncryption=true` covers such traffic, as a beta feature, but nodes with the control-plane label opt out of it by default. So on this pair of nodes even that setting is not enough by default. If the metrics are sensitive, serve them over TLS from the exporter.

</details>

**Card B.** In another cluster, an internal CA is kept outside cert-manager. The security team copies a new CA certificate and key into the Secret of a `ca` issuer. The ConfigMap that a `BackendTLSPolicy` refers to keeps the old CA certificate. The backend reloads its certificate whenever its Secret changes. Requests through the gateway still work that day. When does the hop from the gateway to the backend fail, and how should the change have been made?

<details>
<summary>Check the timing</summary>

It fails when the backend's certificate is next renewed. Replacing the CA does not re-issue the certificates that the old one signed, so for now the backend still presents a certificate that the ConfigMap can verify. At renewal, cert-manager signs with the new CA, the backend loads the result, and the gateway answers 503, perhaps weeks after the change. The gateway must trust the new CA before any backend presents a certificate from it. One bundle that holds both CAs would bridge the change, but the Gateway API calls several certificates in one reference implementation-specific, so test it on your controller first. The first hop has the same problem: if the listener's certificate comes from this CA too, clients that trust only the old one start to refuse the gateway at its renewal.

</details>

### Success Criteria

- [ ] Read a request in clear text between two nodes, turned on WireGuard, and proved with a second capture that the request no longer leaves the node in clear text.
- [ ] Restricted an API by client label, then by HTTP method and path, and explained why a second allow policy changed the answer.
- [ ] Allowed egress to one DNS name, and showed that the refusal happens at the connection and not at the lookup.
- [ ] Served a certificate that cert-manager issued for a Gateway listener, and one from another namespace after a `ReferenceGrant`.
- [ ] Encrypted the hop behind the gateway, and made the gateway refuse a wrong name and a wrong CA, with the reason from its log.
- [ ] Passed TLS through to the backend and identified the certificate the client saw.
- [ ] Showed on the wire that mTLS protects same-node traffic, then refused plaintext with `STRICT`.
- [ ] Allowed one workload, denied one kind of request and required a token, and told 401, 403 and a closed connection apart.
- [ ] Secured a new consumer at the gateway, in the mesh and in the network with objects you wrote yourself.

### Cleanup

Remove only what this exercise created: this run's kind cluster, which also removes every object inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `SECLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SECLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
seclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SECLAB_CREATED:-} == true && -n ${SECLAB_CLUSTER:-} && -d ${SECLAB_DIR:-} && -n ${SECLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SECLAB_DIR =~ ^/tmp/ckne-seclab\.[[:alnum:]]{8}$ ||
    $SECLAB_CLUSTER != "ckne-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SECLAB_DIR and $SECLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SECLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SECLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SECLAB_DIR/docker-id is missing or differs from SECLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run seclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SECLAB_CLUSTER" --kubeconfig "$SECLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SECLAB_DIR until deletion of $SECLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SECLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SECLAB_CLUSTER; run seclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SECLAB_DIR/cache" "$SECLAB_DIR/helm" "$SECLAB_DIR/files" && rm -f -- "$SECLAB_DIR/kubeconfig" && if ! extra=$(find "$SECLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SECLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SECLAB_DIR/docker-id" && rmdir -- "$SECLAB_DIR" || { printf '%s\n' "$recorded" > "$SECLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SECLAB_CLUSTER and $SECLAB_DIR."
  unset SECLAB_CREATED SECLAB_CLUSTER SECLAB_DIR SECLAB_DOCKER_ID SECLAB_CP SECLAB_WORKER SECLAB_SERVER_IP SECLAB_WATCH \
    SECLAB_AGENT SECLAB_GW_IP SECLAB_TLS SECLAB_CLIENT_A_IP SECLAB_BEARER SECLAB_EXIT \
    seclab_minor seclab_helm_version seclab_missing seclab_tool seclab_try seclab_name
  unset -f seclab seclab_helm seclab_istioctl seclab_get seclab_until seclab_watch seclab_watched seclab_seen seclab_peers \
    seclab_fetch seclab_upstream seclab_gateway_restart seclab_tls_error seclab_listener
}
if ! seclab_cleanup; then
  echo "seclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-seclab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `SECLAB_DIR=...`, `SECLAB_CLUSTER=...` and `SECLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-seclab.*` shows run directories, and each cluster name is `ckne-seclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `SECLAB_DIR` and `SECLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SECLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-22. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-3.1-gateway-tls-authz.json`, checks the main results on every run. Observations marked as trial runs come from the [lab feasibility report for Modules 2.3 and 3.1](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.3-3.1.md).

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — Domain 4, Network Security and Policy, 25%, and its four competencies.
- [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites. [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment, the SSH workflow and the example tools.
- [Kubernetes: Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — isolation per direction, policies that add up, both ends of a connection, the need for a network plugin, the list of what the API does not offer, and existing connections as implementation defined.
- [Cilium: Network Policy](https://docs.cilium.io/en/stable/network/kubernetes/policy/) — the policy kinds it supports, `ClusterNetworkPolicy` from version 1.20 with `k8sClusterNetworkPolicy.enabled`, and the three tiers. <!-- exam-version-literal: example 1.20 -->
- [Cilium: Layer 7 policies](https://docs.cilium.io/en/stable/security/policy/layer7/) — HTTP `method` and `path` as regular expressions, 403 instead of a drop, the node-local Envoy proxy, a layer 7 rule that has no effect beside a similar layer 4 rule, the DNS proxy, and intercepting only the cluster's DNS service. [Layer 3 policies](https://docs.cilium.io/en/stable/security/policy/layer3/) — `toFQDNs`, address rules generated from DNS answers, and lifetimes. [Deny policies](https://docs.cilium.io/en/stable/security/policy/deny/) — precedence over allow rules, default deny for the Pods they select, and no support for layer 7 or `toFQDNs`. [Policy enforcement](https://docs.cilium.io/en/stable/security/policy/intro/) — default deny per direction, `enableDefaultDeny`, and dropped packets that end in a timeout.
- [Cilium: WireGuard encryption](https://docs.cilium.io/en/stable/security/network/encryption-wireguard/) — the Helm values, UDP port 51871, keys in `CiliumNode`, the peer count, same-node traffic, double encapsulation in tunnel mode, node-to-node encryption as beta with the control-plane opt-out, and the table of encrypted traffic. [IPsec encryption](https://docs.cilium.io/en/stable/security/network/encryption-ipsec/) — the `cilium-ipsec-keys` Secret, key rotation and same-node traffic.
- [Cilium: Integration with Istio](https://docs.cilium.io/en/stable/network/servicemesh/istio/) — one layer 7 HTTP policy engine at a time, `mtls.mode=DISABLE` for workloads that Cilium should inspect, kube-proxy as the recommended setup, `socketLB.hostNamespaceOnly` without it, `cni.exclusive` for other CNI plugins, and `hostNetwork` for `istiod` with an overlay. [Host firewall](https://docs.cilium.io/en/stable/security/host-firewall/) — host policies cover Pods in the host network.
- [Cilium: HTTPS example for the Gateway API](https://docs.cilium.io/en/stable/network/servicemesh/gateway-api/https/) and [`BackendTLSPolicy` example](https://docs.cilium.io/en/stable/network/servicemesh/gateway-api/backendtlspolicy/) — the two pages on the exam's allowed list that show these objects.
- [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Network Policy API: overview](https://network-policy-api.sigs.k8s.io/api-overview/), [`clusternetworkpolicy_types.go`, v0.3.1](https://github.com/kubernetes-sigs/network-policy-api/blob/v0.3.1/apis/v1beta1/clusternetworkpolicy_types.go) and [CHANGELOG](https://github.com/kubernetes-sigs/network-policy-api/blob/v0.3.1/CHANGELOG.md) — tiers, priority, `Accept`, `Deny` and `Pass`, `networks` as an egress peer, and `ClusterNetworkPolicy` replacing `AdminNetworkPolicy` and `BaselineAdminNetworkPolicy`.
- [cert-manager: Annotated Gateway resource](https://cert-manager.io/docs/usage/gateway/) — enabling Gateway API support, CRDs before cert-manager, the annotations, including duration, renewal and key settings, which listeners are skipped, and the name and host names of the generated `Certificate`. [Certificate resource](https://cert-manager.io/docs/usage/certificate/) — 90 days and renewal after two thirds. [CA issuer](https://cert-manager.io/docs/configuration/ca/) — no automatic CA rotation and no re-issuance. [Supported releases](https://cert-manager.io/docs/releases/) — Kubernetes versions for the snapshot.
- Gateway API v1.7.1 types: [`gateway_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/gateway_types.go) — listener TLS modes, `certificateRefs`, `RefNotPermitted` and `InvalidCertificateRef`; [`backendtlspolicy_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/backendtlspolicy_types.go) — `hostname`, `subjectAltNames`, `caCertificateRefs` with `ca.crt`, support levels, failing connections for an invalid CA reference, and `TLSRoute` with termination as a target; [`tlsroute_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/tlsroute_types.go) — SNI matching and `Passthrough` listeners; [`referencegrant_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/referencegrant_types.go) — grants for Secrets, and an omitted name covering every object of the kind. [Release v1.7.1](https://github.com/kubernetes-sigs/gateway-api/releases/tag/v1.7.1) — the CRDs the lab installs.
- [Istio 1.32.2 release notes](https://istio.io/latest/news/releases/1.32.x/announcing-1.32.2/) — `ENABLE_GATEWAY_API_TLS_HOSTNAME_VALIDATION` and what `hostname` does without it. <!-- exam-version-literal: example 1.32 --> [ISTIO-SECURITY-2026-006](https://istio.io/latest/news/security/istio-security-2026-006/) — CVE-2026-144418, sidecars that sent plaintext when a CA reference could not be resolved, and gateways that failed closed.
- [Istio: Security concepts](https://istio.io/latest/docs/concepts/security/) — identities, `PERMISSIVE` and `STRICT`, policy scope, requests without a token, the evaluation order, `rules` that match nothing or everything, mTLS as a condition for `principals`, and policies reaching workloads at different times.
- [Istio: Authorization Policy reference](https://istio.io/latest/docs/reference/config/security/authorization-policy/) — missing HTTP attributes in a `DENY` rule on TCP traffic, and scoping such a rule to a port. [TCP authorization task](https://istio.io/latest/docs/tasks/security/authorization/authz-tcp/) — a refused TCP connection. [PeerAuthentication reference](https://istio.io/latest/docs/reference/config/security/peer_authentication/) and [RequestAuthentication reference](https://istio.io/latest/docs/reference/config/security/request_authentication/) — modes, tokens that are validated but not required by default, and `presence`.
- [Istio: Security best practices](https://istio.io/latest/docs/ops/best-practices/security/) — path normalization, a process that bypasses its sidecar, and `NetworkPolicy` as defence in depth. [Health checking of Istio services](https://istio.io/latest/docs/ops/configuration/mesh/app-health-check/) — probe rewriting.
- [Istio: Ambient mode overview](https://istio.io/latest/docs/ambient/overview/) — ztunnel and waypoint proxies. [Ambient and Kubernetes NetworkPolicy](https://istio.io/latest/docs/ambient/usage/networkpolicy/) — port 15008. [Ambient platform prerequisites](https://istio.io/latest/docs/ambient/install/platform-prerequisites/) — kubelet probes on Cilium. [Istio CNI node agent](https://istio.io/latest/docs/setup/additional-setup/cni/) — required in ambient mode. [Sidecar injection problems](https://istio.io/latest/docs/ops/common-problems/injection/) — `failed calling webhook`. [Istio: Kubernetes Gateway API](https://istio.io/latest/docs/tasks/traffic-management/ingress/gateway-api/) — the generated Deployment and Service and the `minimal` profile. [Istio annotations source, release 1.32](https://github.com/istio/api/blob/release-1.32/annotation/annotations.yaml) — `networking.istio.io/service-type`, an alpha annotation. [istioctl describe](https://istio.io/latest/docs/ops/diagnostic-tools/istioctl-describe/). [Supported releases](https://istio.io/latest/docs/releases/supported-releases/) — Kubernetes and Gateway API versions for the snapshot. <!-- exam-version-literal: example 1.32 -->
- [Envoy Gateway: backend TLS](https://gateway.envoyproxy.io/docs/tasks/security/backend-tls/) — another implementation of `BackendTLSPolicy`.
- [`agnhost` netexec, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/master/test/images/agnhost/netexec/netexec.go) — the `/hostname`, `/echo`, `/header` and `/clientip` endpoints the lab's servers answer.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins.

## Next Module

[Module 3.2: Network Observability: Metrics, End-to-End Tracing & Traffic Auditing](/k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing/) turns to observability: the metrics, traces and flow logs that show what these policies do to real traffic.
