---
title: "Module 3.2: Network Observability: Metrics, End-to-End Tracing & Traffic Auditing"
slug: k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing
sidebar:
  order: 42
---
> **Complexity**: `[COMPLEX]` - Three kinds of evidence from one running cluster, and the judgement to know which one answers the question
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 75 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 3.1: Network Policies, Gateway TLS, Encryption & Pod AuthN/AuthZ](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/) for the policies this module audits, [PromQL Deep Dive](/k8s/pca/module-1.1-promql-deep-dive/) for `rate`, `sum by` and `histogram_quantile`, and [Istio Observability](/k8s/ica/module-1.4-istio-observability/) for sidecars and the `Telemetry` resource
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-20; if the exam moves to a newer minor before the lab does, the lab still runs 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Assess** network health with PromQL across DNS, flows, proxies and nodes, and **state** what each metric cannot tell you.
- **Diagnose** where a slow request spent its time: inside a service, between two proxies, or before the request left the caller.
- **Configure** tracing to Jaeger and structured access logs with Istio's `Telemetry` resource, and **repair** a trace that breaks in the middle.
- **Interpret** Envoy's response flags in the logs of both proxies on a path, and **locate** the hop that failed.
- **Audit** refused traffic: name the client, the layer and the reason from flow logs, access logs and DNS logs, and **test** a policy in audit mode before you enforce it.

---

## Why This Module Matters

Domain 5 of the CKNE curriculum, Observability, is 15% of the exam. Its three competencies are analyzing network health using metrics, troubleshooting end-to-end network performance with tracing, and auditing traffic with logs.

Each competency answers a different question. Metrics say **whether** something is wrong and how much of the traffic it touches. A trace says **where** one request spent its time. Logs say **who** was refused and **why**. People lose time when they ask one source the question that belongs to another.

Hypothetical scenario: checkout takes a second longer than yesterday. The dashboard shows that every service in the chain is slow, so three teams start to profile their code. Nobody's code has changed. One service has a dead DNS server first in its resolver list and waits a second for it before every call. The dashboard was right that the whole chain was slow. It was asked for a place, and it could only give an amount.

---

## Exam Knowledge and Lab Scaffolding

The lab installs its own monitoring, because a kind cluster has none. On the exam you should expect to use what is there. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| One Prometheus with a short scrape configuration, node exporter, one Jaeger with storage in memory | Lab scaffolding, small enough for a laptop | Whatever the task's cluster runs. Find it with `kubectl get svc -A` |
| The `obslab` helpers | Wrappers that pin this run's kubeconfig, call an API through the API server, or repeat a question until it has an answer | `kubectl port-forward` and a browser or `curl`; the `hubble` CLI; plain `kubectl logs` |
| `kubectl get --raw .../services/<name>:<port>/proxy/...` | A way to query a Service without a port-forward | Works there too, if your user may use the `services/proxy` subresource |
| PromQL, the span kinds, W3C `traceparent` | Portable knowledge | The same |
| Hubble metrics and flows, Istio's `Telemetry`, Envoy's response flags | One implementation of each competency. The Linux Foundation lists Hubble, Prometheus, Jaeger, Istio and Envoy among its example tools | Know what each one shows, and where its documentation is |

`docs.cilium.io` and `istio.io/latest/docs` are on the CKNE's allowed list. They hold the list of Hubble metrics, the policy audit guide, the default access log format and the tracing tasks. The sites of Prometheus, Jaeger and Envoy are not on the list, unless a task's Quick Reference box links to them. Istio's page [Traffic Management Problems](https://istio.io/latest/docs/ops/common-problems/network-issues/) explains three of Envoy's response flags (`NR`, `UO` and `UF`). Learn the others that this module's lab produces: `UH`, `UT`, `DC`, `DI` and `URX`.

---

## Three Questions, Three Kinds of Evidence

Follow one request through a small shop, and mark the places where something writes evidence:

```text
  client --> gateway --> [proxy] web --> [proxy] orders --> [proxy] payments
                |           |               |                  |
                +-----------+------+--------+------------------+
                                   |
      every proxy:  a metric sample, a span, an access log line

  node 1 ======================== network ======================== node 2
     |                                                               |
  every node:  flow events (forwarded, dropped), kernel counters

  CoreDNS:  query and response counters, an optional query log
```

Three things follow from the picture:

- **A proxy sees requests. The node sees packets.** A dropped packet never becomes a request, so the called proxy knows nothing about it. A request refused with 403 travelled in packets that were all delivered, so the node reports success.
- **Every hop between two sidecars is measured twice**, once by the calling proxy and once by the called proxy. When the two disagree, the difference happened between them.
- **DNS happens beside the path.** The application resolves a name before its request reaches any proxy. No proxy measures that wait.

| | Metrics | Traces | Logs |
|---|---|---|---|
| Unit | A number per time series | One request, several timed spans | One event |
| Best question | Is it wrong now? Since when? How much? | Where did this request wait? | Who, what, and with which verdict? |
| Cannot answer | Which client or request, unless a label says so | How many requests are affected | How the rate compares with yesterday, without counting |
| Gets expensive with | The number of label combinations | The share of requests you sample | The number of events, and what they reveal |

So a diagnosis usually moves in one direction: a **metric** narrows the time and the service, a **log** line of that service gives one bad request and its trace ID, the **trace** gives the place, and a **flow** or a DNS log gives the reason if the place is the network. You do this four times in the lab.

---

## Is the Network Healthy? Metrics

[Prometheus](/platform/toolkits/observability-intelligence/observability/module-1.1-prometheus/) and [PromQL Deep Dive](/k8s/pca/module-1.1-promql-deep-dive/) teach the tool and the language. This section adds the network's own metrics, by layer, and what to doubt in each.

### Ask layer by layer

| Layer | Ask | Metric | It cannot tell you |
|---|---|---|---|
| Targets | Do I have data at all? | `up` | Whether the data is right |
| DNS | What share of answers are errors, and how slow are answers? | `coredns_dns_responses_total` by `rcode`, `coredns_dns_request_duration_seconds` | Which client asked |
| Flows | How much is dropped, and for what reason? | `hubble_drop_total` by `reason`, `hubble_flows_processed_total` by `verdict` | Which rule would have allowed it |
| Requests | Rate, errors and duration for each service | `istio_requests_total`, `istio_request_duration_milliseconds` | Anything outside the mesh |
| Node | Is the kernel running out of something? | `node_nf_conntrack_entries` against `node_nf_conntrack_entries_limit`, `node_netstat_Tcp_RetransSegs`, `node_network_receive_drop_total` | Which Pod is responsible |

Ask the first row first. A panel that shows no errors and a panel that has no data look the same.

These queries cover the table. Each one is a rate or a ratio, because a counter's absolute value only says how long the process has been running:

```text
# Share of DNS answers that say "no such name"
sum(rate(coredns_dns_responses_total{rcode="NXDOMAIN"}[5m]))
  / sum(rate(coredns_dns_responses_total[5m]))

# Drops per second, by reason and by the app that sent the packets
sum by (reason, source_app) (rate(hubble_drop_total[5m]))

# Share of requests that failed, per called service, as the callers saw it
sum by (destination_service_name) (rate(istio_requests_total{reporter="source", response_code=~"5.."}[5m]))
  / sum by (destination_service_name) (rate(istio_requests_total{reporter="source"}[5m]))

# How full the connection tracking table is, per node
node_nf_conntrack_entries / node_nf_conntrack_entries_limit
```

### What to doubt

**A healthy cluster has many NXDOMAIN answers.** A Pod's resolver has a search list, and with the usual `ndots:5` it tries the list first for any name with fewer than five dots. Even the full name `payments.shop.svc.cluster.local` has only four. So the resolver asks for `payments.shop.svc.cluster.local.shop.svc.cluster.local` and other combinations before the name itself, and every one of these tries is an NXDOMAIN. In the lab, about 80% of all DNS answers are NXDOMAIN while the shop works perfectly. The share alone proves nothing. Look for a change over time, or for a client that never gets a good answer. [DNS Deep Dive](/platform/toolkits/infrastructure-networking/networking/module-5.3-dns-deep-dive/) explains the search list.

**A Hubble metric has only the labels you configured.** Without context options, `hubble_drop_total` has a `reason` and a `protocol`, and no source or destination. You add them for each metric, for example with `labelsContext=source_namespace,source_app`. Every added label multiplies the number of series. Prefer the namespace, the workload or the app to the Pod name, and never use an address on a cluster that talks to the internet.

**DNS metrics from Hubble need a policy.** Cilium sees DNS names only in traffic that passes its DNS proxy, and it sends traffic there only for Pods that a policy with `rules.dns` selects. An empty `hubble_dns_queries_total` can mean that no such policy exists.

**Drops need a reason before they need a fix.** A policy that refuses a forbidden client does its job, and it raises `hubble_drop_total`. Other reasons are background noise: in the lab, nearly every Pod has drops with the reason `UNSUPPORTED_L3_PROTOCOL`. They are IPv6 discovery messages in a cluster without IPv6, and no application is harmed. Look at the reason first, then at the pair of source and destination, and only then decide whether the drop is a fault.

**Node counters describe the node's network namespace.** Each Pod has its own network namespace, and the kernel keeps the files under `/proc/net` for each namespace separately. An exporter in the host network reads the node's own counters. A Pod's TCP retransmissions do not appear in `node_netstat_Tcp_RetransSegs`.

**The connection tracking table matters where the kernel's connection tracking is used**, for example under kube-proxy. When it is full, new connections fail while old ones go on, and the application sees random timeouts. On a cluster where Cilium replaces kube-proxy, watch Cilium's own tables as well: `cilium_bpf_map_pressure` gives the fill ratio of its BPF maps, and a value of 1 means full.

### Two reporters, one hop

Istio's request metrics carry the label `reporter`. It is `source` when the calling proxy counted the request and `destination` when the called proxy did. If you leave the label out of a `sum`, you count every request between two sidecars twice. For errors, ask the source: a request that never reached the called Pod was counted by its caller only, so `reporter="destination"` shows no errors for a service that nobody can reach. For latency, keep both, and you get a measuring instrument:

```text
histogram_quantile(0.95, sum by (le, destination_workload, reporter) (
  rate(istio_request_duration_milliseconds_bucket[5m])))
```

Suppose `web` calls `orders`, and `orders` calls `payments`. All requests to the shop take a second longer than they should. Three causes give three patterns:

| p95 for calls to | A: `payments` works slowly | B: delay between the two proxies | C: `orders` waits before it calls |
|---|---|---|---|
| `payments`, reported by `destination` | **slow** | fast | fast |
| `payments`, reported by `source` | **slow** | **slow** | fast |
| `orders`, reported by `destination` | **slow** | **slow** | **slow** |

**Stop and think:** a dashboard shows only the rows with `reporter="destination"`. In case B, which team would it blame? Decide before you open the answer.

<details>
<summary>Check your answer</summary>

The team that owns `orders`. The dashboard shows a slow `orders` and a fast `payments`, exactly as in case C. That team would search its code for a delay that is on the network. The row that tells the two cases apart, `payments` reported by `source`, is the one that the dashboard leaves out.

</details>

Two limits belong to this method. The numbers from `histogram_quantile` are estimates: Prometheus interpolates inside a bucket, and the buckets are wide at the slow end. In the lab, a constant delay of 900 ms reads as 975. And the pattern describes all requests of the last minutes together. It does not say that any single request went this way. For that you need a trace.

---

## Where Did the Time Go? Traces

[Distributed Tracing](/platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) explains spans, storage and sampling. In a mesh, the proxies write the spans, so you get a trace without changing how the services measure themselves. You do have to change one other thing, and most broken traces come from forgetting it.

### What the proxies record

Each sidecar writes one span for a request that comes in and one for a request that goes out. The attribute `span.kind` tells them apart: `server` for the called side, `client` for the calling side. A gateway writes one of each for every request. One call from `orders` to `payments` therefore gives two spans, one inside the other:

```text
  orders    |===================== server ====================|
  orders      (1) |=============== client ==============| (5)
  payments          (2) |======= server (3) ======| (4)
```

Read the gaps, not only the bars:

- **(1) and (5)** belong to `orders`: its own work, and everything it does without a proxy. DNS lookups are here, and so are waiting for a free connection in the application's own pool, and calls to anything outside the mesh that no proxy handles.
- **(2) and (4)** lie between the proxies: the network, the TLS handshake, a queue in either proxy, retries, and a delay that somebody injected.
- **(3)** belongs to `payments`: its own work, because it calls nothing else.

The three cases from the table above look like this in one trace:

```text
  A  orders   |server ====================================|
     orders    |client ==================================|
     payments   |server ================================|    <- even the innermost bar is long

  B  orders   |server ====================================|
     orders    |client ==================================|
     payments                                    |server|    <- the gap is inside the client bar

  C  orders   |server ====================================|
     orders                                     |client  |   <- the gap is before the client bar
     payments                                    |server|
```

A gap has no name and no owner, because nobody wrote a span for it. That is the most useful thing to know about traces: **a trace shows where the time went only as far as something measured it.** The gap in C tells you to look at what `orders` does before it calls. It does not say "DNS". A flow log does.

### One trace needs the application's help

A proxy cannot know which incoming request caused which outgoing one. The application has to carry the context from one to the other. With an OpenTelemetry backend, Istio expects the W3C headers `traceparent` and `tracestate`. [Distributed Tracing](/platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) takes `traceparent` apart field by field.

So every service copies `traceparent`, `tracestate` and Envoy's `x-request-id` from the request it received to each request it sends because of it. An OpenTelemetry library does the first two for you. Setups with a Zipkin backend use the B3 headers (`x-b3-traceid` and its relatives) instead. Forward the set that your backend's configuration names, or both during a migration.

If a service drops the headers, nothing fails. The next proxy finds no context and starts a new trace. You see one trace that ends at that service, and a second one that starts right behind it and has no caller. **The last service in the first trace is the one that lost the headers.** More sampling does not help.

### Configure it

Istio needs two objects. The mesh configuration defines a named provider, and a `Telemetry` resource uses it. This is the configuration in the lab:

```yaml
# mesh configuration (an istioctl or Helm value)
meshConfig:
  enableTracing: true
  extensionProviders:
  - name: jaeger
    opentelemetry:                       # Jaeger accepts the OpenTelemetry protocol
      service: jaeger.monitoring.svc.cluster.local
      port: 4317
---
apiVersion: telemetry.istio.io/v1
kind: Telemetry
metadata:
  name: mesh-default
  namespace: istio-system                # the root namespace: applies to the whole mesh
spec:
  tracing:
  - providers: [{name: jaeger}]
    randomSamplingPercentage: 100        # always set it yourself, see below
```

[Istio Observability](/k8s/ica/module-1.4-istio-observability/) covers the scopes of `Telemetry` and which one wins. Three points matter when no trace appears:

1. **Sampling.** Istio's tracing task names a default of 1%, and the `Telemetry` reference names 0% for the same field. Either way, ten test requests will usually give you nothing, so set the value yourself. Raise it for one namespace or workload while you investigate, and lower it afterwards.
2. **The first proxy decides.** The percentage applies only to requests that arrive without a decision. If the caller already sent a `traceparent`, Istio respects its flag.
3. **The provider's name and address.** A `Telemetry` that names a provider the mesh configuration does not define sends nothing. Neither does one that points to a port where Jaeger does not listen: 4317 is the OpenTelemetry protocol over gRPC, 4318 the same over HTTP, 9411 Zipkin's.

### What a trace does not show

- **It is one request.** Before you wake a team, check with the metrics that the pattern is common.
- **Offsets compare clocks.** Start times come from different nodes. If their clocks differ by 20 ms, a gap of 10 ms means nothing, and a span can seem to start before its caller. Durations are safe, because one clock measured both ends. In the lab, both nodes share your machine's clock.
- **Packets have no spans.** A lost packet that TCP sent again is only a longer bar. Loss, wrong MTU and dropped packets need [packet tools](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) or a flow log.

---

## Who Was Blocked, and Why? Logs

"Audit" has two meanings in Kubernetes. The API server's audit log records who changed or read which **object**. It says nothing about traffic between Pods. This competency is about traffic, and there are four logs to read. Each one belongs to the layer that made a decision:

| Log | Written by | It names the client by | It names the reason by |
|---|---|---|---|
| Flow log | The network plugin (here Cilium, read with Hubble) | Pod, labels, address | Verdict and drop reason |
| Access log | The proxy at the gateway or beside the Pod | Address; workload identity if mTLS is used | Response code, flags and details |
| DNS query log | CoreDNS | Address only | Response code of the answer |
| Netfilter log | The node's kernel | Address only | The prefix that you wrote into the rule |

### Flow logs

The [Hubble lesson](/platform/toolkits/observability-intelligence/observability/module-1.7-hubble/) teaches the CLI. For an audit, four things matter.

**Ask for policy verdicts, not only for drops.** `--verdict DROPPED` shows every dropped packet, whatever the cause. `--type policy-verdict` shows what the policy engine decided about new connections, allowed ones included. In its output, `policy-verdict:none` with `DENIED` means that some policy selects the Pod and none of its rules matched. That is the default deny at work, and there is no rule to blame: the answer to "which policy blocked it?" is "all of them, by not allowing it". An explicit deny rule looks different, and Hubble can name it.

**Ask Relay, not one node.** Each agent sees only its own node. Hubble Relay asks all of them. If you run the CLI inside one agent without `--server`, you see half of a two-node cluster, and silence there proves nothing.

**The buffer forgets.** Each node keeps a fixed number of recent flows in memory, 4095 by default. On a busy node that is minutes or less. A flow that is not in the buffer may have happened. For an audit you need the **exporter**, which writes flows to a file on the node, filtered to what you must keep. A log collector takes it from there. Loki's place in that chain is in [its own lesson](/platform/toolkits/observability-intelligence/observability/module-1.4-loki/).

**Audit mode asks "what would happen?".** With policy audit mode on, Cilium enforces no network policy. It lets a connection pass that layer 3 or 4 rules would refuse, and records it with the verdict `AUDITED`. That gives you the list of clients that a new policy would block, before it blocks them. Change the old policy or remove it in the same step. Policies add up, so a strict policy next to an open one refuses nobody, and audits nobody. Switch it on for a single endpoint, for a limited time: while it is on, the Pod is open. The setting for one endpoint is lost when its agent restarts.

### Access logs

Envoy writes one line for each request when it is finished. Istio's `Telemetry` resource turns it on, and a provider sets the format. The lab uses JSON and adds two fields that the default format does not have, the trace ID and the caller's certificate identity:

```yaml
meshConfig:
  extensionProviders:
  - name: json-log
    envoyFileAccessLog:
      path: /dev/stdout
      logFormat:
        labels:
          code: "%RESPONSE_CODE%"
          flags: "%RESPONSE_FLAGS%"
          details: "%RESPONSE_CODE_DETAILS%"
          ms: "%DURATION%"                                      # whole request, at this proxy
          upstream_ms: "%RESP(X-ENVOY-UPSTREAM-SERVICE-TIME)%"  # the part spent waiting for the upstream
          upstream: "%UPSTREAM_CLUSTER_RAW%"
          peer: "%DOWNSTREAM_PEER_URI_SAN%"
          trace_id: "%TRACE_ID%"
```

The two times are a small trace of their own. If `ms` is much larger than `upstream_ms`, the request waited inside this proxy, or the answer took long to send, for example because it was large or the client was slow.

A `503` in this log can mean many things. The **response flags** say what the proxy knows about it:

| Flag | Envoy's meaning | Typical cause in a cluster | In the lab |
|---|---|---|---|
| `-` | Nothing special happened at this proxy | The answer came from further on, or a filter such as authorization gave it; read `details` | yes |
| `NR` | No route matched, `404` | Wrong host name, no `HTTPRoute` for it, wrong path | yes |
| `UH` | No healthy upstream host, `503` | A Service without ready endpoints | yes |
| `UF` | The connection to the upstream failed, `503` | A policy that drops packets, a wrong port, a TLS mismatch | yes |
| `UT` | The upstream did not answer in time, `504` | A route timeout shorter than the service's work | yes |
| `DC` | The downstream side closed the connection | The caller gave up first | yes |
| `DI` | A delay was injected | Somebody's fault injection test | yes |
| `UO` | Overflow, `503` | A circuit breaker in a `DestinationRule`: too many connections or pending requests | no |
| `URX` | The retry limit was reached | Every try failed; it stands next to the flag of the tries, as in `URX,UF` | yes |
| `RL` | Rate limited at this proxy, `429` | A local rate limit | no |

*The rows marked "no" are from Envoy's reference and were not produced in the lab.*

**Read the same request at two proxies.** The flag belongs to the proxy that wrote the line. If a route timeout ends a request at the gateway, the gateway logs `UT`: my upstream was too slow. The sidecar of the called service logs `DC` for the same request: my caller left. Both are right, and only one of them names the setting that ended the request. Match the two lines by their trace ID.

**A refusal by a policy has no flag.** When an `AuthorizationPolicy` refuses a request, Envoy itself answers with 403. The flag is `-`, and the reason is in `details`, for example `rbac_access_denied_matched_policy[none]`: no ALLOW rule matched. Look in the log of the **called** Pod's proxy, because that one decides. With mTLS, its `peer` field names the caller's ServiceAccount, which is a better witness than an address.

### The other two logs

CoreDNS logs queries if its Corefile contains the `log` plugin. For a hunt, limit it to the class you need, because a line for each query of a busy cluster costs performance:

```text
.:53 {
    errors
    log . {
        class denial      # NXDOMAIN, and names without a record of the asked type
    }
    ...
```

The line has the client's address, the name and the response code. Match the address to a Pod soon, before the Pod is gone. [Module 1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) covers editing the Corefile safely. CoreDNS's metrics tell you how many answers failed; this log tells you who asked.

*The lab does not run the rules in this paragraph.* On a node without a flow log, netfilter can write one. The rule goes directly before the rule that drops, and it needs a limit, or an attacker fills your disk:

```bash
# iptables: LOG does not end the evaluation, the next rule still decides
iptables -A FORWARD -d 10.244.1.0/24 -p tcp --dport 8080 -m limit --limit 5/minute -j LOG --log-prefix "ledger-drop: "
iptables -A FORWARD -d 10.244.1.0/24 -p tcp --dport 8080 -j DROP

# nftables: the same two steps. A rule with a limit no longer matches above the limit, so do not add the drop to it
nft add rule inet filter forward ip daddr 10.244.1.0/24 tcp dport 8080 limit rate 5/minute log prefix \"ledger-drop: \"
nft add rule inet filter forward ip daddr 10.244.1.0/24 tcp dport 8080 drop
```

The lines appear in the kernel log (`dmesg`, `journalctl -k`). Two warnings: these rules see only traffic that passes the kernel's netfilter hooks, and Cilium's eBPF host routing bypasses them. And kube-proxy and the network plugin rewrite their own chains, so put a temporary rule in a chain of your own and remove it afterwards.

---

## Choosing the Next Question

```mermaid
flowchart TD
    S[Complaint] --> U{up == 1 for the<br/>targets I need?}
    U -- no --> F[Repair the scrape first]
    U -- yes --> K{What kind of<br/>complaint?}
    K -- slow --> R[p95 by workload and reporter]
    R --> T[One slow log line, its trace ID, the trace]
    T --> G{Where is the time?}
    G -- innermost server span --> A1[That service]
    G -- client starts long before server --> A2[Between the proxies:<br/>access log flags, flows]
    G -- gap before the client span --> A3[The caller, often DNS:<br/>flows to port 53]
    K -- errors --> L[Access log: code, flags, details<br/>at both proxies]
    L -- UF --> H
    L -- "403, details rbac..." --> P[AuthorizationPolicy of the called Pod]
    K -- timeouts, no log line --> H[Flow log: verdict and reason]
    K -- name errors --> D[DNS rcode metrics, then the query log]
```

The table shows the trap in each signal:

| You see | It is tempting to conclude | Check first |
|---|---|---|
| No drops in Hubble | No policy blocks it | Did you ask Relay? Is the flow still in the buffer? Was it refused at layer 7 instead? |
| `403`, and all flows `FORWARDED` | Hubble is broken | Nothing is. The packets arrived, and a proxy refused the request |
| `503` in the caller's log, no line at the called Pod | The called Pod is down | Its proxy never saw the request: look at `UF`, then at flows |
| The called service is fast | The network is fine | Compare `reporter="source"` for the same call |
| No trace for a request | Tracing is broken | Sampling, then the provider, then lost headers |

### Patterns that hold up

- **Put the trace ID into the access log.** It is one field, and it joins all three signals. Without it you search Jaeger by time and hope.
- **Alert on symptoms, keep causes for the diagnosis.** Error share and latency at the gateway deserve an alert. A drop counter seldom does, because a working policy raises it.
- **Audit, then enforce.** Run a new policy in audit mode for as long as the traffic's cycle lasts. A monthly job does not show up in an hour.
- **Decide what the log may contain.** Paths, query strings and names are data about people. Hubble does not redact HTTP details by default, and Envoy writes the path as it came. Restrict who can read these logs, and set how long they are kept.

### Patterns that fail

- **A label for everything.** Pod names, addresses and full DNS queries as metric labels make a new series for each value. The lab uses the DNS query as a label, because it has a handful of names. A cluster that resolves names on the internet cannot afford that.
- **100% sampling as the permanent setting.** It is right for a lab and for an hour of investigation. Afterwards, the store and the proxies pay for spans nobody reads.
- **Logging every successful request in every sidecar.** Keep errors and refusals everywhere, and full logs at the gateway. `Telemetry` accepts a filter such as `response.code >= 400`.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-22. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Kubernetes, kind | 1.37.0 node image, kind 0.33.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Cilium with Hubble Relay | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | Istio | 1.32.2, sidecar mode, `minimal` profile <!-- exam-version-literal: example 1.32 --> | Its support table lists Kubernetes 1.33 to 1.37 for the 1.32 release. <!-- exam-version-literal: example 1.33 1.37 1.32 --> |
> | Gateway API CRDs | 1.7.1, standard channel | |
> | Prometheus | 3.17.0 | |
> | node exporter | 1.13.1 | The lab enables only the `conntrack`, `netstat` and `netdev` collectors. |
> | Jaeger | 2.23.0, one container, storage in memory | Traces are lost when the Pod restarts. The lab reads Jaeger's internal JSON API, which its documentation calls subject to change. |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or a later 3.x release; Helm 4 is untested here. |
> | Lab images | `python` 3.14.9-slim, `agnhost` 2.68.0, `netshoot` v0.17 | Illustrative tooling, pinned by digest. |
>
> Metric names, flags and output formats on this page are those of the versions above. Other network plugins and proxies measure the same layers under other names.

---

## Did You Know?

- **The client can choose your sampling.** `traceparent` ends with a flag that says whether the caller recorded the trace. Istio's percentage applies only when no decision has arrived yet. A caller that sends the flag `01` with every request gets every request traced.
- **A quantile cannot be averaged.** The p95 of two services is not the mean of their p95 values, and neither is the p95 of one service on two nodes. Sum the histogram's buckets first and compute the quantile last.
- **Audit mode has a blind spot.** Cilium's guide says that policy audit mode supports policies at layers 3 and 4. A rule for an HTTP path has to be tested in another way.
- **Hubble can hide what it logs.** Cilium has settings that redact URL queries, user information and headers in layer 7 flows. They are off by default.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Reading an empty panel as "no errors" | Zero and missing data look alike | Check `up` for the job, and that the metric exists at all |
| Summing `istio_requests_total` without `reporter` | The label looks like a detail | Choose one reporter, or keep both and compare them |
| Alerting on any NXDOMAIN | The word sounds like a fault | Alert on a change of the share; look for the client in the query log |
| Blaming the service with the longest bar in a trace | The outermost bar is always the longest | Find the innermost bar that is long, or the gap |
| Raising the sampling rate to repair a broken trace | Missing spans look like missing samples | Find the last service in the trace and forward `traceparent` there |
| Running `hubble observe` in one agent and finding nothing | The command works, so its answer looks complete | Connect to Relay, or run it on the node of the Pod |
| Looking for the refusal in the caller's application log | That is where the error was reported | A 403 is explained at the called Pod's proxy, a timeout in the flow log |
| Leaving audit mode on | Everything works while it is on | Treat it as an open door: set an end time, and check the endpoint afterwards |
| Using the API server's audit log to find blocked traffic | The word "audit" | It records API requests; use flow logs and access logs |

---

## Quiz

<details>
<summary>1. A dashboard shows p95 latency per service with <code>reporter="destination"</code>. <code>checkout</code> went from 40 ms to 1.1 s. <code>stock</code>, the only service that <code>checkout</code> calls, stayed at 15 ms. The <code>checkout</code> team says that its code did not change. Which one query separates the two remaining explanations, and what does each result mean?</summary>

Ask for the latency of calls to `stock` with `reporter="source"`. That is the same call, measured by the proxy beside `checkout`. If it is about 1.1 s, the time is lost between the two proxies: on the network, in a retry, or in an injected delay. If it is about 15 ms, the call itself is fast from the moment the proxy sees it, so `checkout` spends the time before or after the call. That includes its own code, but also a DNS lookup or a wait for a free connection, which no proxy measures. "Our code did not change" fits both results, so do not use it to decide.

</details>

<details>
<summary>2. In a trace, the <code>server</code> span of <code>orders</code> lasts 2010 ms. Its only child, the <code>client</code> span towards <code>payments</code>, starts at +2003 ms and lasts 6 ms. A colleague concludes that DNS is broken. What does the trace prove, what does it not prove, and what do you check next?</summary>

It proves that the time passed inside `orders` before its proxy saw an outgoing request, and that `payments` and the path to it are not the cause. It does not prove why. The gap has no span, so the application's own work, a lock, a connection pool and a DNS lookup all look the same. Two seconds before the first call do fit resolver timeouts, so DNS is a good first guess. Test it: look at the flows from the `orders` Pod to port 53. Queries to one address without an answer, followed by a query to another address, confirm the guess and name the bad server. If the lookups are fast, the application's own profile is next.

</details>

<details>
<summary>3. A trace of a five-service chain always ends at the third service. The fourth and the fifth appear in Jaeger too, but in traces of their own. Somebody proposes to raise <code>randomSamplingPercentage</code> from 10 to 100. Will that help, and what will?</summary>

No. The spans of the fourth and fifth service exist, so they were sampled. They are in other traces because the context was lost. The proxy beside the third service saw an outgoing request without `traceparent` and started a new trace. The repair is in the third service: it must copy `traceparent`, `tracestate` and `x-request-id` from the request it received to the request it sends, or use an OpenTelemetry library that does so. More sampling would only give you more traces that are cut at the same place.

</details>

<details>
<summary>4. Users get <code>504</code> from a gateway. Its access log shows the flag <code>UT</code>. In the log of the called service's sidecar, the same trace ID has the flag <code>DC</code> and a duration of 2000 ms. The service's team points to <code>DC</code> and says that clients are hanging up. Are they right, and which setting do you look at?</summary>

They describe what their proxy saw, but the "client" that hung up is your own gateway. `UT` at the gateway means that its upstream did not answer within the timeout, here 2 seconds. The gateway then closed the request towards the service, and the service's proxy recorded that as `DC`. So the setting that ended the request is the route timeout, in the `HTTPRoute` or in a `VirtualService`. Whether to change it is another question. First find out with a trace why the service needs more than 2 seconds.

</details>

<details>
<summary>5. The Pod <code>report</code> cannot call <code>ledger</code>. Its log says <code>403</code>. You run <code>hubble observe --verdict DROPPED --to-pod finance/ledger</code> against Relay and see nothing. In the same minute, <code>hubble observe</code> without the verdict shows <code>FORWARDED</code> flows from <code>report</code> to <code>ledger</code>. Is Hubble missing the event? Who refused the request, and where is the proof?</summary>

Hubble is right. A 403 is an HTTP answer, so the packets must have travelled in both directions, and no network policy of layers 3 or 4 stopped them. Something that reads HTTP refused the request. It was not one of Cilium's HTTP rules, because Hubble gives such a request the verdict `DROPPED`, and you found none. That leaves Istio's authorization or the application. In a mesh, look at the access log of the proxy beside `ledger`. A line with `403` and `details` like `rbac_access_denied_matched_policy[none]` proves that no ALLOW rule of an `AuthorizationPolicy` matched, and the peer identity in the line shows which ServiceAccount asked. If that line says `via_upstream`, the application itself answered 403.

</details>

<details>
<summary>6. An auditor asks: "Which clients were refused by the policy on the <code>ledger</code> Pod last Tuesday?" The cluster runs Hubble with its default settings and Prometheus with 30 days of retention. What can you answer today, and what must change so that you can answer next time?</summary>

You can say how many drops there were, when, and with which reason, if `hubble_drop_total` was collected. If the metric was configured with source labels, you can name the apps. You cannot list the single connections. Hubble keeps recent flows in a ring buffer in memory, and last Tuesday's are gone. For the next time, enable the exporter with a filter for the verdicts that matter, so that each refused flow is written to a file, and let a log collector store it with a retention that fits the audit. Decide at the same time who may read it, because the records describe who talks to whom.

</details>

<details>
<summary>7. You want to replace a wide-open policy on a payment API with a strict one. A colleague suggests applying it on Friday evening and watching for complaints. Another suggests audit mode for the whole cluster until Monday. Plan something better than both.</summary>

Applying it blind finds the missing clients by breaking them. Audit mode for the whole cluster stops the enforcement of every network policy for a weekend, for the sake of one Pod. Enable audit mode only for the API's own endpoints. Then apply the strict policy **and remove the wide-open one**: policies add up, so with the old one still there, every connection would be allowed and nothing would be audited. Collect the flows with the verdict `AUDITED` through Relay or the exporter. Each distinct source is a decision: a client that the policy forgot, or one that should lose access. Run it for as long as the slowest regular client needs, for example over the month's end. Remember that an agent restart resets the setting for an endpoint, in the safe direction for security and the unsafe one for your clients. Then switch audit mode off, and check that a forbidden client really gets nothing.

</details>

<details>
<summary>8. <code>hubble_drop_total</code> jumps from almost zero to 40 per second. Nobody complains. Before you page anyone, which three facts do you need, and which result would let you close the case?</summary>

The reason, the pair of source and destination, and what changed at that time. A reason of `POLICY_DENIED` with a source that has no business at that destination means that a policy works: perhaps a new scanner, or a client that was removed from an allow list on purpose. You can close the case with a note, or ask the owner of the source to stop. Another reason, such as a full table or an invalid packet, points to a fault in the data path even without complaints. And a policy reason with a source that is supposed to have access is a broken client that nobody has noticed yet. Forty drops a second can be one client that retries, so count sources and not packets.

</details>

---

## Hands-On Exercise

One disposable two-node kind cluster gets a network plugin, a mesh and monitoring. Then you run two small systems on it. The **shop** is a chain of three services behind a gateway, `web`, `orders` and `payments`, inside the mesh. The **ledger** is a server with three callers outside the mesh. One caller works, one uses a wrong name, and one is blocked. You find out which is which from evidence alone. In the shop you create three different delays that look the same from outside, and tell them apart.

The repository's lab harness runs every block of this exercise and checks the main results on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need an x86-64 Linux machine with Docker and a running daemon, kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or a later 3.x release, `curl`, `tar`, `sha256sum`, `jq`, and network access to the Helm repositories, the container registries and GitHub. The exercise has run only on Linux amd64 with Helm 3.22.1; Helm 4, arm64 and Docker Desktop are untested, and the block refuses Helm 4 and other platforms. Use one Bash session for the whole exercise. Give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the platform, the `kubectl` client or Helm is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. kind installs no network plugin (`disableDefaultCNI: true`) and keeps kube-proxy. The cluster's kubeconfig is written only into the run directory.

Eight helpers keep the later blocks short:

- `obslab`, `obslab_helm` and `obslab_istioctl` run `kubectl`, `helm` and `istioctl` with this run's kubeconfig and context.
- `obslab_wait` repeats a command until it succeeds or a time limit passes. Metrics are scraped every few seconds and logs are written with a delay, so the first try after a change often comes too early.
- `obslab_prom` sends one PromQL query and prints a line per series, `obslab_log` prints the matching access log entries of one proxy, and `obslab_hubble` runs the Hubble CLI against Relay.
- `obslab_answer` compares your answer to a question with a stored digest.

```bash
obslab() {
  command kubectl --kubeconfig "${OBSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$OBSLAB_DIR/cache" --context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_helm() {
  HELM_CACHE_HOME="${OBSLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$OBSLAB_DIR/helm/config" HELM_DATA_HOME="$OBSLAB_DIR/helm/data" \
    command helm --kubeconfig "$OBSLAB_DIR/kubeconfig" \
    --kube-context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_istioctl() {
  "${OBSLAB_DIR:?run the Setup block first}/files/istio-1.32.2/bin/istioctl" \
    --kubeconfig "$OBSLAB_DIR/kubeconfig" --context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_wait() {  # usage: obslab_wait <seconds> <command> [arguments]; repeats the command until it succeeds, then prints its output
  : "${OBSLAB_DIR:?run the Setup block first}"
  local deadline=$((SECONDS + $1)) out; shift
  until out=$("$@" 2>&1); do
    (( SECONDS < deadline )) || { echo "gave up waiting for: $*" >&2; printf '%s\n' "$out" >&2; return 1; }
    sleep 2
  done
  printf '%s\n' "$out"
}
obslab_prom() {  # usage: obslab_prom '<PromQL>'; prints one line per series (value, then labels), fails if there is none
  local query
  query=$(jq -rn --arg q "$1" '$q | @uri') &&
    obslab get --raw "/api/v1/namespaces/monitoring/services/prometheus:9090/proxy/api/v1/query?query=$query" |
    jq -er '.data.result | map(select(.value[1] != "NaN")) | if length == 0 then error("no data") else sort_by(.value[1] | tonumber) | reverse[] |
      "\(.value[1] | tonumber | . * 1000 | round / 1000)  \(.metric | del(.__name__) | to_entries | map("\(.key)=\(.value)") | join(" "))" end'
}
obslab_log() {  # usage: obslab_log <namespace> <proxy> '<jq condition>'; prints matching access log entries, newest last
  obslab -n "$1" logs -l "service.istio.io/canonical-name=$2" -c istio-proxy --tail=500 |
    jq -ceR "fromjson? | select(.trace_id?) | select($3)"
}
obslab_hubble() {  # the Hubble CLI of a Cilium agent, connected to Hubble Relay
  local relay
  relay=$(obslab -n kube-system get service hubble-relay -o jsonpath='{.spec.clusterIP}') &&
    obslab -n kube-system exec daemonset/cilium -c cilium-agent -- hubble "$@" --server "$relay:80"
}
obslab_answer() {  # usage: obslab_answer <question> <your answer>; compares digests, so reading this does not give an answer away
  local want
  case $1 in
    3a) want=4bb24efc9641 ;;
    3b) want=4b5af442229c ;;
    4) want=df384ae97c77 ;;
    5) want=fbb27fbdc4f4 ;;
    6a) want=1c168adb00d2 ;;
    6b) want=1017bb065e2e ;;
    7) want=4b5e57f6eb2f ;;
    8a) want=fbcebae39bd7 ;;
    8b) want=df4108febb1b ;;
    8c) want=ecdba0e2f661 ;;
    9) want=717ddddaed07 ;;
    11) want=4bb24efc9641 ;;
    *) echo "no question '$1'" >&2; return 1 ;;
  esac
  if [[ $(printf %s "${2:-}" | sha256sum | cut -c1-12) == "$want" ]]; then echo "question $1: correct"; else echo "question $1: not yet"; return 1; fi
}
obslab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
obslab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
obslab_missing=$(for obslab_tool in docker kind curl tar sha256sum jq; do command -v "$obslab_tool" >/dev/null || printf '%s ' "$obslab_tool"; done)
if [[ -n ${OBSLAB_CREATED:-} || -n ${OBSLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${OBSLAB_CLUSTER:-unknown}'. Follow the Cleanup block if OBSLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo "This lab downloads Linux x86-64 tools; $(uname -sm) is not supported." >&2; false
elif [[ -n $obslab_missing ]]; then
  echo "Missing tools: ${obslab_missing}- install them first." >&2; false
elif [[ -z $obslab_minor || $obslab_minor -lt 36 || $obslab_minor -gt 38 ]]; then
  echo "kubectl client minor '${obslab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $obslab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${obslab_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! OBSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $OBSLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset OBSLAB_DOCKER_ID; false
else
  OBSLAB_DIR=$(mktemp -d /tmp/ckne-obslab.XXXXXXXX) &&
    OBSLAB_CLUSTER=ckne-obslab-$(printf %s "${OBSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$OBSLAB_DOCKER_ID" > "$OBSLAB_DIR/docker-id" &&
    printf 'OBSLAB_DIR=%s\nOBSLAB_CLUSTER=%s\n%s\n' "$OBSLAB_DIR" "$OBSLAB_CLUSTER" 'OBSLAB_DOCKER_ID=$(<"$OBSLAB_DIR/docker-id")' &&
    mkdir "$OBSLAB_DIR/files" &&
    cat > "$OBSLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$OBSLAB_CLUSTER" --kubeconfig "$OBSLAB_DIR/kubeconfig" \
      --config "$OBSLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    OBSLAB_CREATED=true &&
    OBSLAB_CP=$OBSLAB_CLUSTER-control-plane && OBSLAB_WORKER=$OBSLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$OBSLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$OBSLAB_CP $OBSLAB_WORKER " ]] &&
    obslab version && echo "helm $obslab_helm_version" &&
    obslab get nodes
fi
```

Continue only when the block printed the `OBSLAB_DIR=...`, `OBSLAB_CLUSTER=...` and `OBSLAB_DOCKER_ID=...` lines, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it or a later line of the block fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$OBSLAB_DIR/files/kind.yaml"; rmdir "$OBSLAB_DIR/files"; kept_id=$(<"$OBSLAB_DIR/docker-id"); rm -f "$OBSLAB_DIR/docker-id" && rmdir "$OBSLAB_DIR" && unset OBSLAB_DIR OBSLAB_CLUSTER OBSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$OBSLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$OBSLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `OBSLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$OBSLAB_DIR/kubeconfig" "$OBSLAB_DIR/files/kind.yaml"; rmdir "$OBSLAB_DIR/files"; kept_id=$(<"$OBSLAB_DIR/docker-id"); rm -f "$OBSLAB_DIR/docker-id" && rmdir "$OBSLAB_DIR" && unset OBSLAB_DIR OBSLAB_CLUSTER OBSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$OBSLAB_DIR/docker-id"; false; }`.

The helpers never fall back to another cluster. A new terminal does not have them, so Bash prints `command not found`. When they exist but `OBSLAB_DIR` or `OBSLAB_CLUSTER` is unset, Bash names the missing variable, prints `run the Setup block first`, and does not run that command.

### How the Tasks Work

Tasks 1 and 2 build the systems, so they give you the commands. From Task 3 on, each task states a goal and leaves the work to you. Try it with the helpers and with the theory above. Open a hint if you are stuck, and the solution only after you have an answer. Where a task asks for a name, check yours with `obslab_answer <question> <answer>`. It says `correct` or `not yet`, and it does not give the answer away.

### Task 1: Install the Network and Its Instruments

**Goal:** a cluster in which all four sources of evidence exist: metrics, traces, access logs and flow logs.

Install Cilium with Hubble first. The values turn on Hubble Relay, which joins the flow buffers of all nodes, the three Hubble metrics this module needs with labels for namespace and app, and an exporter that writes refused and audited flows to a file.

```bash
cat > "${OBSLAB_DIR:?run the Setup block first}/files/cilium.yaml" <<'EOF'
ipam: {mode: kubernetes}
operator: {replicas: 1}
prometheus: {enabled: true}
hubble:
  eventBufferCapacity: "16383"
  relay: {enabled: true}
  metrics:
    enabled:
    - dns:query;ignoreAAAA;labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - drop:labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - flow:labelsContext=source_namespace,source_app,destination_namespace,destination_app
  export:
    static:
      enabled: true
      allowList: ['{"verdict":["DROPPED","AUDIT"]}']
EOF
obslab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --values "$OBSLAB_DIR/files/cilium.yaml"
obslab -n kube-system rollout status daemonset/cilium --timeout=300s
obslab wait --for=condition=Ready node --all --timeout=300s
obslab -n kube-system rollout status deployment/hubble-relay --timeout=300s
obslab_hubble status
```

Expected results: `STATUS: deployed`, both nodes `condition met`, and a Relay that reports `Connected Nodes: 2/2`. If it says 1/2, you are about to audit half a cluster.

Next come Prometheus, node exporter and Jaeger. Read the scrape configuration before you apply it: five jobs, one for each kind of source in the picture above that keeps numbers.

```bash
obslab create namespace monitoring
obslab -n monitoring apply -f - <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: prometheus
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: obslab-prometheus
rules:
- {apiGroups: [""], resources: ["pods"], verbs: ["get", "list", "watch"]}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: obslab-prometheus
roleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: obslab-prometheus}
subjects:
- {kind: ServiceAccount, name: prometheus, namespace: monitoring}
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus
data:
  prometheus.yml: |
    global: {scrape_interval: 5s, scrape_timeout: 4s}
    scrape_configs:
    - job_name: hubble                      # flows, seen by the Cilium agent on each node
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: hubble-metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: cilium-agent                # the agent itself: BPF maps, drops
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_label_k8s_app, __meta_kubernetes_pod_container_port_name], regex: cilium;prometheus, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: coredns
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_label_k8s_app, __meta_kubernetes_pod_container_port_name], regex: kube-dns;metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_name], target_label: pod}
    - job_name: node                        # the node's own network stack
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [monitoring]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: node-metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: istio-proxies               # every sidecar and gateway
      metrics_path: /stats/prometheus
      kubernetes_sd_configs: [{role: pod}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: .*-envoy-prom, action: keep}
      - {source_labels: [__meta_kubernetes_pod_name], target_label: pod}
      metric_relabel_configs:
      - {source_labels: [__name__], regex: istio_.*, action: keep}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prometheus
spec:
  selector: {matchLabels: {app: prometheus}}
  template:
    metadata:
      labels: {app: prometheus}
    spec:
      serviceAccountName: prometheus
      containers:
      - name: prometheus
        image: prom/prometheus:v3.17.0@sha256:a6f2ddb4d32d78318cb4b13444db5bc15121785be19b74599ae1067a9a20761c
        args: ["--config.file=/etc/prometheus/prometheus.yml", "--storage.tsdb.path=/prometheus", "--storage.tsdb.retention.time=2h"]
        ports: [{name: http, containerPort: 9090}]
        readinessProbe: {httpGet: {path: /-/ready, port: http}}
        volumeMounts:
        - {name: config, mountPath: /etc/prometheus}
        - {name: data, mountPath: /prometheus}
      volumes:
      - {name: config, configMap: {name: prometheus}}
      - {name: data, emptyDir: {}}
---
apiVersion: v1
kind: Service
metadata:
  name: prometheus
spec:
  selector: {app: prometheus}
  ports: [{name: http, port: 9090}]
---
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-exporter
spec:
  selector: {matchLabels: {app: node-exporter}}
  template:
    metadata:
      labels: {app: node-exporter}
    spec:
      hostNetwork: true
      tolerations: [{operator: Exists}]
      containers:
      - name: node-exporter
        image: prom/node-exporter:v1.13.1@sha256:7296504d4ada44b7d7ab4431e27e9f9900d8488f8d55842f4b12ae2704e16dfe
        args: ["--collector.disable-defaults", "--collector.conntrack", "--collector.netstat", "--collector.netdev"]
        ports: [{name: node-metrics, containerPort: 9100}]
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: jaeger
spec:
  selector: {matchLabels: {app: jaeger}}
  template:
    metadata:
      labels: {app: jaeger}
    spec:
      containers:
      - name: jaeger
        image: jaegertracing/jaeger:2.23.0@sha256:3823829974ccfc2485d2e48b165579091f32295022ae80ca49704e2f4834116e
        ports: [{containerPort: 16686}, {containerPort: 4317}]
        readinessProbe: {tcpSocket: {port: 16686}}
---
apiVersion: v1
kind: Service
metadata:
  name: jaeger
spec:
  selector: {app: jaeger}
  ports:
  - {name: http-query, port: 16686}
  - {name: grpc-otlp, port: 4317}
EOF
obslab -n monitoring rollout status deployment/prometheus --timeout=300s
obslab -n monitoring rollout status daemonset/node-exporter --timeout=300s
obslab -n monitoring rollout status deployment/jaeger --timeout=300s
```

Expected results: all three rollouts finish. Prometheus finds its targets by the name of a container port, so it needs no change when Pods come and go.

Last, install the Gateway API and Istio. The mesh configuration defines two providers, `jaeger` for spans and `json-log` for access logs. They do nothing until the `Telemetry` resource at the end names them.

```bash
obslab_fetch() {  # usage: obslab_fetch <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${OBSLAB_DIR:?run the Setup block first}/files/$1" "$3" &&
    echo "$2  $OBSLAB_DIR/files/$1" | sha256sum -c -
}
obslab_fetch gateway-api.yaml cf9ea2a1d53aec68bacc6cc47985cdd8143b6fb217ef6e6944693555acb67f54 \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml &&
  obslab apply --server-side -f "$OBSLAB_DIR/files/gateway-api.yaml" >/dev/null &&
  obslab wait --for=condition=Established --timeout=60s crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io
cat > "${OBSLAB_DIR:?run the Setup block first}/files/istio.yaml" <<'EOF'
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  profile: minimal
  meshConfig:
    connectTimeout: 2s
    enableTracing: true
    defaultConfig:
      tracing: {}
    extensionProviders:
    - name: jaeger
      opentelemetry:
        service: jaeger.monitoring.svc.cluster.local
        port: 4317
    - name: json-log
      envoyFileAccessLog:
        path: /dev/stdout
        logFormat:
          labels:
            time: "%START_TIME%"
            method: "%REQ(:METHOD)%"
            host: "%REQ(:AUTHORITY)%"
            path: "%REQ(X-ENVOY-ORIGINAL-PATH?:PATH)%"
            code: "%RESPONSE_CODE%"
            flags: "%RESPONSE_FLAGS%"
            details: "%RESPONSE_CODE_DETAILS%"
            ms: "%DURATION%"
            upstream_ms: "%RESP(X-ENVOY-UPSTREAM-SERVICE-TIME)%"
            upstream: "%UPSTREAM_CLUSTER_RAW%"
            from: "%DOWNSTREAM_REMOTE_ADDRESS%"
            peer: "%DOWNSTREAM_PEER_URI_SAN%"
            trace_id: "%TRACE_ID%"
EOF
obslab_fetch istio.tar.gz a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11 \
  https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz &&
  tar -xzf "$OBSLAB_DIR/files/istio.tar.gz" -C "$OBSLAB_DIR/files" &&
  obslab_istioctl install -y -f "$OBSLAB_DIR/files/istio.yaml"
obslab apply -f - <<'EOF'
apiVersion: telemetry.istio.io/v1
kind: Telemetry
metadata:
  name: mesh-default
  namespace: istio-system
spec:
  tracing:
  - providers: [{name: jaeger}]
    randomSamplingPercentage: 100
  accessLogging:
  - providers: [{name: json-log}]
EOF
```

Expected results: `OK` for both downloads, `Installation complete` from `istioctl`, and `telemetry.telemetry.istio.io/mesh-default created`.

<details>
<summary>Hint: a rollout does not finish</summary>

Look at the Pods first: `obslab get pods -A`. `ImagePullBackOff` means that the machine cannot reach a registry, or that the registry limits you; wait and run the `rollout status` line again. `Pending` means that Docker has too little memory or CPU; `obslab -n <namespace> describe pod <name>` names the missing resource.

</details>

### Task 2: Run the Workloads and Prove That Each Signal Arrives

**Goal:** both systems run, and you have seen each signal once with traffic that you know exists.

All three shop services run the same small Python program. It works for a few milliseconds, calls the next service if it has one, and copies the trace headers. Environment variables change each of these. The program writes no spans and no metrics; everything you will see comes from the proxies. The helper `obslab_rollout` waits for a new Pod **and** for the end of the old one. A finished rollout does not promise the second part: for a moment, the old Pod can still answer, with its old behaviour.

```bash
obslab create namespace shop && obslab label namespace shop istio-injection=enabled
cat > "${OBSLAB_DIR:?run the Setup block first}/files/app.py" <<'EOF'
import os, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NAME = os.environ["NAME"]
NEXT = os.environ.get("NEXT")                      # the service to call, if any
WORK_MS = int(os.environ.get("WORK_MS", "5"))      # how long this service works
FORWARD = os.environ.get("FORWARD", "yes")         # copy the trace headers?

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        status, body = 200, NAME
        if self.path != "/healthz":
            time.sleep(WORK_MS / 1000)
            if NEXT:
                headers = {}
                if FORWARD == "yes":
                    for name in ("traceparent", "tracestate", "x-request-id"):
                        if self.headers[name]:
                            headers[name] = self.headers[name]
                try:
                    with urllib.request.urlopen(urllib.request.Request(NEXT, headers=headers), timeout=30) as answer:
                        body += " > " + answer.read().decode()
                except urllib.error.HTTPError as error:
                    status, body = error.code, f"{NAME}: next service answered {error.code}"
                except OSError as error:
                    status, body = 502, f"{NAME}: {error}"
        data = body.encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass

ThreadingHTTPServer(("", 8080), Handler).serve_forever()
EOF
obslab -n shop create configmap app --from-file=app.py="$OBSLAB_DIR/files/app.py"
obslab_service() {  # usage: obslab_service <name> <URL of the next service, or ''>; prints the manifests of one service
  cat <<EOF
apiVersion: v1
kind: ServiceAccount
metadata: {name: $1}
---
apiVersion: v1
kind: Service
metadata: {name: $1}
spec:
  selector: {app: $1}
  ports: [{name: http, port: 8080}]
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: $1}
spec:
  selector: {matchLabels: {app: $1}}
  template:
    metadata:
      labels: {app: $1}
    spec:
      serviceAccountName: $1
      terminationGracePeriodSeconds: 1
      containers:
      - name: app
        image: python:3.14.9-slim@sha256:35caba83af2fe6da9a5d922f9b0156f21d1246a48278c58a08bd253303ba42e8
        command: ["python", "/app/app.py"]
        env: [{name: NAME, value: "$1"}, {name: NEXT, value: "$2"}]
        readinessProbe: {httpGet: {path: /healthz, port: 8080}, periodSeconds: 2}
        volumeMounts: [{name: app, mountPath: /app}]
      volumes: [{name: app, configMap: {name: app}}]
---
EOF
}
{ obslab_service web http://orders.shop.svc.cluster.local:8080/
  obslab_service orders http://payments.shop.svc.cluster.local:8080/
  obslab_service payments ''; } | obslab -n shop apply -f -
obslab -n shop apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: shop
  annotations: {networking.istio.io/service-type: ClusterIP}
spec:
  gatewayClassName: istio
  listeners:
  - {name: http, port: 80, protocol: HTTP}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
spec:
  parentRefs: [{name: shop}]
  hostnames: ["shop.ckne.test"]
  rules:
  - backendRefs: [{name: web, port: 8080}]
EOF
obslab_alone() { [[ $(obslab -n shop get pods -l "app=$1" -o name | wc -l) -eq 1 ]] && echo "$1: one Pod"; }
obslab_rollout() {  # usage: obslab_rollout <service>; waits until the new Pod is ready and the old one is gone
  obslab -n shop rollout status "deployment/$1" --timeout=300s && obslab_wait 60 obslab_alone "$1"
}
for obslab_name in web orders payments; do obslab_rollout "$obslab_name"; done
obslab -n shop wait --for=condition=Programmed gateway/shop --timeout=300s
```

Expected results: three Deployments are rolled out, and the `Gateway` has the condition `Programmed`.

Now the ledger and its three callers, `billing`, `batch` and `stats`. The block contains two faults, so you could find them by reading it. Try not to: Tasks 3, 9 and 10 find them from outside. A Pod `client` in the namespace `outside` plays the shop's customer.

```bash
obslab create namespace ledger && obslab create namespace outside
obslab -n outside apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: client
  labels: {app: client}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
obslab_caller() {  # usage: obslab_caller <name> <URL>; prints a Deployment that calls the URL about once a second
  cat <<EOF
apiVersion: apps/v1
kind: Deployment
metadata: {name: $1}
spec:
  selector: {matchLabels: {app: $1}}
  template:
    metadata:
      labels: {app: $1, tier: caller}
    spec:
      terminationGracePeriodSeconds: 1
      containers:
      - name: caller
        image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
        command: ["bash", "-c", "while true; do curl -s -o /dev/null --max-time 2 -w '%{http_code}\\\\n' '$2'; sleep 1; done"]
---
EOF
}
{ obslab_caller billing http://ledger.ledger:8080/hostname
  obslab_caller batch http://ledgr.ledger.svc.cluster.local:8080/hostname
  obslab_caller stats http://ledger.ledger:8080/hostname
  cat <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: ledger
  labels: {app: ledger}
spec:
  containers:
  - name: ledger
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata: {name: ledger}
spec:
  selector: {app: ledger}
  ports: [{port: 8080}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: ledger-in}
spec:
  podSelector: {matchLabels: {app: ledger}}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - podSelector: {matchExpressions: [{key: app, operator: In, values: [billing, batch]}]}
    ports: [{protocol: TCP, port: 8080}]
---
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: callers-out}
spec:
  endpointSelector: {matchLabels: {tier: caller}}
  egress:
  - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kube-system, k8s:k8s-app: kube-dns}}]
    toPorts:
    - ports: [{port: "53", protocol: ANY}]
      rules: {dns: [{matchPattern: "*"}]}
  - toEndpoints: [{matchLabels: {app: ledger}}]
    toPorts: [{ports: [{port: "8080", protocol: TCP}]}]
EOF
} | obslab -n ledger apply -f -
obslab -n ledger wait --for=condition=Ready pod --all --timeout=300s && obslab -n outside wait --for=condition=Ready pod --all --timeout=300s
```

Expected results: every Pod is `Ready`, the faulty callers included. Readiness says nothing about whether a client gets answers.

Send the shop 45 seconds of traffic. `obslab_shop` counts the answers, and `obslab_call` prints a single one.

```bash
obslab_shop() {  # usage: obslab_shop <seconds> [curl options]; calls the shop through its gateway for that long and counts the answers
  local seconds=$1; shift
  obslab -n outside exec client -- bash -c '
    end=$((SECONDS + $1)); shift
    while curl -s -o /dev/null --max-time 60 -H "Host: shop.ckne.test" -w "HTTP %{http_code}\n" "$@"; (( SECONDS < end )); do sleep 0.2; done | sort | uniq -c
  ' shop "$seconds" "$@" http://shop-istio.shop.svc.cluster.local/
}
obslab_call() {  # usage: obslab_call <host name> [curl options]; one request to the gateway
  local host=$1; shift
  obslab -n outside exec client -- curl -sS --max-time 60 -H "Host: $host" -w ' (HTTP %{http_code}, %{time_total}s)\n' "$@" http://shop-istio.shop.svc.cluster.local/
}
obslab_wait 120 obslab_call shop.ckne.test --fail
obslab_shop 45
```

Expected results: the shop answers `web > orders > payments` with `HTTP 200`, and nothing but 200 in the count.

A monitoring system that shows nothing looks like a system without faults. **Your turn:** write a query that counts the answering targets for each scrape job, write one for the request rate of each called workload, and print one access log entry of `web`.

<details>
<summary>Hint</summary>

Prometheus sets the metric `up` to 1 for each target that answered the last scrape. The request counter is in the table under "Ask layer by layer", and you need only one `reporter`. For the log: `obslab_log <namespace> <proxy> '<jq condition>'`, for example with the condition `.code == 200`.

</details>

<details>
<summary>Solution</summary>

```bash
obslab_wait 60 obslab_prom 'count by (job) (up == 1)'
obslab_wait 60 obslab_prom 'sum by (destination_workload, response_code) (rate(istio_requests_total{reporter="destination"}[30s]))'
obslab_wait 60 obslab_log shop web '.code == 200' | tail -n 1
```

`hubble`, `cilium-agent`, `coredns` and `node` have two targets each, and `istio-proxies` has four: three sidecars and the gateway. The three services show about the same request rate, because each customer request causes one call to each of them. The log entry of `web` has a `trace_id`. That field is the bridge to the traces.

</details>

### Task 3: Ask the Metrics Whether the Network Is Healthy

**Goal:** use nothing but PromQL to answer two questions about the ledger's callers, `billing`, `batch` and `stats`.

- **3a:** Which one asks for a name that does not exist?
- **3b:** Which one is refused by a network policy?

Give the shop some traffic first, so that the numbers are those of a working system. The queries look back one minute, so start within a few seconds, or run the block again after a break:

```bash
obslab_shop 45
```

Start with CoreDNS, and notice what it cannot tell you. Then ask Hubble. Check your answers with `obslab_answer 3a <app>` and `obslab_answer 3b <app>`.

<details>
<summary>Hint 1: the share of NXDOMAIN is huge</summary>

It is, and most of it is normal in this cluster. Read "A healthy cluster has many NXDOMAIN answers" again. CoreDNS has no label for the client, so its metrics end here.

</details>

<details>
<summary>Hint 2: which metrics and labels</summary>

`hubble_dns_responses_total` has the labels `rcode` and `query`. A DNS response travels from CoreDNS to the client, so the client is the `destination_app`. `hubble_drop_total` has the `reason`, the `protocol`, the `source_app` and the `destination_app`. Compare the callers with each other instead of looking for a number that is "too high".

</details>

<details>
<summary>Solution</summary>

```bash
obslab_wait 60 obslab_prom 'sum by (rcode) (rate(coredns_dns_responses_total[1m]))'
obslab_prom 'sum(rate(coredns_dns_responses_total{rcode="NXDOMAIN"}[1m])) / sum(rate(coredns_dns_responses_total[1m]))'
obslab_prom 'histogram_quantile(0.99, sum by (le) (rate(coredns_dns_request_duration_seconds_bucket[1m]))) * 1000'
obslab_prom 'sum by (destination_app, rcode) (rate(hubble_dns_responses_total[1m]))'
obslab_prom 'sum by (query, rcode) (rate(hubble_dns_responses_total{destination_app="batch"}[1m]))'
obslab_prom 'sum by (verdict) (rate(hubble_flows_processed_total[1m]))'
obslab_prom 'sum by (reason, protocol) (rate(hubble_drop_total[1m]))'
obslab_prom 'sum by (source_app, destination_app) (rate(hubble_drop_total{reason="POLICY_DENIED", protocol="TCP"}[1m])) > 0'
obslab_answer 3a batch
obslab_answer 3b stats
```

The first two queries show far more NXDOMAIN than NOERROR, a share of about 0.8 on the lab runner, and the third a p99 answer time of a few milliseconds. DNS is fast, and the share alone proves nothing: the shop's program calls full names such as `payments.shop.svc.cluster.local`, with four dots, so the resolver tries the whole search list first. At four requests per second, that hides `batch` completely.

**3a: `batch`.** `billing` and `stats` have both kinds of answers, in equal numbers. `batch` has only `Non-Existent Domain`. The useful question is not "how many NXDOMAIN answers?" but "which client never gets a good one?". Its queries all start with `ledgr.ledger`, followed by one search domain after the other. Your machine's own search domain may be among them.

**3b: `stats`.** `hubble_drop_total` has the same trap as the NXDOMAIN share. The reason `UNSUPPORTED_L3_PROTOCOL` appears for almost every Pod, with the protocol `ICMPv6`: the Pods' kernels send IPv6 discovery messages, and this cluster has no IPv6. Select `POLICY_DENIED`, and `billing` may still appear next to `stats`, at a low rate and without a destination. Look at the protocol again: those are ICMP packets that its own egress policy refuses. A call to `ledger` is TCP. With `protocol="TCP"`, one pair is left, `stats` to `ledger`. Do not hide such noise with a limit like `> 0.1`. In one of our lab runs the noise was at 0.109.

The metrics do not say whether `stats` should have access, or which rule is missing.

</details>

Now look at the nodes themselves. These four queries should be boring, and you should know what boring looks like. **Predict first:** `stats` sends connection attempts that nobody answers, all the time. Will the node's retransmission counter show them?

```bash
obslab_prom 'max by (node) (node_nf_conntrack_entries / node_nf_conntrack_entries_limit)'
obslab_prom 'sum by (node) (rate(node_netstat_Tcp_RetransSegs[1m]))'
obslab_prom 'sum by (node, device) (rate(node_network_receive_drop_total{device="eth0"}[1m]))'
obslab_prom 'max by (map_name) (cilium_bpf_map_pressure)'
```

Expected results: the connection tracking table is almost empty (below 0.01), retransmissions and receive drops are at or near zero, and no Cilium map is close to 1.

<details>
<summary>Check your prediction</summary>

The counter does not show them. `stats` sends its SYN packets again and again, but they belong to the network namespace of the Pod, and node exporter reads the counters of the node's own namespace. A quiet node panel says nothing about the connections of the Pods on that node.

</details>

### Task 4: Find a Delay with Two Measurements

Tasks 4, 5 and 6 each make the shop about 0.9 seconds slower. From outside they look the same. **Goal of each task:** say where the time goes, and prove it with one trace.

Define the instruments first. `obslab_p95` prints the p95 latency for calls to each service, measured by both proxies. `obslab_slowest` finds the trace ID of the newest slow request in the gateway's access log, and `obslab_trace` prints a trace from Jaeger: start, duration, service, span kind and operation.

```bash
obslab_p95() {  # prints the p95 latency in ms per called service, as measured at the called and at the calling proxy
  obslab_prom 'histogram_quantile(0.95, sum by (le, destination_workload, reporter) (rate(istio_request_duration_milliseconds_bucket{destination_service_namespace="shop"}[30s])))'
}
obslab_trace() {  # usage: obslab_trace <trace ID> [spans]; waits for that many spans, then prints the trace from Jaeger in start order
  obslab_wait 60 obslab_spans "${1:?trace ID missing}" "${2:-1}"
}
obslab_spans() {
  local json
  json=$(obslab get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/traces/$1") || return
  jq -er --argjson want "$2" '
    .data[0] as $t | ($t.spans | map(.startTime) | min) as $start
    | if ($t.spans | length) < $want then error("only \($t.spans | length) spans yet") else
      $t.spans | sort_by(.startTime)[]
      | "+\((.startTime - $start) / 1000 | round) ms\t\(.duration / 1000 | round) ms\t\($t.processes[.processID].serviceName)\t\(.tags | from_entries | .["span.kind"])\t\(.operationName)" end' <<<"$json" |
    column -t -s $'\t'
  return "${PIPESTATUS[0]}"
}
obslab_slowest() {  # prints the trace ID of the newest slow request in the gateway's access log
  obslab_log shop shop-istio '.ms > 500' | tail -n 1 | jq -er .trace_id
}
obslab_shop 45
obslab_p95
```

Expected results: six rows, all below 100 ms. This is the healthy picture; keep it for comparison. If a query answers `no data`, the last traffic is too long ago: run `obslab_shop 45` again.

The next block defines the faults for the rest of the exercise. Open it to copy it, and do not study it. It is much more interesting after Task 12.

<details>
<summary>The faults (copy, do not read yet)</summary>

```bash
obslab_fault() {  # usage: obslab_fault 1|2|3|4|5|off; removes the previous fault, then creates the next one
  { case $1 in
    1) obslab_fault off && obslab -n shop set env deployment/payments WORK_MS=900 ;;
    2) obslab_fault off && obslab -n shop apply -f - <<'EOF'
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: {name: payments}
spec:
  hosts: ["payments.shop.svc.cluster.local"]
  http:
  - fault: {delay: {percentage: {value: 100}, fixedDelay: 0.9s}}
    route: [{destination: {host: payments.shop.svc.cluster.local}}]
EOF
    ;;
    3) obslab_fault off && obslab -n outside apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: old-dns
  labels: {app: old-dns}
spec:
  containers:
  - name: dns
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["pause"]
---
apiVersion: v1
kind: Service
metadata: {name: old-dns}
spec:
  selector: {app: old-dns}
  ports: [{name: dns, port: 53, protocol: UDP}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: old-dns}
spec:
  podSelector: {matchLabels: {app: old-dns}}
  policyTypes: ["Ingress"]
EOF
      obslab -n outside wait --for=condition=Ready pod/old-dns --timeout=180s &&
      obslab -n shop patch deployment orders --type=strategic -p '{"spec":{"template":{"spec":{"dnsPolicy":"None","dnsConfig":{
        "nameservers":["'"$(obslab -n outside get service old-dns -o jsonpath='{.spec.clusterIP}')"'","'"$(obslab -n kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}')"'"],
        "searches":["shop.svc.cluster.local","svc.cluster.local","cluster.local"],
        "options":[{"name":"ndots","value":"1"},{"name":"timeout","value":"1"}]}}}}}' ;;
    4) obslab_fault off && obslab -n shop set env deployment/web FORWARD=no ;;
    5) obslab_fault off && obslab -n shop apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: payments-in}
spec:
  podSelector: {matchLabels: {app: payments}}
  policyTypes: ["Ingress"]
  ingress:
  - from: [{podSelector: {matchLabels: {app: order}}}]
    ports: [{protocol: TCP, port: 8080}]
EOF
      obslab -n shop rollout restart deployment/payments ;;   # no open connection may hide the policy
    off) obslab -n shop set env deployment/payments WORK_MS- && obslab -n shop set env deployment/web FORWARD- &&
      obslab -n shop delete virtualservice/payments networkpolicy/payments-in --ignore-not-found &&
      obslab -n shop patch deployment orders --type=strategic -p '{"spec":{"template":{"spec":{"dnsPolicy":"ClusterFirst","dnsConfig":null}}}}' ;;
    *) echo "no fault '$1'" >&2; return 1 ;;
  esac && for obslab_name in web orders payments; do obslab_rollout "$obslab_name" || return; done; } >/dev/null &&
    echo "fault: $1"
}
```

</details>

Create the first one, give it 45 seconds of traffic, and measure:

```bash
obslab_fault 1
obslab_shop 45
obslab_p95
```

**Your turn.** Compare the rows with the three patterns in "Two reporters, one hop". Then open the trace of one slow request and find the bar or the gap that holds the time. Check your answer with `obslab_answer 4 <answer>`. The answer is the name of the service that uses the time, or the word `between` if the time passes between two proxies.

<details>
<summary>Hint</summary>

Read the rows from the inside out: `payments` calls nobody, so start there. For the trace, use `obslab_trace "$(obslab_slowest)" 7`. The number says how many spans to wait for, because the proxies send their spans in batches.

</details>

<details>
<summary>Solution</summary>

```bash
obslab_wait 60 obslab_log shop shop-istio '.ms > 500' | tail -n 1
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE"
obslab_trace "$OBSLAB_TRACE" 7
obslab_answer 4 payments
```

All six rows now read 975: `payments` is slow as seen from its own proxy, and everything in front of it waits. That is pattern A. The number is an estimate. The service needs a little more than 900 ms, Prometheus only knows that the requests fell into the bucket from 500 to 1000 ms, and it places the 95th percentile at 95% of that range: 500 + 0.95 × 500 = 975.

The commands print a log line with `"ms"` a little above 900 and a `trace_id`, then seven spans. The gateway writes two, and each call between two services adds a `client` and a `server` span. On the lab runner:

| Start | Duration | Service | Span kind | Operation (shortened) |
|---:|---:|---|---|---|
| +0 ms | 920 ms | `shop-istio.shop` | server | `web` |
| +0 ms | 919 ms | `shop-istio.shop` | client | egress to `web` |
| +0 ms | 919 ms | `web.shop` | server | `web` |
| +8 ms | 910 ms | `web.shop` | client | `orders` |
| +9 ms | 910 ms | `orders.shop` | server | `orders` |
| +16 ms | 902 ms | `orders.shop` | client | `payments` |
| +17 ms | 901 ms | `payments.shop` | server | `payments` |

The last line is the innermost span and still 901 ms long, so the time is inside `payments`. If you prefer pictures, run `obslab -n monitoring port-forward service/jaeger 16686` in the background and open `http://127.0.0.1:16686/trace/<trace ID>`.

</details>

### Task 5: The Same Symptom Again

```bash
obslab_fault 2
obslab_shop 45
obslab_p95
```

**Your turn.** Which rows differ from Task 4? Where is the gap in the trace? Then find the reason: the proxy that held the request says so in its access log. Check with `obslab_answer 5 <answer>`, a service name or `between`.

<details>
<summary>Hint 1: the metrics</summary>

One service is slow for its caller and fast by its own account.

</details>

<details>
<summary>Hint 2: the reason</summary>

Print the log lines of this one request at the proxy that called: `obslab_log shop <service> '.trace_id == "<trace ID>"'`. Compare `ms` with `upstream_ms`, and read `flags`.

</details>

<details>
<summary>Solution</summary>

```bash
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE"
obslab_trace "$OBSLAB_TRACE" 7
obslab_log shop orders '.trace_id == "'"$OBSLAB_TRACE"'"'
obslab_answer 5 between
```

Five rows still read 975, but `payments` with `reporter=destination` is back below 10 ms. The trace shows where the time is:

| Start | Duration | Service | Span kind | Operation (shortened) |
|---:|---:|---|---|---|
| +31 ms | 908 ms | `orders.shop` | client | `payments` |
| +932 ms | 6 ms | `payments.shop` | server | `payments` |

The `client` span starts at 31 ms, and the `server` span inside it starts 901 ms later. The last command prints the two lines that the proxy beside `orders` wrote for this request. The outgoing one has `"ms":907` and `"upstream_ms":"6"`: the proxy had the request for 907 ms, and its upstream needed 6. The flag `DI` gives the reason, a delay injected in this proxy. A slow network would leave the same gap and no flag.

</details>

### Task 6: The Time That Nobody Reports

```bash
obslab_fault 3
obslab_shop 45
obslab_p95
```

**Your turn.** This task has two questions:

- **6a:** Which service spends the time? Prove it with the trace.
- **6b:** What is it waiting for? The trace cannot tell you. Find the name of the Pod that does not answer.

<details>
<summary>Hint 1: the trace</summary>

Look for a `server` bar that starts early and a `client` bar of the same service that starts late. Nothing between them was measured by a proxy.

</details>

<details>
<summary>Hint 2: what happens without a proxy</summary>

An application does one thing with the network before it calls another service by name. Ask the flow log for that traffic: `obslab_hubble observe --from-pod shop/<service> --port <port> --last 12`. Hubble's buffer keeps only the last few minutes, so send new traffic with `obslab_shop 5` first.

</details>

<details>
<summary>Solution</summary>

```bash
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE"
obslab_trace "$OBSLAB_TRACE" 7
obslab_answer 6a orders
obslab_shop 5   # new traffic, because Hubble keeps only the last few minutes
obslab_hubble observe --from-pod shop/orders --port 53 --last 12
obslab_answer 6b old-dns
```

Both `payments` rows are fast now, about 10 ms or less, and everything from `orders` outwards is slow, 975 on the lab runner. The trace has its gap in a new place:

| Start | Duration | Service | Span kind | Operation (shortened) |
|---:|---:|---|---|---|
| +8 ms | 1014 ms | `orders.shop` | server | `orders` |
| +1016 ms | 6 ms | `orders.shop` | client | `payments` |
| +1016 ms | 6 ms | `payments.shop` | server | `payments` |

`orders` received the request at 8 ms and called `payments` at 1016 ms. No proxy was involved in between, so no span covers that second. So **6a** is `orders`.

**6b** is `old-dns`. Read the newest lines: for each request, there are UDP packets to `outside/old-dns:53` with `Policy denied DROPPED`, and one second later packets to `kube-system/coredns-...:53` with `FORWARDED`. The oldest lines may show CoreDNS only. Relay takes the last 12 flows from every node, and the node of CoreDNS never sees the dropped packets. The resolver of `orders` has an old DNS server first in its list. It asked, waited for the one second that `timeout` allows, and asked the next server.

One detail: these requests take a little more than 1000 ms, and the estimate still reads 975, as if they were in the bucket up to 1000. They are. Envoy stores durations in coarse steps, and it counts the whole step that contains the bound, so everything from 1000 to just under 1100 ms still counts as "up to 1000". On a slower machine, a row above that step jumps to the next bucket and shows a much higher number. Use the metric to find the place, and the trace to measure.

These are the measurements that separate the three tasks:

| | Task 4 | Task 5 | Task 6 |
|---|---|---|---|
| `payments`, `reporter=destination` | 975 | fast | fast |
| `payments`, `reporter=source` | 975 | 975 | fast |
| `orders`, `reporter=destination` | 975 | 975 | 975 |
| The gap in the trace | none | inside the `client` span | before the `client` span |
| The reason came from | the trace | the access log | the flow log |

The policy in front of the old server did what it was written for. The fault is the resolver list of `orders`. Opening the old server would hide the symptom and leave a dependency on a machine that somebody wants to switch off.

</details>

### Task 7: Find Who Lost the Trace

```bash
obslab_fault 4
obslab_shop 5
```

Every request succeeds and is fast. Still, somebody cannot follow a request through the shop any more. **Your turn:** compare the newest trace at the gateway with the newest trace at `payments`, and name the service that breaks the chain. Check with `obslab_answer 7 <service>`.

<details>
<summary>Hint</summary>

Each access log line has a `trace_id`. Take one from the log of `shop-istio` and one from the log of `payments`, and print both traces. A whole trace has seven spans. Ask for fewer, for example `obslab_trace <trace ID> 2`, or the function waits for spans that never come. Print each trace a second time after ten seconds, because a proxy may not have sent all its spans yet. Which service has its `server` span in one trace and its `client` span in the other?

</details>

<details>
<summary>Solution</summary>

```bash
OBSLAB_TRACE=$(obslab_log shop shop-istio '.code == 200' | tail -n 1 | jq -r .trace_id) && echo "trace at the gateway: $OBSLAB_TRACE"
obslab_trace "$OBSLAB_TRACE" 3
obslab_wait 60 obslab_log shop payments '.code == 200' | tail -n 1
obslab_trace "$(obslab_log shop payments '.code == 200' | tail -n 1 | jq -r .trace_id)" 4
obslab_answer 7 web
```

The gateway's trace has three spans and ends at the `server` span of `web`. The log of `payments` has a different `trace_id`, and that trace has four spans and starts with the `client` span of `web`.

So `web` lost the context. It arrived there, because the `server` span is in the first trace. It was gone when the request left, because the `client` span begins a new one. Both spans come from the same proxy, and the only thing between them is the application. The proxies did nothing wrong, and no setting in the mesh repairs this.

</details>

Remove the fault, and check that the trace is whole again:

```bash
obslab_fault off
obslab_shop 5
OBSLAB_TRACE=$(obslab_log shop shop-istio '.code == 200' | tail -n 1 | jq -r .trace_id) && echo "trace at the gateway: $OBSLAB_TRACE"
obslab_trace "$OBSLAB_TRACE" 7
```

Expected results: one trace with seven spans, from `shop-istio.shop` to `payments.shop`.

### Task 8: Read a Failure at the Right Proxy

This block produces two failures: a request for a host name that no route knows, and a request to the shop while `payments` has no Pods.

```bash
obslab_call nosuch.ckne.test
obslab -n shop scale deployment/payments --replicas=0
obslab -n shop wait --for=delete pod -l app=payments --timeout=120s
obslab_call shop.ckne.test
obslab -n shop scale deployment/payments --replicas=1
obslab_rollout payments
```

Expected results: `HTTP 404` for the first call and `HTTP 503` for the second.

**Your turn.** For each failure, find the proxy that knows the reason, and its flag. Three proxies returned the 503, and only one of them made the decision.

- **8a:** the flag for the 404
- **8b:** the flag for the 503

Check with `obslab_answer 8a <flag>` and `obslab_answer 8b <flag>`.

<details>
<summary>Hint</summary>

The names of the proxies are `shop-istio`, `web`, `orders` and `payments`. Start at the gateway: `obslab_log shop shop-istio '.code >= 400'`. A flag of `-` with `via_upstream` means "ask the next one". `payments` had no Pod, so who had to give up?

</details>

<details>
<summary>Solution</summary>

```bash
obslab_wait 60 obslab_log shop shop-istio '.host == "nosuch.ckne.test"'
obslab_wait 60 obslab_log shop orders '.flags | contains("UH")' | tail -n 1
obslab_wait 60 obslab_log shop web '.code == 503'
obslab_wait 60 obslab_prom 'sum by (destination_service_name, reporter, response_flags) (istio_requests_total{response_code="503", destination_service_name="payments"})'
obslab_answer 8a NR
obslab_answer 8b UH
```

**8a: `NR`.** The gateway has a line with `"details":"route_not_found"` and no upstream. No `HTTPRoute` claims the host name, so nobody behind the gateway ever heard of the request.

**8b: `UH`.** The proxy beside `orders` logs its outgoing call with `"details":"no_healthy_upstream"` after 0 ms: the Service had no endpoint, and the proxy did not even try. The next command shows the two lines that the proxy beside `web` wrote, one for the request it received and one for the call it made. Both have the flag `-` and `"details":"via_upstream"`, which means "the answer came from further on, I only passed it back".

The metric carries the flag too. For calls to `payments`, there is one row, with `reporter=source` and `response_flags=UH`. There is no row with `reporter=destination`. An error panel that asks only the called side would show nothing wrong with `payments`.

</details>

Now a service that works for 3 seconds behind a route that waits for 1:

```bash
obslab -n shop set env deployment/payments WORK_MS=3000
obslab_rollout payments
obslab_slow() { obslab_call shop.ckne.test | grep 'HTTP 200, 3\.'; }  # succeeds once the slow Pod answers
obslab_wait 60 obslab_slow
obslab -n shop patch httproute shop --type=json -p '[{"op":"add","path":"/spec/rules/0/timeouts","value":{"request":"1s"}}]'
obslab_timeout() { obslab_call shop.ckne.test | grep 'HTTP 504'; }  # succeeds once the route's timeout is active
obslab_wait 60 obslab_timeout
obslab -n shop patch httproute shop --type=json -p '[{"op":"remove","path":"/spec/rules/0/timeouts"}]'
obslab -n shop set env deployment/payments WORK_MS-
obslab_rollout payments
```

Expected results: without the timeout, the shop answers after a little more than 3 seconds. With it, the client gets `upstream request timeout` and `HTTP 504` after about 1 second.

**Predict first:** the gateway and the proxy beside `web` both logged this request. The gateway's flag is `UT`. Which flag did `web` write? Check with `obslab_answer 8c <flag>`, then find the line.

<details>
<summary>Hint</summary>

Put yourself beside `web`. It passed the request on and was waiting. What did it see its caller do after one second?

</details>

<details>
<summary>Solution</summary>

```bash
obslab_wait 60 obslab_log shop shop-istio '.code == 504' | tail -n 1
obslab_wait 60 obslab_log shop web '.flags == "DC"' | tail -n 2
obslab_answer 8c DC
```

**8c: `DC`.** The gateway logs `"code":504`, `UT` and `"details":"response_timeout"`. The proxy beside `web` logs the same `trace_id` with `"code":0`, `DC` and `"details":"downstream_remote_disconnect"`. The gateway gave up, and from the position of `web`, its caller hung up. If you had only the log of `web`, you would start to look for impatient customers.

</details>

### Task 9: Name Who Was Blocked, and Why

**Goal:** an auditor asks two questions, and wants the record itself and not a rate.

First: who is refused at the Pod `ledger`, on which port, and for which reason? Find a single flow, the verdict of the policy engine for `stats` and for `billing`, and the durable record in the exporter's file on the node. Check the reason, as the JSON form of the flow writes it, with `obslab_answer 9 <REASON>`.

<details>
<summary>Hint 1: the filters</summary>

`obslab_hubble observe` accepts `--to-pod <namespace>/<pod>`, `--verdict DROPPED`, `--type policy-verdict` and `--last <number>`. Add `-o jsonpb` and pipe the result to `jq .flow` to see everything that Hubble knows about a flow.

</details>

<details>
<summary>Hint 2: the file</summary>

The exporter writes `/var/run/cilium/hubble/events.log` in the agent's container, on the node where the flow was seen. Find the node of the `ledger` Pod, and then the Cilium Pod on that node.

</details>

<details>
<summary>Solution</summary>

```bash
obslab_hubble observe --verdict DROPPED --to-pod ledger/ledger --last 4
obslab_hubble observe --type policy-verdict --from-pod ledger/billing --to-pod ledger/ledger --last 2
obslab_hubble observe --type policy-verdict --from-pod ledger/stats --to-pod ledger/ledger --last 6
obslab_hubble observe --verdict DROPPED --to-pod ledger/ledger --last 1 -o jsonpb | jq '.flow | {time, verdict, drop_reason_desc, source: .source.labels, port: .l4.TCP.destination_port}'
OBSLAB_AGENT=$(obslab -n kube-system get pods -l k8s-app=cilium --field-selector "spec.nodeName=$(obslab -n ledger get pod ledger -o jsonpath='{.spec.nodeName}')" -o jsonpath='{.items[0].metadata.name}') && echo "agent on the ledger's node: $OBSLAB_AGENT"
obslab -n kube-system exec "$OBSLAB_AGENT" -c cilium-agent -- tail -n 200 /var/run/cilium/hubble/events.log |
  jq -c '.flow | select((.source.pod_name // "" | startswith("stats-")) and .destination.pod_name == "ledger") | {time, verdict, drop_reason_desc, source: .source.pod_name, destination: .destination.pod_name}' | tail -n 1
obslab_answer 9 POLICY_DENIED
```

`stats` sends SYN packets to `ledger`, and each has two lines, `policy-verdict:none INGRESS DENIED` and `Policy denied DROPPED`. The verdicts show the rest of the story. The connection of `billing` is `ALLOWED` twice, at its own egress and at the ingress of `ledger`, with the rule type `L3-L4`. A connection of `stats` is `ALLOWED` at egress and `DENIED` at ingress, once for the first SYN and again for each repeated one. So its own policy lets it go, and the policy on `ledger` does not let it in.

The JSON form carries the labels that the policy engine compared, `k8s:app=stats` among them. That is your answer for the auditor: who (`app=stats` in `ledger`), what (TCP port 8080), why (`POLICY_DENIED`, and `none` says that no rule matched).

The last command prints the same kind of record from the exporter's file. The filter for source and destination matters. The exporter writes every refused packet on the node, and the newest line may belong to somebody else. In a trial run it was an ICMP packet from `billing`, the client that works. The record stays in the file until the file is rotated away, while Hubble's buffer moves on.

</details>

Second: a rule for the mesh. `payments` accepts calls from everybody in the shop at the moment, `web` included:

```bash
obslab_from_web() {  # calls payments from the web Pod and prints the HTTP status
  obslab -n shop exec deployment/web -c app -- python -c '
import urllib.request, urllib.error
try: print("HTTP", urllib.request.urlopen("http://payments.shop.svc.cluster.local:8080/", timeout=5).status)
except urllib.error.HTTPError as e: print("HTTP", e.code, e.read().decode())'
}
obslab_from_web
```

Expected results: `HTTP 200`.

**Your turn.** Write an Istio policy so that only the ServiceAccount `orders` may call `payments`. The shop itself must keep working. **Predict first:** what will Hubble say about the packets of a refused request?

<details>
<summary>Hint</summary>

[Module 3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/) has the object, `AuthorizationPolicy`. Select the called Pod, use the action `ALLOW`, and name the caller in `principals` as `cluster.local/ns/<namespace>/sa/<ServiceAccount>`.

</details>

<details>
<summary>Solution</summary>

Delete a policy of your own first, if it did not work. ALLOW policies add up, so a rule that is too wide stays open next to this one.

```bash
obslab -n shop apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: payments
spec:
  selector: {matchLabels: {app: payments}}
  action: ALLOW
  rules:
  - from: [{source: {principals: ["cluster.local/ns/shop/sa/orders"]}}]
EOF
```

</details>

Check your policy, and read what both layers wrote about the refused request:

```bash
obslab_denied() { obslab_from_web | grep 'HTTP 403'; }
obslab_wait 60 obslab_denied
obslab_shop 3
obslab_wait 60 obslab_log shop payments '.code == 403' | tail -n 1
obslab_hubble observe --from-pod shop/web --to-pod shop/payments --last 5
```

Expected results: `web` now gets `HTTP 403 RBAC: access denied`, and the shop itself still answers 200. The proxy beside `payments` logs the refusal with the flag `-`, `"details":"rbac_access_denied_matched_policy[none]"` and `"peer":"spiffe://cluster.local/ns/shop/sa/web"`. Hubble shows the same connection as `FORWARDED`.

<details>
<summary>Why the two logs disagree, and why both are right</summary>

They answer different questions. Hubble reports what happened to packets, and every packet arrived. The proxy reports what happened to the request, and it was refused. With mTLS, Hubble cannot see the request at all, only encrypted TCP to port 8080. An audit that reads flow logs alone would list this attempt as successful traffic. An audit that reads access logs alone would miss `stats`, because a dropped packet never reaches a proxy.

</details>

### Task 10: Ask CoreDNS Who Wants the Missing Name

**Goal:** Task 3 found the client of the wrong name with Hubble. Imagine a cluster without it. Make CoreDNS log failed lookups, and only those, and find the Pod behind a log line for `ledgr.ledger.svc.cluster.local.`

<details>
<summary>Hint 1: the Corefile</summary>

It is in the ConfigMap `coredns` in `kube-system`. The `log` plugin goes into the server block `.:53`, and its option `class denial` selects the answers you need. The theory section "The other two logs" has the lines. Save the old Corefile to a file before you change it: if CoreDNS does not start with your version, you can put the old one back.

</details>

<details>
<summary>Hint 2: nothing appears</summary>

A changed ConfigMap reaches the Pods with a delay. Restart the Deployment `coredns` to skip the wait. The log has the client's address and not its name; `obslab get pods -A -o wide` has both.

</details>

<details>
<summary>Solution</summary>

If you changed the Corefile and it does not work, put your saved copy back first. This block starts from the Corefile that is in the cluster now.

```bash
obslab -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${OBSLAB_DIR:?run the Setup block first}/files/Corefile"
awk '{print} /^\.:53 \{/ {print "    log . {\n        class denial\n    }"}' "$OBSLAB_DIR/files/Corefile" > "$OBSLAB_DIR/files/Corefile.log" && head -n 6 "$OBSLAB_DIR/files/Corefile.log"
obslab -n kube-system create configmap coredns --from-file=Corefile="$OBSLAB_DIR/files/Corefile.log" --dry-run=client -o yaml | obslab replace -f -
obslab -n kube-system rollout restart deployment/coredns
obslab -n kube-system rollout status deployment/coredns --timeout=180s
obslab_nxdomain() { obslab -n kube-system logs -l k8s-app=kube-dns --tail=200 | grep -F 'ledgr.ledger.svc.cluster.local. ' | grep NXDOMAIN; }
obslab_wait 120 obslab_nxdomain | tail -n 2
OBSLAB_ASKER=$(obslab_nxdomain | tail -n 1 | sed -E 's/^\[INFO\] ([0-9.]+):.*/\1/') && echo "asker: $OBSLAB_ASKER"
obslab get pods -A -o wide | grep -wF "$OBSLAB_ASKER"
```

The log lines have the form `[INFO] <client address>:<port> - <query ID> "A IN ledgr.ledger.svc.cluster.local. udp ..." NXDOMAIN ...`, and the address belongs to the `batch` Pod. Because of `class denial`, lookups that succeed leave no line.

The log also contains the search-list tries of healthy Pods. Filter for the exact name you are after, as the function does with `ledgr.ledger.svc.cluster.local. ` and its final dot.

</details>

### Task 11: Try a Policy Before You Enforce It

The team that owns `ledger` wants a stricter policy: only `billing` may connect. Today's policy, `ledger-in`, is wider than that, and nobody remembers why. Before you change it, repair `batch`, whose wrong name you found in Task 10, so that it is a working client again. The block also stores the name of the Cilium agent on the node of the `ledger` Pod. The helper `obslab_gets_is` checks the last status that a caller got.

```bash
OBSLAB_AGENT=$(obslab -n kube-system get pods -l k8s-app=cilium --field-selector "spec.nodeName=$(obslab -n ledger get pod ledger -o jsonpath='{.spec.nodeName}')" -o jsonpath='{.items[0].metadata.name}') && echo "agent on the ledger's node: $OBSLAB_AGENT"
obslab_caller batch http://ledger.ledger:8080/hostname | obslab -n ledger apply -f -
obslab -n ledger rollout status deployment/batch --timeout=120s
obslab_gets() { obslab -n ledger logs "deployment/$1" --tail=1; }  # the last HTTP status that a caller got; 000 means no answer
obslab_gets_is() { [[ $(obslab_gets "$1") == "$2" ]] && echo "$1: HTTP $2"; }
obslab_wait 60 obslab_gets_is batch 200
obslab_wait 60 obslab_gets_is billing 200
obslab_wait 60 obslab_gets_is stats 000
```

Expected results: `batch` and `billing` get `HTTP 200`, and `stats` still gets `000`, no answer.

**Goal:** find out who would lose access under the strict policy **before** anybody loses it. Then decide, correct the policy, and enforce it. Work in this order, and find the commands yourself:

1. Switch on policy audit mode for the `ledger` Pod, and for no other Pod.
2. Make the policy strict.
3. List the clients that Cilium lets through and marks as `AUDITED`.
4. Decide for each client whether it belongs in the policy. Correct the policy.
5. Switch audit mode off.

**Predict first:** would it work to leave `ledger-in` as it is, and to add a second, stricter policy next to it? One client on your list matters more than the others: it has access today and would lose it. Check its name with `obslab_answer 11 <app>`.

<details>
<summary>Hint 1: audit mode for one Pod</summary>

It is a setting in the agent on the Pod's node: `cilium-dbg endpoint config <endpoint ID> PolicyAuditMode=Enabled`. The endpoint ID is in the Pod's `CiliumEndpoint` object, in `.status.id`. `$OBSLAB_AGENT` from the first block of this task is the right agent.

</details>

<details>
<summary>Hint 2: the policy</summary>

Policies add up. As long as one policy admits a client, a second one cannot take that away. So change the list in `ledger-in` itself: it is in `spec.ingress[0].from[0].podSelector.matchExpressions[0].values`.

</details>

<details>
<summary>Hint 3: the list</summary>

The Hubble filter is `--verdict AUDIT`. Each caller tries about once a second, so a few seconds are enough here. In a real system you would wait for the slowest regular client.

</details>

<details>
<summary>Solution</summary>

```bash
obslab_ledger_audit() {  # usage: obslab_ledger_audit Enabled|Disabled; policy audit mode for the ledger Pod only
  local id
  id=$(obslab -n ledger get ciliumendpoint ledger -o jsonpath='{.status.id}') &&
    obslab -n kube-system exec "${OBSLAB_AGENT:?run the first block of Task 11}" -c cilium-agent -- cilium-dbg endpoint config "$id" "PolicyAuditMode=$1"
}
obslab_admit() {  # usage: obslab_admit '<JSON list of apps>'; replaces the list of apps that the policy admits
  obslab -n ledger patch networkpolicy ledger-in --type=json \
    -p '[{"op":"replace","path":"/spec/ingress/0/from/0/podSelector/matchExpressions/0/values","value":'"$1"'}]'
}
obslab_audited() {  # counts the audited connections to the ledger Pod per client
  obslab_hubble observe --verdict AUDIT --to-pod ledger/ledger --last 40 -o jsonpb |
    jq -r '.flow | "\(.source.namespace)/\(.source.pod_name) -> port \(.l4.TCP.destination_port)"' | sort | uniq -c
}
obslab_audited_has() { obslab_audited | grep "$1"; }
obslab_ledger_audit Enabled
obslab_admit '["billing"]'
obslab_wait 60 obslab_audited_has batch
obslab_wait 60 obslab_audited_has stats
obslab_audited
obslab_hubble observe --verdict AUDIT --to-pod ledger/ledger --last 2
obslab_gets_is batch 200
obslab_answer 11 batch
obslab_admit '["billing", "batch"]'
obslab_ledger_audit Disabled
```

The list names two clients. `stats` is no surprise: it was refused before. **`batch`** is the finding. It has access today, it would have lost it, and it still gets `HTTP 200`, because audit mode only records. The flow says `policy-verdict:none INGRESS AUDITED`, where Task 9 showed `DENIED`. `billing` is not on the list, because the strict rule admits it.

Now somebody has to decide, and no tool does that for you. Here, `batch` belongs to the ledger and goes back into the rule, and `stats` stays out. Then audit mode goes off, and the corrected policy is enforced.

A second policy next to `ledger-in` would have shown nothing. Policies add up, so `batch` would still have matched the old one, and the strict policy would have looked harmless until somebody removed the old one.

Note the price: while audit mode was on, `stats` got answers too. For that time, the policy protected nothing.

</details>

Check the result. This block changes nothing:

```bash
obslab_wait 60 obslab_gets_is stats 000
obslab_wait 60 obslab_gets_is batch 200
obslab_wait 60 obslab_gets_is billing 200
obslab -n kube-system exec "${OBSLAB_AGENT:?run the first block of Task 11}" -c cilium-agent -- \
  cilium-dbg endpoint config "$(obslab -n ledger get ciliumendpoint ledger -o jsonpath='{.status.id}')" | grep PolicyAuditMode
```

Expected results: `stats` gets `000`, `batch` and `billing` get `200`, and `PolicyAuditMode` is `Disabled`.

### Task 12: Diagnose a Fault on Your Own

Somebody tightened the shop's network this morning, and customers now get errors.

```bash
obslab_fault 5
```

Your job, with the helpers you have or with plain commands:

1. State what a customer sees, and how long it takes.
2. Find the hop that fails. Use the access logs, and say which proxy knows most.
3. Find the reason, with evidence from the layer that decided.
4. Repair it with the smallest change. Every access rule in the shop is a requirement, so do not delete any.
5. Find out whether the same fault has a second victim that no customer would report, and repair that too.

<details>
<summary>Hint 1: which signal first?</summary>

A slow error is often a connection that nobody accepts. Do not start with a trace. Look at `code`, `flags` and `details` in the access logs. Make a new call first and read the newest lines only: Task 8 left an older 503 with another flag in the same logs. Start at the gateway and follow the error inwards until the flag is no longer `-`.

</details>

<details>
<summary>Hint 2: the flag says that no connection was made</summary>

`UF` means that the proxy could not connect to its upstream. The called proxy never saw a request, so its log is silent. Something below HTTP decided. Ask the layer that sees packets, and call the shop once more just before, so that the packets are still in Hubble's buffer.

</details>

<details>
<summary>Hint 3: the packets are dropped</summary>

A policy selects the destination, and no rule in it matches the source. The requirement behind it is that only `orders` may call `payments` on port 8080. List the policies in the namespace, and compare the labels that the rule asks for with the labels that the source has.

</details>

<details>
<summary>One solution</summary>

```bash
OBSLAB_SINCE=$(date -u +%Y-%m-%dT%H:%M:%S)   # Task 8 left a 503 in the same logs
obslab_call shop.ckne.test
obslab_wait 60 obslab_log shop web '.code == 503 and .time > "'"$OBSLAB_SINCE"'"' | tail -n 1
obslab_wait 60 obslab_log shop orders '(.flags | contains("UF")) and .time > "'"$OBSLAB_SINCE"'"' | tail -n 1
obslab_hubble observe --verdict DROPPED --from-pod shop/orders --to-pod shop/payments --last 2
obslab -n shop get networkpolicy payments-in -o jsonpath='allowed from: {.spec.ingress[0].from[0].podSelector.matchLabels}{"\n"}'
obslab -n shop get pod -l app=orders -o jsonpath='labels of orders: {.items[0].metadata.labels.app}{"\n"}'
obslab_hubble observe --verdict DROPPED --to-pod shop/payments --last 20 -o jsonpb |
  jq -r '.flow | "\(.source.namespace)/\(.source.pod_name) -> port \(.l4.TCP.destination_port)"' | sort | uniq -c
obslab -n shop patch networkpolicy payments-in --type=json -p '[
  {"op":"replace","path":"/spec/ingress/0/from/0/podSelector/matchLabels/app","value":"orders"},
  {"op":"add","path":"/spec/ingress/-","value":{
    "from":[{"namespaceSelector":{"matchLabels":{"kubernetes.io/metadata.name":"monitoring"}},"podSelector":{"matchLabels":{"app":"prometheus"}}}],
    "ports":[{"protocol":"TCP","port":15090}]}}]'
```

1. The customer gets a 503 after about 6 seconds. The delay already points to connection attempts that time out.
2. The gateway and `web` pass the 503 back with the flag `-`. The proxy beside `orders` logs `URX,UF` for its call to `payments`, with `connection_timeout` in `details`. It knows most, because it tried to connect. It tried three times, the first try and Istio's two retries, and waited 2 seconds each time, the `connectTimeout` of this mesh. That makes the 6 seconds.
3. The flow log has the reason: SYN packets from `orders` to `payments` with `Policy denied DROPPED`. The policy admits Pods with the label `app: order`, and the Pods carry `app: orders`.
4. One word in the selector repairs the shop.

The list of all dropped sources shows a second victim that no customer will ever report: Prometheus. The policy also closed port 15090, where it scrapes the proxy beside `payments`. The shop would be fine again, and the metrics of `payments` would stay empty without a word. The second part of the patch opens that port for Prometheus only.

The function restarts `payments` after it creates the policy. In a trial run without the restart, the first request still succeeded over a connection that was already open, and the next one hung for 30 seconds. Remember this when a policy change seems to have no effect, or a strange one.

</details>

Check your repair, or the solution, with this block. It changes nothing:

```bash
obslab_wait 60 obslab_call shop.ckne.test --fail
obslab -n shop get networkpolicy payments-in -o name
obslab -n outside exec client -- curl -s --max-time 4 http://payments.shop:8080/ || echo "outsider: curl exit $?"
obslab_wait 90 obslab_prom 'count(up{job="istio-proxies"} == 1) == 4'
```

Expected results: the shop answers `HTTP 200`, the policy still exists, a Pod from another namespace gets no connection to `payments` (`curl` exit 28), and all four proxies answer Prometheus again. If the last line gives up, look at the list of dropped sources once more.

Now read the function `obslab_fault` from Task 4. Would you have found the five faults faster by reading configuration? In a cluster with five hundred objects, would you still?

Before you clean up, record what ran:

```bash
obslab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
obslab_helm list -A
```

Expected results: the images of Cilium, Istio, Prometheus, node exporter, Jaeger, `python`, `agnhost` and `netshoot`. An image that is pinned by digest is listed by its digest, without a tag. The last line shows the Cilium release with the version from this module's snapshot.

### Prediction and Transfer Cards

Use these cards to practise the tracing and auditing outcomes on cases the tasks did not run. Decide what you would expect, and the next step, before you open each answer.

**Card A.** In the shop, about one request in ten takes two seconds longer than the others, and all of them succeed. In the trace of a slow one, the `client` span from `orders` to `payments` lasts 2020 ms. The `server` span of `payments` inside it lasts 8 ms and starts at +2008 ms. Nobody has configured a fault. `payments` has several Pods, and the mesh runs with the lab's settings, `connectTimeout: 2s` among them.

<details>
<summary>Check your diagnosis</summary>

The time lies between the proxies, before the called side sees the request. Two seconds is exactly the connect timeout. The proxy beside `orders` picked a Pod that did not accept the connection, waited for two seconds, and then tried another Pod, which answered at once. Istio retries failed connections by default, so the caller never saw an error. Only a share of the requests is slow because only one of several endpoints is bad. Next, look for that endpoint: list the EndpointSlice of `payments`, and ask the flow log for dropped or unanswered connections from `orders` to each address in it. A healthy average over all Pods would have hidden this fault, and so would an alert on errors.

</details>

**Card B.** A cluster runs NodeLocal DNSCache, a DNS cache on every node. The NXDOMAIN share in CoreDNS rises from 10% to 60%. You add `log` with `class denial` to the Corefile, as in Task 10. Thousands of lines for the same missing name arrive, and all of them come from three addresses. No Pod has these addresses in `kubectl get pods -A -o wide`, except Pods in the host network.

<details>
<summary>Check who asked</summary>

The three addresses are nodes. The cache on each node asks CoreDNS on behalf of all Pods there, so CoreDNS sees the cache as its client and the real client is hidden behind it. The log still gives you two facts: the name, and the nodes from which it is requested. Continue one step closer to the client. Enable the same `log` plugin in the cache's own configuration, or read the DNS flows of the Pods on these nodes in Hubble. The general rule: an audit log names the last hop before it, and every proxy, cache or address translation on the way replaces the client.

</details>

### Success Criteria

- [ ] Showed that every monitoring target answers before trusting a query, and found one faulty name and one blocked client from metrics alone.
- [ ] Told three delays apart by comparing two reporters, and confirmed each one with a trace found through an access log line.
- [ ] Explained a gap in a trace with flow evidence.
- [ ] Found the service that lost the trace context, and joined the trace again.
- [ ] Produced and explained the flags `NR`, `UH`, `UT` and `DC`, and matched one request in the logs of two proxies.
- [ ] Named a client that was refused by a network policy and one that was refused by the mesh, each with the log of the layer that decided.
- [ ] Traced a missing DNS name back to the Pod that asks for it.
- [ ] Tried a stricter policy in audit mode, found the client that it had forgotten, and enforced the corrected policy without breaking anybody.
- [ ] Diagnosed and repaired a fault without being told its layer, and found its second victim.

### Cleanup

Remove only what this exercise created: this run's kind cluster, which also removes every object inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `OBSLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `OBSLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
obslab_cleanup() {
  local clusters daemon recorded extra
  [[ ${OBSLAB_CREATED:-} == true && -n ${OBSLAB_CLUSTER:-} && -d ${OBSLAB_DIR:-} && -n ${OBSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $OBSLAB_DIR =~ ^/tmp/ckne-obslab\.[[:alnum:]]{8}$ ||
    $OBSLAB_CLUSTER != "ckne-obslab-$(printf %s "${OBSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$OBSLAB_DIR and $OBSLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$OBSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$OBSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $OBSLAB_DIR/docker-id is missing or differs from OBSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run obslab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$OBSLAB_CLUSTER" --kubeconfig "$OBSLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $OBSLAB_DIR until deletion of $OBSLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$OBSLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $OBSLAB_CLUSTER; run obslab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$OBSLAB_DIR/cache" "$OBSLAB_DIR/helm" "$OBSLAB_DIR/files" && rm -f -- "$OBSLAB_DIR/kubeconfig" && if ! extra=$(find "$OBSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $OBSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$OBSLAB_DIR/docker-id" && rmdir -- "$OBSLAB_DIR" || { printf '%s\n' "$recorded" > "$OBSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $OBSLAB_CLUSTER and $OBSLAB_DIR."
  unset OBSLAB_CREATED OBSLAB_CLUSTER OBSLAB_DIR OBSLAB_DOCKER_ID OBSLAB_CP OBSLAB_WORKER OBSLAB_TRACE \
    OBSLAB_ASKER OBSLAB_AGENT OBSLAB_SINCE obslab_minor obslab_helm_version obslab_missing obslab_tool obslab_name
  unset -f $(compgen -A function | grep '^obslab')
}
if ! obslab_cleanup; then
  echo "obslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-obslab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$OBSLAB_DIR/kubeconfig" "$OBSLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `OBSLAB_DIR=...`, `OBSLAB_CLUSTER=...` and `OBSLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-obslab.*` shows run directories, and each cluster name is `ckne-obslab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `OBSLAB_DOCKER_ID=$(<"$OBSLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `OBSLAB_DIR` and `OBSLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `OBSLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-22. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-3.2-network-obs-audit.json`, checks the main results on every run.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — Domain 5, Observability, 15%, and its three competencies.
- [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites and the Quick Reference box. [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment and the example tools.
- [Cilium: Monitoring & Metrics](https://docs.cilium.io/en/stable/observability/metrics/) — the Hubble metrics `dns`, `drop` and `flow` with their labels, the context options, and `cilium_bpf_map_pressure`. [Layer 7 protocol visibility](https://docs.cilium.io/en/stable/observability/visibility/) — DNS and HTTP details only for traffic that a policy with layer 7 rules selects, and no redaction by default.
- [Cilium: Inspecting network flows with the CLI](https://docs.cilium.io/en/stable/observability/hubble/hubble-cli/) — verdict filters. [Hubble internals](https://docs.cilium.io/en/stable/internals/hubble/) — Relay and the ring buffer. [Hubble exporter](https://docs.cilium.io/en/stable/observability/hubble/configuration/export/) — flows written to a file, filters and rotation. [Helm reference](https://docs.cilium.io/en/stable/helm-reference/) — `hubble.eventBufferCapacity`, 4095 by default, and `hubble.redact`.
- [Cilium: Creating policies from verdicts](https://docs.cilium.io/en/stable/security/policy-creation/) — policy audit mode for an endpoint or the whole agent, layers 3 and 4 only, no enforcement while it is on, the reset by an agent restart, and the outputs `AUDITED` and `DENIED`.
- [Cilium: Tuning guide](https://docs.cilium.io/en/stable/operations/performance/tuning/) — eBPF host routing bypasses iptables.
- [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Istio: Distributed tracing overview](https://istio.io/latest/docs/tasks/observability/distributed-tracing/overview/) — the headers an application must forward. [Jaeger task](https://istio.io/latest/docs/tasks/observability/distributed-tracing/jaeger/) — the OpenTelemetry provider for Jaeger. [Telemetry API for tracing](https://istio.io/latest/docs/tasks/observability/distributed-tracing/telemetry-api/) — `randomSamplingPercentage`, with a default of 1%. [Telemetry reference](https://istio.io/latest/docs/reference/config/telemetry/) — `randomSamplingPercentage` applies when no decision has been made (this page gives its default as 0%), and access log filters.
- [Istio: Envoy access logs](https://istio.io/latest/docs/tasks/observability/logs/access-log/) — the default format, and one request in the logs of both proxies. [Global mesh options](https://istio.io/latest/docs/reference/config/istio.mesh.v1alpha1/) — `extensionProviders`, `envoyFileAccessLog` and `connectTimeout`. [Standard metrics](https://istio.io/latest/docs/reference/config/metrics/) — `istio_requests_total`, `istio_request_duration_milliseconds` and the `reporter` label. [Prometheus integration](https://istio.io/latest/docs/ops/integrations/prometheus/) — scraping the sidecars. [Traffic Management Problems](https://istio.io/latest/docs/ops/common-problems/network-issues/) — the flags `NR`, `UO` and `UF`. [Global mesh options](https://istio.io/latest/docs/reference/config/istio.mesh.v1alpha1/#MeshConfig) — two retries by default for failed connections.
- [Istio: Fault injection](https://istio.io/latest/docs/tasks/traffic-management/fault-injection/) — the delay in Task 5. [Request timeouts for the Gateway API](https://gateway-api.sigs.k8s.io/guides/http-timeouts/) — `timeouts.request` in an `HTTPRoute`. [Supported releases](https://istio.io/latest/docs/releases/supported-releases/) — Kubernetes versions for the snapshot.
- [Envoy: Substitution formatters](https://www.envoyproxy.io/docs/envoy/latest/configuration/advanced/substitution_formatter) — `%RESPONSE_FLAGS%` with the meaning of each flag, `%RESPONSE_CODE_DETAILS%`, `%DOWNSTREAM_PEER_URI_SAN%` and `%TRACE_ID%`. [Tracing](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/observability/tracing) — context that the services must propagate.
- [Envoy: Router filter](https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/router_filter) — `x-envoy-upstream-service-time`, the time spent by the upstream host and on the network to it.
- [Envoy source: `histogram_impl.cc`](https://github.com/envoyproxy/envoy/blob/main/source/common/stats/histogram_impl.cc) and [libcircllhist: `circllhist.h`](https://github.com/openhistogram/libcircllhist/blob/master/src/circllhist.h) — a bucket's count includes the whole step that contains its bound.
- [W3C Trace Context](https://www.w3.org/TR/trace-context/) — the fields of `traceparent` and the sampled flag. [Jaeger: APIs](https://www.jaegertracing.io/docs/latest/architecture/apis/) — the ports, and the internal JSON API that the lab reads.
- [Prometheus: Histograms and summaries](https://prometheus.io/docs/practices/histograms/) — interpolation inside a bucket, and why quantiles must not be averaged. [Prometheus: query functions](https://prometheus.io/docs/prometheus/latest/querying/functions/#histogram_quantile) — `NaN` for a histogram without observations. [node exporter](https://github.com/prometheus/node_exporter/blob/v1.13.1/README.md) — the `conntrack`, `netstat` and `netdev` collectors. [Its conntrack collector](https://github.com/prometheus/node_exporter/blob/v1.13.1/collector/conntrack_linux.go) — packets dropped because a new entry could not be allocated.
- [CoreDNS: metrics plugin](https://coredns.io/plugins/metrics/) — the metric names and labels. [CoreDNS: log plugin](https://coredns.io/plugins/log/) — the classes, the line format and the cost of query logging.
- [Kubernetes: Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — policies are additive. [Kubernetes: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — search domains, `ndots`, `dnsPolicy` and `dnsConfig`. [Kubernetes: NodeLocal DNSCache](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/) — a cache on each node that queries CoreDNS for its Pods. [Kubernetes: Access Services running on clusters](https://kubernetes.io/docs/tasks/access-application-cluster/access-cluster-services/) — reaching a Service through the API server's proxy. [Kubernetes: Auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/) — what the API server's audit log records.
- Linux man pages: [`resolv.conf(5)`](https://man7.org/linux/man-pages/man5/resolv.conf.5.html) — servers tried in order, and `timeout`; [`network_namespaces(7)`](https://man7.org/linux/man-pages/man7/network_namespaces.7.html) — `/proc/net` per namespace; [`iptables-extensions(8)`](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html) — `LOG` as a non-terminating target, and `limit`. [Kernel: nf_conntrack variables](https://www.kernel.org/doc/html/latest/networking/nf_conntrack-sysctl.html) — the count and the maximum. [nftables wiki: Logging traffic](https://wiki.nftables.org/wiki-nftables/index.php/Logging_traffic) — `log prefix`.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins.

## Next Module

[Module 3.3: CKNE Full Mock Exam](/k8s/ckne/part3-security-observability-mock/module-3.3-full-mock-exam/) is a timed rehearsal of the whole exam, with tasks from all five domains.
