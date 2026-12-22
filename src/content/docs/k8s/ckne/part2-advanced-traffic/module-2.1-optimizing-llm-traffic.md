---
title: "Module 2.1: Optimizing LLM Traffic on Kubernetes"
slug: k8s/ckne/part2-advanced-traffic/module-2.1-optimizing-llm-traffic
sidebar:
  order: 31
---
> **Complexity**: `[COMPLEX]` - Gateway API routing that reacts to what model servers report
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 60 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), [CKA 3.5: Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) and Helm basics from [CKA 1.3](/k8s/cka/part1-cluster-architecture/module-1.3-helm/). For background on the model servers themselves, see [Serving LLMs at Scale](/platform/disciplines/data-ai/ai-infrastructure/module-1.5-llm-serving/) and [vLLM](/platform/toolkits/data-ai-platforms/ml-platforms/module-9.4-vllm/); you do not need a GPU or either lesson's lab here.
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-20; if the exam moves to a newer minor before the lab does, the lab still runs 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Evaluate** whether a workload needs inference-aware routing or is served well enough by an ordinary Service, from the shape of its requests and the state its servers hold.
- **Configure** an `HTTPRoute` that sends traffic to an `InferencePool` with an Endpoint Picker, and **verify** from the status of both objects that every reference resolved.
- **Predict** which model server an Endpoint Picker chooses from the queue depth, KV-cache use and prefix match each one offers, and **explain** the choice from its logged scores.
- **Design** request timeouts, idle timeouts, retries, priorities and tenant limits for streamed and non-streamed LLM responses, and state what each one does not protect.
- **Troubleshoot** a failing inference route from four pieces of evidence: the object conditions, the response, the gateway's access log and the Endpoint Picker's log.

---

## Why This Module Matters

"Optimizing LLM Traffic" is the first competency in the CKNE's Advanced Traffic Management domain, which is 20% of the exam. The other competencies in that domain move packets between networks and clusters. This one asks a different question: when several identical-looking Pods can all answer a request, which one *should* answer it?

For a typical web service that question hardly matters. Requests are short and similar, so spreading them evenly keeps every replica about equally busy. LLM requests break that assumption. The Kubernetes project's own introduction to the subject describes LLM inference sessions as "often long-running, resource-intensive, and partially stateful". One request may hold a server for a fraction of a second and the next for a minute, and a server that has already processed the start of your prompt can answer faster than one that has not.

Hypothetical scenario: a team runs four replicas of a chat model behind a Service. Dashboards show requests spread evenly, 25% each. Users still complain that some answers take twenty seconds to start. One replica received three very long prompts in a row and has a queue; the other three have room. Nothing is broken in the Service, the DNS or the Pod network. The load balancer is doing exactly what it was asked to do, with no information about the thing that matters. This module teaches you to give it that information, and to find the fault when the extra machinery fails.

---

## Exam Knowledge and Lab Scaffolding

The curriculum names the competency in three words and names no product. The Linux Foundation lists Istio, Envoy and Gateway API among the tools that may feature in the exam, and adds that "you will NOT be tested on deep, tool-specific knowledge unless it is referenced in the domains and competencies". So learn the model and the API objects well, and treat the rest of the lab's stack as one way to run them:

| You will see | What it is | How to treat it |
|---|---|---|
| `Gateway`, `HTTPRoute`, its `backendRefs`, `timeouts` and status conditions | Gateway API, a named exam tool | Exam knowledge: write and troubleshoot these without help |
| `InferencePool`, its `selector`, `targetPorts` and `endpointPickerRef` | The stable API of the Gateway API Inference Extension | The most durable part of this topic: know the shape and what each field does |
| Queue depth, KV-cache use, prefix affinity, streaming timeouts, retry safety | Concepts that hold for any gateway | Be able to reason about them |
| Envoy Gateway with Envoy AI Gateway (now Agent Router), the llm-d Endpoint Picker, their Helm values and log formats | Illustrative tooling: one tested combination | Do not memorize it. Another cluster may run Istio or another gateway |
| `llm-d-inference-sim` Pods and their `/admin/config` endpoint | A simulator, so the lab needs no GPU and no model | Lab scaffolding only |
| The `llmlab` helpers, the `x-lab-backend` header | Wrappers and a switch for comparisons | Lab scaffolding only |

**Use the allowed documentation well.** The CKNE allows `kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs` and the task's Quick Reference box. The Inference Extension's own site is not on that list. Two allowed pages cover it, and they differ in value:

- The Istio task [Kubernetes Gateway API Inference Extension](https://istio.io/latest/docs/tasks/traffic-management/ingress/gateway-api-inference-extension/) has complete, copyable manifests for an `InferencePool`, an Endpoint Picker and the `HTTPRoute` that uses them.
- The Kubernetes blog post [Introducing Gateway API Inference Extension](https://kubernetes.io/blog/2025/06/05/introducing-gateway-api-inference-extension/) explains the idea well, but it dates from June 2025 and describes an `InferenceModel` resource that is not in the project's current API overview. Do not copy that object from it.

On any cluster, `kubectl api-resources | grep -i inference` and `kubectl explain inferencepool.spec` tell you which of these objects exist and which version is served. Trust them over any page, including this one.

---

## Why LLM Traffic Breaks Ordinary Load Balancing

### One request, two phases

A model server handles a generation request in two phases with opposite costs. **Prefill** processes the whole prompt and produces the first token. **Decode** then produces the rest of the answer, one step at a time. The vLLM documentation calls prefill compute-bound and decode memory-bound.

```text
  client sends prompt
        |
        v
  +-----------+----------------------+--------------------------------------+
  |  waiting  |  prefill             |  decode                              |
  |  (queue)  |  read whole prompt   |  token  token  token  token  ... end |
  +-----------+----------------------+--------------------------------------+
  |<-- time to first token (TTFT) -->|<-- time per output token (TPOT) ---->|
     grows with queue and prompt        repeats for every token generated
```

Two measurements follow from this picture. **Time to first token** (TTFT) is what a chat user feels as "it is thinking"; a queue adds to it directly. **Time per output token** (TPOT) is how fast the words then appear. The total depends on how long the answer turns out to be, which nobody knows when the request arrives, including the load balancer.

### The state that makes replicas unequal

During generation, the server keeps intermediate results (the attention keys and values) for every token it has seen in the **key-value (KV) cache**, in GPU memory. That memory is finite, and it couples requests together: vLLM's documentation explains that when there is not enough KV-cache space, the server preempts requests and later recomputes them, which hurts end-to-end latency. A replica with a nearly full cache is therefore a poor choice even when it is answering few requests.

The same cache can also make a replica a *better* choice. With **prefix caching**, a server that has already processed the beginning of a prompt reuses those cached blocks for a new request that starts the same way, and skips that part of prefill. Chat applications produce such requests constantly: every call may carry the same long system prompt, and every turn of a conversation repeats the previous turns.

So three facts about a replica matter, and a Service knows none of them:

| Signal | vLLM metric | What it tells the router |
|---|---|---|
| Queue depth | `vllm:num_requests_waiting` | Requests already waiting here; a new one waits behind them |
| KV-cache use | `vllm:kv_cache_usage_perc` (a fraction from 0 to 1) | How close this server is to preempting work |
| Prefix match | Not one gauge; the router tracks or is told which prefixes each server has seen | How much of this prompt's prefill this server could skip |

### What ordinary balancers see

kube-proxy chooses a backend for each new *connection*. A client that keeps one HTTP connection open sends all its requests to the same Pod, however busy that Pod becomes. A layer-7 gateway improves on that by choosing for each *request*. Many can also count the requests they have in flight to each backend and prefer a lower count; that policy, least request, is Envoy Gateway's default. (With many backends, Envoy compares a small random sample of them, two by default, and not the whole list.)

Counting requests is still only a guess about load. Two requests in flight may be two one-line questions or two hundred-page summaries. A gateway replica also counts only its own requests, not those another gateway replica sent to the same Pod. Neither count says anything about cache memory or shared prefixes.

> **Pause and predict:** a gateway uses least request in front of two replicas, and compares both. Replica A has one request in flight: a 60,000-token document to summarize. Replica B has three in flight: short chat turns that are nearly finished. Where does the next request go, and is that a good choice?

<details>
<summary>Reveal the answer</summary>

To replica A, because one is fewer than three. It is probably the worse choice: A is busy with a long prefill and holds a large share of its KV cache, while B is about to be free. The policy worked as designed. Its input, a request count, does not describe the work.

</details>

### When you do not need any of this

Inference-aware routing adds a component to the path of every request. Do not add it by reflex. With a single replica there is nothing to choose. With short, similar requests (many embedding or classification calls look like this) and spare capacity, a Service or a plain `HTTPRoute` is easier to run and easier to debug. The case for an Endpoint Picker grows with the number of replicas, with how much request sizes vary, with how often prompts share long prefixes, and with how close to full the servers run. The Kubernetes blog's own benchmark points the same way: throughput was about the same as a standard Service, and the latency advantage appeared at higher request rates, as GPU memory approached saturation.

---

## Inference-Aware Routing with the Gateway API

### The pieces and who owns them

The Gateway API Inference Extension keeps the `Gateway` and `HTTPRoute` you know and changes what the route points at. Instead of a Service, the `backendRef` names an `InferencePool`: a set of model-server Pods plus a reference to an **Endpoint Picker** (EPP), the component that chooses among them.

```text
                 1. POST /v1/chat/completions
     client ----------------------------------> +-------------------------+
                                                |  Gateway proxy (Envoy)  |
       HTTPRoute: /v1/ -> InferencePool ------> |                         |
                                                +-------------------------+
                                                  |  ^               |
                   2. "which endpoint?" (ext_proc)|  | 3. "sim-1"    | 4. request goes
                                                  v  |               |    straight to
                                                +----------------+   |    that Pod
       InferencePool.endpointPickerRef -------> | Endpoint Picker|   |
                                                +----------------+   |
                                                  ^  scrapes         |
                                                  |  /metrics        v
                                     +------------+------+   +-------------------+
       InferencePool.selector -----> | sim-0  waiting 40 |   | sim-1  waiting 0  |
                                     +-------------------+   +-------------------+
```

Follow the numbers. The proxy matches the route as usual. Because the backend is a pool, it asks the EPP which endpoint to use, over Envoy's external processing protocol (`ext_proc`). The EPP already holds recent metrics for each Pod, so it scores them and answers with an address. The proxy then opens its own connection to that Pod. The EPP does not stand between the proxy and the model server, but it is close to the traffic: the proxy sends it every request, including the prompt, because matching a prefix needs the text. In the lab's gateway the response passes through the EPP as well. That is why its failure matters so much later in this module, and why it deserves the same care with private prompts as the gateway itself.

### Reading an InferencePool

This is the pool the lab creates, with the fields that matter:

```yaml
apiVersion: inference.networking.k8s.io/v1
kind: InferencePool
metadata:
  name: sim-pool
  namespace: llm-lab
spec:
  selector:              # which Pods are members: same namespace, by label
    matchLabels:
      app: sim
  targetPorts:           # the port on those Pods, not a Service port
  - number: 8000
  endpointPickerRef:     # who chooses: a Service in front of the EPP
    name: sim-pool-epp
    port:
      number: 9002       # the EPP Service's port
    failureMode: FailOpen
```

It looks like a Service because it does the same first job, selecting Pods by label. The differences decide how you configure and debug it:

| Question | Service | InferencePool |
|---|---|---|
| Does it have a cluster IP and a DNS name? | Usually | No. It exists only as a route backend, so a Pod cannot `curl` it |
| Who picks the endpoint? | kube-proxy, its replacement, or the gateway's balancing policy | The Endpoint Picker it references |
| What does the picker know? | Which endpoints are ready; at best, request counts | What the model servers report, and the request itself |
| Which port do you name? | The Service port, mapped to `targetPort` | The Pod's port, in `targetPorts` |
| What does its status tell you? | EndpointSlices show which endpoints are ready | `status.parents` shows only whether each Gateway accepted the pool and resolved its picker reference, not whether anything is healthy |

`failureMode` states what the gateway should do when the EPP is, in the API reference's word, "non-responsive". `FailOpen` means the gateway forwards the request to an endpoint of its own choosing. `FailClose`, the default when the field is unset, means it drops the request. Read that as the API's *intent*, and test it on your own gateway before you rely on it.

### Pointing a route at the pool

The route is an ordinary `HTTPRoute`. Only the `backendRef` changes, and because it is not the default kind, it must name its group and kind:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: llm-route
  namespace: llm-lab
spec:
  parentRefs:
  - name: inference-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /v1/
    backendRefs:
    - group: inference.networking.k8s.io   # omit these two and the route
      kind: InferencePool                  # looks for a Service named sim-pool
      name: sim-pool
    timeouts:
      request: 60s
```

The Gateway API leaves support for custom backend kinds to each implementation, so installing the `InferencePool` CRD is not enough. The gateway's controller must understand the kind and be allowed to read it. Istio has the support built in behind a setting. Envoy Gateway, in the lab, gets it from a second controller that extends it. If you install only the CRD, the API server accepts the pool and nothing routes to it.

**Prove resolution before you send traffic.** Two objects report it, and you need both:

```bash
kubectl -n llm-lab get httproute llm-route \
  -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
kubectl -n llm-lab get inferencepool sim-pool \
  -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

On the route, `ResolvedRefs=True` says that the backend it names exists and is a kind this gateway supports. On the pool, `Accepted=True` says that a Gateway has taken the pool on, and `ResolvedRefs=True` says that the EPP reference resolved. A pool whose `status` is empty has no parent: no route points at it, or no controller is watching. None of these conditions says that the EPP is *running* or that the selector matches any Pod. Keep that gap in mind for the troubleshooting section.

---

## How an Endpoint Picker Chooses

### Filter, score, pick

An EPP turns the reported state into one address in three steps. **Filters** remove endpoints that should not be used at all. **Scorers** each give every remaining endpoint a value from 0 to 1, and each value is multiplied by a weight. The **picker** takes the highest total. The names and defaults below belong to the llm-d Endpoint Picker in the lab, but filter, score, pick is the part to remember.

| Step in the lab's configuration | Rule | Weight |
|---|---|---:|
| Filter: `utilization-detector` | Keep endpoints with fewer than 5 waiting requests **and** KV-cache use below 0.8. If that removes everyone, ignore the filter | - |
| Score: `queue-scorer` | Compare queues with each other: the shortest gets 1, the longest gets 0, equal queues all get 1 | 2 |
| Score: `kv-cache-utilization-scorer` | 1 minus KV-cache use | 2 |
| Score: `prefix-cache-scorer` | Share of the prompt this endpoint has probably cached. The picker cuts the prompt into fixed-size blocks and counts how many match from the start | 3 |
| Pick: highest total | Endpoints with the same total take turns | - |

### A worked example

Both replicas are idle, each reports KV-cache use of 0.05, and the prompt is new to both. Each scores `2 x 1 + 2 x 0.95 + 3 x 0 = 3.9`. The totals tie, so requests alternate.

Now both are working. sim-0 reports 1 waiting request and KV-cache use of 0.20. sim-1 reports 4 waiting and 0.60:

- sim-0: the shortest queue, so `2 x 1 + 2 x 0.80 + 0 = 3.6`
- sim-1: the longest queue, so `2 x 0 + 2 x 0.40 + 0 = 0.8`

sim-0 gets the request. The two scorers behave differently. The queue scorer compares endpoints *with each other*, so between two endpoints the longer queue always loses the full weight of 2, whatever the difference. The KV-cache scorer uses the value itself, so its effect is gradual.

> **Pause and predict:** complete the next one yourself. sim-0 reports 0 waiting and KV-cache use of 0.70. sim-1 reports 4 waiting and 0.75. The prompt is new to both. Does the filter remove anyone, what are the two totals, and which Pod wins?

<details>
<summary>Reveal the answer</summary>

The filter keeps both: 0 and 4 are fewer than 5, and 0.70 and 0.75 are below 0.8. sim-0 scores `2 x 1 + 2 x 0.30 = 2.6`. sim-1 scores `2 x 0 + 2 x 0.25 = 0.5`. sim-0 wins every request, although its cache is nearly as full as sim-1's.

</details>

### Affinity pulls against balance

The prefix scorer rewards sending a request where its prefix already is, which concentrates traffic. The other two scorers spread it. Their weights settle the argument, and the lab makes you calculate the point where it flips.

That tension is a design choice, not a detail. Weight affinity too low, and every replica repeats the same prefill for the same system prompt. Weight it too high, and one popular prompt turns one replica into a hot spot while others idle. The filter is the safety limit: past its thresholds, affinity cannot win at all unless every other endpoint is past them too.

### The information is always slightly old

An EPP acts on what it last scraped. A burst that arrives between two scrapes all sees the same numbers and can all be sent to the same "idle" Pod. The llm-d documentation describes this as a thundering herd. It also explains why missing data matters: this EPP's filter drops endpoints whose metrics are stale. Metrics are an input to routing here, not just something for dashboards.

The picker also reacts only to the signals its configuration names. A model server publishes dozens of metrics, and this profile scores two of them plus the prefix estimate.

---

## Streaming, Timeouts and Retries

### Two shapes of the same answer

An LLM client chooses how to receive its answer. Without streaming, the server sends nothing until the last token exists, then the whole body at once. With `"stream": true`, it sends each piece as a server-sent event (SSE) as soon as it is ready, ending with `data: [DONE]`. The generation takes equally long either way. What differs is what the proxy sees while it waits: silence, or a steady trickle of bytes.

That difference decides which timeout can hurt you:

| Timeout | Question it asks | Streamed answer | Non-streamed answer |
|---|---|---|---|
| Request timeout (`HTTPRoute` `timeouts.request`) | Has the *whole* response finished in time? | Cut off in the middle if it runs longer than the limit, however healthy | Fails if generation is longer than the limit |
| Stream idle timeout (an implementation setting) | Have *any* bytes moved recently? | Survives while tokens keep arriving, if the limit is longer than the wait for the *first* token | Fails if generation is longer than the limit, because it is silent |
| Connection idle timeout (an implementation setting) | Has this connection been without *any request*? | Does not apply during a request | Does not apply during a request |

The lab runs the first two timeouts. It does not run the connection idle timeout, so read that row as reasoning from the documentation.

Envoy's own guidance follows from the table: its route timeout covers the whole response and defaults to 15 seconds, so for streaming responses set it to 0 or long enough, and use the idle timeout instead. Gateway API spells "no request timeout" as `request: "0s"`, and says that the behaviour of an *unset* timeout depends on the implementation. Set it deliberately on every LLM route, and set the idle limit deliberately too, because its default also varies. Envoy's own is 5 minutes, which can cut a long silent answer. Envoy Gateway v1.10 replaces that on a route with a request timeout: with one hour (or the request timeout, if longer), and with *no* idle limit at all when the request timeout is `"0s"`. <!-- exam-version-literal: example 1.10 -->

A streamed response that hits the request timeout fails in a way that is easy to miss. The status line, `200`, was sent with the first token. When the proxy later cuts the stream, it cannot change that status. The client sees a `200`, part of an answer and a broken transfer. A dashboard that counts status codes counts a success. Look for the missing `[DONE]`, the client's transfer error, or the `UT` (upstream request timeout) flag in Envoy's access log.

> **Pause and predict:** you set the request timeout to `"0s"` and the stream idle timeout to 60 seconds. A client sends a non-streamed request whose answer takes 90 seconds to generate. What happens, and what are the two ways to fix it?

<details>
<summary>Reveal the answer</summary>

It fails after about 60 seconds. The server is working, but no byte moves until the answer is complete, so the stream looks idle. Either raise the idle timeout above the longest silent generation you accept, or have the client stream, which keeps bytes moving. Streaming is usually the better fix, because the idle timeout can then be much shorter and still catch servers that really are stuck. It cannot be arbitrarily short: a stream is silent too until its first token, so the limit must exceed the longest queue and prefill you accept.

</details>

### Retries: when is it safe to ask again?

A generation request is a `POST`, which HTTP does not define as idempotent. RFC 9110 is strict about that: "A proxy MUST NOT automatically retry non-idempotent requests." There is a practical cost as well. A retry after the server has started repeats the most expensive work in your cluster, at the moment the cluster is least able to afford it, and may bill the user twice or produce a second, different answer.

Work out where the first attempt stopped:

| Where it failed | Did any server start generating? | Retry? |
|---|---|---|
| The connection to the Pod was refused | No | Reasonable: nothing ran |
| Rejected before dispatch, such as a `429` from the picker or a rate limit | No | By the client, later, with backoff. An immediate retry adds to the overload |
| Timed out with no first byte | Unknown, probably yes | Risky: the first attempt may still be running |
| Broke after tokens arrived | Yes | Not by the proxy: part of the answer was already delivered. The application decides |

Envoy Gateway does not retry unless you configure it. When you do, its default conditions include any `503` as well as connection failures, so for generation routes name the conditions explicitly and keep them to failures that happen before the request is sent. A per-attempt timeout does not rescue a stream either: in Envoy, it applies only until the response starts.

The lab configures no retries, so the retry advice here is reasoning from the HTTP standard and the gateway's documentation. Tasks 6 and 7 do show some of the failures themselves: a cut stream, a `504` and both kinds of `429`.

---

## Protecting the Pool: Priority and Tenant Limits

Routing chooses the best Pod. When every Pod is overloaded, the best choice is still bad, and something has to be refused. Two controls do that, and they answer different questions.

### Priority: whose request goes first?

The llm-d project defines an `InferenceObjective`, which gives a class of requests a priority within a pool. A request names its objective in the `x-llm-d-inference-objective` header, and an unnamed request has priority 0. In the lab's configuration, a request with *negative* priority is **sheddable**: when the pool is saturated, the EPP rejects it with a `429` and a reason header instead of sending it on. Requests at 0 or above are never rejected this way.

"The pool is saturated" has a precise and slightly surprising meaning here. For each endpoint the EPP takes the larger of `waiting / 5` and `KV-cache use / 0.8`, and then *averages* across the pool. At 1 or more, the pool counts as saturated. The lab asks you to predict what that average does when one Pod is swamped and the other is idle.

Two limits to state in any design review:

- **The header is a claim.** Any client that can reach the Gateway can name the `chat` objective. **Lesson advice.** Decide the objective from an authenticated identity in a component that runs before the picker, and test that a client cannot override it.
- **The API is young.** `InferenceObjective` was removed from the Gateway API Inference Extension in v1.6.0 and now belongs to llm-d. The idea of priority under saturation is durable; this object's group and version are not.

### Tenant limits: how much may one caller use?

A rate limit protects one tenant from another regardless of how busy the pool is. The lab applies the simplest kind, a **local request limit**: three requests an hour for the tenant `free`. "Local" means that each Envoy replica counts for itself, so with two proxy replicas the tenant gets up to six. "Request" means that a one-line question and a hundred-page summary cost the same.

For LLM traffic you usually want to limit **tokens**, and that changes the mechanics. The gateway must read the token usage from the response body, and must keep the count in a shared store so that every proxy sees it. In the lab's gateway family that takes its own route type (`AIGatewayRoute`) and a Redis-backed global limit. Usage is known only when the response ends, so the limit is charged *afterwards*: a request that starts within budget is allowed to finish over it, and the next one is refused. The lab does not run a token limit; know that the overshoot is by design, and size budgets for it.

| | Priority shedding | Request limit | Token limit |
|---|---|---|---|
| Triggers when | The pool is saturated | A tenant has sent too many requests | A tenant has used too many tokens |
| Protects | Important traffic from unimportant traffic | Tenants from each other, roughly | Tenants from each other, by real cost |
| Blind to | Who is asking | How big each request is | The cost of the request it is admitting |
| Extra parts | The EPP you already have | None, or a shared store for a global count | A shared store and response parsing |

---

## Troubleshooting an Inference Route

An inference route has one more moving part than a normal one, and the most common mistake is to debug the model server first. Work from the outside in, and stop at the first piece of evidence that disagrees with what you expect:

```text
  1. Conditions      Is the route resolved? Is the pool accepted and resolved?
        |  all True
        v
  2. Response        Which status? Which headers? Did a Pod name itself?
        |  no Pod answered
        v
  3. Access log      Did the proxy choose an upstream? What are the details and flags?
        |  the picker refused, or never answered
        v
  4. Picker          Is the EPP Pod running? What does its log say it saw?
        |  it saw no endpoints, or odd metrics
        v
  5. Model servers   Do the pool's labels match? Does /metrics answer on the target port?
```

The table lists what the lab's gateway and picker return for each fault. The exact codes belong to this implementation. The method, separating "who refused this, and at which step", works on any of them.

| Response | Conditions | Other evidence | Fault |
|---|---|---|---|
| `500` | Route `ResolvedRefs=False`, `BackendNotFound` | Access log: `direct_response`, no upstream | The route names a pool that does not exist |
| `500` | All `True` | Access log: `ext_proc_error...`, no upstream; no EPP Pod | The Endpoint Picker is down |
| `503`, `rejected-no-endpoints` | All `True` | EPP log: failed to find endpoint candidates | The pool's selector matches no usable Pod |
| `429`, `rejected-saturated` | All `True` | An `InferenceObjective` with negative priority | Priority shedding, working as designed |
| `429`, no reason header | All `True` | A rate-limit policy on the route | A tenant limit, working as designed |
| `504`, or a `200` that breaks off | All `True` | Access log: a timeout in the details | A timeout shorter than the generation |

Look at the second row again. Every condition is `True` and every request fails. Conditions describe whether references *resolve*: the EPP's Service exists, so the reference is fine, even with no Pod behind it. Status that is all green is where this investigation starts, not where it ends.

---

## Patterns, Anti-Patterns and a Decision Guide

### Patterns that hold up

- **Treat the Endpoint Picker as part of the data path.** It is consulted on every request, so give it the replicas, disruption budget, resource requests and alerts you give the gateway. Know its replica mode too. For the lab's picker, standby replicas add failover but no throughput, and active-active replicas each learn prefixes only from their own traffic unless you configure state sharing.
- **Test the failure mode.** Scale the EPP to zero in a staging cluster and send traffic. The answer to "do we fail open?" is what you observe, not what the field says.
- **One pool for each interchangeable set.** Pool members should share the same base model, server and accelerator type. A picker that compares queue depth between different GPUs compares numbers that do not mean the same thing.
- **Keep a plain route for comparison.** The lab's Service-backed route shows whether a problem is in the model servers or in the inference path. A restricted route like it is just as useful in a real cluster.

### Anti-patterns

| Anti-pattern | What goes wrong | Do this instead |
|---|---|---|
| Copying a web service's 15 or 30 second request timeout | Long streamed answers are cut in the middle and logged as `200`; long non-streamed ones fail with `504` | Disable or lengthen the request timeout, and bound silence with an idle timeout |
| Retrying every `5xx` on a generation route | Each retry repeats the most expensive work during an overload | Retry only failures before the request was sent; let clients back off |
| Raising the prefix weight to improve cache hits, without a load test | One popular prompt creates a hot spot | Change one weight at a time and watch queue depth on every Pod |
| One priority for everything | Nothing can be shed, so everything slows down together | Give batch work a negative priority and check that its clients handle `429` |
| Adding an EPP to a two-replica service with short requests | A new critical component and no measurable gain | Use a Service or a plain route until measurements show uneven load |

### Which routing for which workload?

| If the workload has... | Start with | Because |
|---|---|---|
| One replica, or short and similar requests | A Service, or an `HTTPRoute` to one | There is no useful choice to make |
| Several replicas, long-lived client connections, moderate load | An `HTTPRoute` to a Service, so that balancing is per request | It fixes connection pinning without a new component |
| Several replicas, uneven request sizes, servers often near full | An `InferencePool` with queue and KV-cache scoring | Request counts no longer describe load |
| The same, plus long shared prompts or multi-turn chat | Add prefix scoring | Skipped prefill is saved compute |
| Interactive and batch traffic on the same servers | Add priorities | Something must yield first under saturation |

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-22. These projects release often and have recently moved and been renamed; verify against each project's release page before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Gateway API Inference Extension | v1.6.2 | `InferencePool` is `v1` and stable. Release v1.6.0 moved the full Endpoint Picker to llm-d and removed `InferenceObjective` from this project. The project's FAQ says its APIs are planned to move into the main Gateway API repository. |
> | llm-d-router (the Endpoint Picker) | v1.1.0 | `InferenceObjective` is served here as `llm-d.ai/v1`. |
> | Agent Router, formerly **Envoy AI Gateway** | v1.3.0 | Renamed; the repository is now `theagentrouter/agent-router`. The Helm charts and images keep the old names (`ai-gateway-helm`, `envoyproxy/ai-gateway-controller`). On Envoy Gateway v1.10, a rule that names more than one `InferencePool` returns `500`; splitting traffic between pools needs v1.11 or later. <!-- exam-version-literal: example 1.10 1.11 --> |
> | Envoy Gateway | v1.10.1 <!-- exam-version-literal: example 1.10 --> | Agent Router v1.3 requires v1.10.0 or later. v1.10.1 is a patch release with security fixes. <!-- exam-version-literal: example 1.10 --> |
> | Gateway API CRDs | v1.6.1, experimental channel | Installed from Envoy Gateway's CRD chart. |
> | llm-d-inference-sim | v1.1.0 | Simulates vLLM's API and metrics without a model. |
> | kind / node image | 0.33.0 / Kubernetes 1.37.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or a later 3.x. Helm 4 is untested here. |
>
> **Other gateways.** On the date above, the Inference Extension's implementations page listed five gateways: Alibaba Cloud Container Service for Kubernetes, Istio, Agentgateway, Higress and NGINX Gateway Fabric. Agent Router was not on it. The same pool, picker and simulator versions as this lab also ran behind Istio 1.32.2 in this repository's feasibility trial. <!-- exam-version-literal: example 1.32 -->

---

## Did You Know?

- **An `InferencePool` has no address.** It gets no cluster IP and no DNS name of its own, so "curl the pool" is not a test you can run. You reach it only through a Gateway whose route names it.
- **`endpointPickerRef` used to be required.** It became optional in v1.5.0 of the Inference Extension, so that a gateway can work without a picker that you manage. The API's own comments in v1.6.2 say that most implementations still require it, and the gateway in this lab does.
- **The picker in the lab estimates prefix hits; it does not ask the servers.** It remembers which Pods recently served which prompt blocks and assumes those blocks are still cached. It can be wrong when a server has evicted them.
- **A tie is broken in turn, not at random.** Equal scores rotate through the tied endpoints, which is why the lab's idle test splits 20 requests evenly.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Omitting `group` and `kind` in the `backendRef` | With a Service you never need them | Name `inference.networking.k8s.io` and `InferencePool`; otherwise the route looks for a Service of that name |
| Setting `targetPorts` to a Service port | The pool looks like a Service | Use the port the container listens on |
| Installing the `InferencePool` CRD and expecting routes to work | The API server accepts the object, so it looks supported | Check that the gateway supports the kind, and read `status.parents` on the pool |
| Trusting `ResolvedRefs=True` as a health check | Conditions are green and sound final | They cover references only; check the EPP Pod and send a request |
| Assuming `failureMode: FailOpen` protects you | The field states it plainly | Scale the EPP to zero in a test cluster and look |
| Calling a truncated stream a success because the status is `200` | Status codes are what dashboards show | Alert on timeout flags in the access log and on streams without `[DONE]` |
| Measuring a token budget with a request limit | A request limit is easy to configure | Use it as a rough guard only, and say so; use token accounting for cost |
| Copying `InferenceModel` from an older post | The Kubernetes blog's 2025 introduction shows it | Check `kubectl api-resources` for what the cluster serves |

---

## Quiz

<details>
<summary>1. A platform team wants an Endpoint Picker in front of every model service. Evaluate the plan for two of them. The <strong>embedding</strong> service has 6 replicas, requests of about 200 tokens each, and servers that are rarely more than a third busy. The <strong>contract assistant</strong> also has 6 replicas; its prompts range from 4,500 to 80,000 tokens, all start with the same 4,000-token policy text, and KV-cache use is often above 0.8.</summary>

Use inference-aware routing for the contract assistant, and an ordinary route or Service for the embedding service. The embedding requests are short and alike, and the servers have room, so any even spread is close to the best one; a picker would add a critical component to every request with little to gain. The assistant has all the conditions that make request counts misleading: very uneven request sizes, servers near the limit of their cache, and a long shared prefix whose prefill can be skipped. "Both have 6 replicas" and "both run models" are not the deciding facts. The shape of the requests and the state of the servers are. Whatever you choose, measure time to first token before and after.

</details>

<details>
<summary>2. A team moves from a Service to an <code>InferencePool</code>. Their in-cluster batch job, which called <code>http://chat-svc:8000</code>, is now configured with <code>http://chat-pool:8000</code> and fails with a DNS error. The pool's conditions are all True. What is wrong, and what should the job call?</summary>

Nothing is wrong with the pool. An `InferencePool` is only a route backend: it has no cluster IP and no DNS name, so `chat-pool` does not resolve. The job must call the Gateway's address with a path that matches the route. If the Gateway is meant for outside traffic only, add an internal Gateway or listener for in-cluster callers. Keeping the old Service would also work, but those requests would bypass the Endpoint Picker, and it would only see their effect later through the servers' metrics.

</details>

<details>
<summary>3. Three replicas report these values. A: 0 waiting, KV cache 0.82. B: 3 waiting, KV cache 0.40. C: 1 waiting, KV cache 0.60. The prompt is new to all of them. With the lab's filter and weights, which one gets the request?</summary>

C. The filter removes A first, because 0.82 is not below 0.8, even though A has no queue. Between B and C, the queue scorer gives C (the shorter queue) 1 and B 0. B totals `2 x 0 + 2 x 0.60 = 1.2` and C totals `2 x 1 + 2 x 0.40 = 2.8`. The order of the steps matters here. Scored without the filter, A would win: its empty queue earns the full 2, for a total of 2.36, while C, now in the middle of the queue range, drops to about 2.13.

</details>

<details>
<summary>4. Users report that long streamed answers "just stop" after exactly 30 seconds. The error dashboard, which counts 4xx and 5xx responses, is flat. Where is the evidence, what is the likely cause, and what do you change?</summary>

The likely cause is a 30-second request timeout on the route or a proxy in front of it. The status `200` was sent with the first token, so cutting the stream later cannot change it, and the dashboard counts a success. The evidence is in the access log: durations clustered at 30 seconds with a timeout flag (`UT` in Envoy), and on the client side a transfer error with no `[DONE]`. Set `timeouts.request` to `"0s"` or above the longest answer you accept, and use a stream idle timeout to catch servers that stop sending. Then alert on the flag, not only on the status.

</details>

<details>
<summary>5. A colleague proposes this for a chat route: retry up to three times on any 5xx, with a 10-second per-attempt timeout, "so users never see an error". Evaluate it.</summary>

Reject it as written. A generation `POST` is not idempotent, and a `5xx` or a slow first byte does not prove that no server started work. During an overload, prompts that wait more than 10 seconds for a first token would each be sent up to three more times, while earlier attempts may still be running, so the retries deepen the overload that caused them. The per-attempt timeout also does nothing once a stream has started. A safer version retries only failures that happen before the request is sent, such as a refused connection, and returns `429` or `503` to clients, which back off and try again.

</details>

<details>
<summary>6. Every request to an LLM route returns 500. The <code>HTTPRoute</code> shows <code>ResolvedRefs=True</code>, and the pool shows <code>Accepted=True</code> and <code>ResolvedRefs=True</code>. The model servers answer when called directly by Pod IP. What do you check next, and why did the conditions not tell you?</summary>

Check the Endpoint Picker: its Pods, its Service's endpoints and the gateway's access log. The model servers are fine, the references resolve, and the failure is in between, where the proxy asks the picker. In the access log, an external-processing error with no upstream host confirms it. The conditions could not show it, because `ResolvedRefs` says that the referenced Service exists, not that anything behind it answers. Finally, compare the pool's `failureMode` with what clients actually see during the outage. If the two disagree, the picker's availability is your route's availability, whatever the field says.

</details>

<details>
<summary>7. An interactive assistant and a nightly report job share a pool. During the report run, chat latency triples and the picker reports the pool as saturated most of the time. The job's requests are few but very large. Would a limit of 10 requests a minute on the job, a negative priority for the job, or both, address this best?</summary>

Negative priority addresses the stated problem: when the pool is saturated, the job's requests are refused and chat's are not, and when there is room the job runs at full speed. The request limit measures the wrong thing, because the job sends few requests and each is huge; ten large prompts a minute may already be too many. A token limit would fit the job's cost better, but it still acts whether or not the pool is busy. Whichever you choose, check that the job handles `429` by waiting. Two limits remain. Shedding does not stop work already running, so chat may still feel requests that were admitted before saturation. And if the pool had *not* been saturated, the priority would have changed nothing.

</details>

<details>
<summary>8. A support bot sends the same 6,000-token system prompt with every question. After the team enables an Endpoint Picker with prefix scoring, one of five replicas receives most of the traffic, and its queue stays at 3 or 4. The others are nearly idle. Is this a fault? What would you look at before changing a weight?</summary>

It is the configured behaviour, and may even be right: the replica that holds the shared prefix skips most of the prefill, and a queue of 3 or 4 is below the filter's limit, so affinity keeps winning as long as that replica's KV cache is not much fuller than the others'. Whether it is *good* depends on latency. Compare time to first token on the hot replica with that of an idle replica that must process the full prompt. If the hot one is slower, affinity is costing more than it saves: lower the prefix weight and measure again. Lowering the queue threshold would also spread the load, but in this picker the same threshold decides when the pool counts as saturated, so low-priority requests would be refused sooner. Do not switch prefix scoring off just to make the traffic graph look even; an even split is not the goal.

</details>

<details>
<summary>9. On an exam-style task host, <code>kubectl api-resources</code> lists <code>inferencepools</code> in <code>inference.networking.k8s.io/v1</code>. You are asked to route <code>/v1/</code> on an existing Gateway to an existing pool. You have never used this cluster's gateway. Which allowed page helps most, and which commands show that you are done?</summary>

The Istio task page for the Gateway API Inference Extension is within the allowed `istio.io/latest/docs`, and it shows a complete `HTTPRoute` with an `InferencePool` backend; the route has the same shape on any gateway that supports the kind. Confirm the fields with `kubectl explain httproute.spec.rules.backendRefs`. You are done when the route reports `Accepted=True` and `ResolvedRefs=True`, the pool's `status.parents` lists your Gateway with both conditions `True`, *and* a real request through the Gateway returns an answer from a model server. The last one matters because the conditions do not test the picker.

</details>

---

## Hands-On Exercise

You will run the whole path on a disposable two-node kind cluster: a gateway, an Endpoint Picker, and two simulated model servers whose reported load you control. You will predict routing decisions and check them against the picker's own scores, cut a stream with a timeout, shed low-priority work, and diagnose three faults. Each task states the result that the repository's lab harness checks when it runs every block on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

**What is simulated.** No model runs here. `llm-d-inference-sim` answers the OpenAI-style API by echoing the prompt or adding filler text, publishes vLLM's metric names, and lets you set the values it reports and the delays it adds. The gateway, the route, the pool, the picker, its scores and every refusal are real. So the lab proves how routing *reacts to reported load*. It cannot show that routing makes a real model faster: a full KV cache does not slow the simulator down, a prefix hit does not shorten its prefill, and its queue is a number you typed.

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or a later 3.x, `curl` and `sha256sum`, and network access to GitHub and the container registries. The lab has run only on Linux amd64; arm64 and Docker Desktop are untested. Use one Bash session for the whole exercise, and give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the `kubectl` client or Helm is outside the supported range, if `sha256sum` is missing, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The cluster's kubeconfig is written only into the run directory.

Two helpers keep every call on this run's cluster. `llmlab` runs `kubectl` with the run's kubeconfig, its `kind-<cluster name>` context, the `llm-lab` namespace and a cache directory inside the run directory. `llmlab_helm` runs `helm` with the same kubeconfig and context, and keeps Helm's cache, configuration and data directories inside the run directory too.

```bash
llmlab() {
  command kubectl --kubeconfig "${LLMLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$LLMLAB_DIR/cache" \
    --context "kind-${LLMLAB_CLUSTER:?run the Setup block first}" --namespace llm-lab "$@"
}
llmlab_helm() {
  HELM_CACHE_HOME="${LLMLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$LLMLAB_DIR/helm/config" HELM_DATA_HOME="$LLMLAB_DIR/helm/data" \
    command helm --kubeconfig "$LLMLAB_DIR/kubeconfig" \
    --kube-context "kind-${LLMLAB_CLUSTER:?run the Setup block first}" "$@"
}
llmlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
llmlab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${LLMLAB_CREATED:-} || -n ${LLMLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${LLMLAB_CLUSTER:-unknown}'. Follow the Cleanup block if LLMLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ -z $llmlab_minor || $llmlab_minor -lt 36 || $llmlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${llmlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $llmlab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${llmlab_helm_version:-not found}' is not 3.22 or a later 3.x; install a supported Helm first." >&2; false
elif ! command -v sha256sum >/dev/null; then
  echo 'This lab checks every download with sha256sum; install it first (on macOS it is in coreutils).' >&2; false
elif ! LLMLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LLMLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset LLMLAB_DOCKER_ID; false
else
  LLMLAB_DIR=$(mktemp -d /tmp/ckne-llmlab.XXXXXXXX) &&
    LLMLAB_CLUSTER=ckne-llmlab-$(printf %s "${LLMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$LLMLAB_DOCKER_ID" > "$LLMLAB_DIR/docker-id" &&
    printf 'LLMLAB_DIR=%s\nLLMLAB_CLUSTER=%s\n%s\n' "$LLMLAB_DIR" "$LLMLAB_CLUSTER" 'LLMLAB_DOCKER_ID=$(<"$LLMLAB_DIR/docker-id")' &&
    mkdir "$LLMLAB_DIR/files" &&
    cat > "$LLMLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LLMLAB_CLUSTER" --kubeconfig "$LLMLAB_DIR/kubeconfig" \
      --config "$LLMLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    LLMLAB_CREATED=true &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$LLMLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$LLMLAB_CLUSTER-control-plane $LLMLAB_CLUSTER-worker " ]] &&
    command kubectl --kubeconfig "$LLMLAB_DIR/kubeconfig" --cache-dir "$LLMLAB_DIR/cache" \
      --context "kind-$LLMLAB_CLUSTER" create namespace llm-lab &&
    llmlab wait --for=condition=Ready node --all --timeout=180s &&
    llmlab version && echo "helm $llmlab_helm_version" &&
    llmlab get nodes
fi
```

Continue only when the block printed the `LLMLAB_DIR=...`, `LLMLAB_CLUSTER=...` and `LLMLAB_DOCKER_ID=...` lines, `namespace/llm-lab created`, a server version of `v1.37.0`, and two `Ready` nodes, `<cluster name>-control-plane` and `<cluster name>-worker`. The node check expects exactly those two node names; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$LLMLAB_DIR/files/kind.yaml"; rmdir "$LLMLAB_DIR/files"; kept_id=$(<"$LLMLAB_DIR/docker-id"); rm -f "$LLMLAB_DIR/docker-id" && rmdir "$LLMLAB_DIR" && unset LLMLAB_DIR LLMLAB_CLUSTER LLMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LLMLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$LLMLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `LLMLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$LLMLAB_DIR/kubeconfig" "$LLMLAB_DIR/files/kind.yaml"; rmdir "$LLMLAB_DIR/files"; kept_id=$(<"$LLMLAB_DIR/docker-id"); rm -f "$LLMLAB_DIR/docker-id" && rmdir "$LLMLAB_DIR" && unset LLMLAB_DIR LLMLAB_CLUSTER LLMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LLMLAB_DIR/docker-id"; false; }`.

`llmlab` and `llmlab_helm` refuse to run when `LLMLAB_DIR` or `LLMLAB_CLUSTER` is unset, so a new terminal cannot fall back to another cluster: Bash names the missing variable, prints `run the Setup block first`, and runs nothing.

### Task 1: Install a Gateway That Understands InferencePool

This task is mostly scaffolding, with one idea worth keeping. First install the CRDs: the Inference Extension's `InferencePool`, two llm-d objects, and the Gateway API and Envoy Gateway CRDs. Every raw download is checked against a pinned SHA-256, and a file that fails the check is removed, so no later step can apply it.

```bash
llmlab_get() {  # usage: llmlab_get <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${LLMLAB_DIR:?run the Setup block first}/files/$1" "$3" &&
    echo "$2  $LLMLAB_DIR/files/$1" | sha256sum -c - || { rm -f -- "$LLMLAB_DIR/files/$1"; return 1; }
}
llmlab_get inferencepool-crd.yaml f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d \
  https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/download/v1.6.2/v1-manifests.yaml
llmlab_get objectives-crd.yaml ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4 \
  https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferenceobjectives.yaml
llmlab_get rewrites-crd.yaml 62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405 \
  https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferencemodelrewrites.yaml
llmlab_get eg-values.yaml b2bf492487a21277ba38da8303337dff0cda59e647a53ff0a6ec16eb5a490a36 \
  https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/manifests/envoy-gateway-values.yaml
llmlab_get eg-inferencepool.yaml 612a69cc07a604133350800b432632d077714f89cadf2a9127fb6c7ac28ecc8a \
  https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/examples/inference-pool/envoy-gateway-values-addon.yaml
llmlab_helm template eg-crds oci://docker.io/envoyproxy/gateway-crds-helm --version v1.10.1 \
  --set crds.gatewayAPI.enabled=true --set crds.envoyGateway.enabled=true > "$LLMLAB_DIR/files/eg-crds.yaml"
grep -vE '^(Pulled|Digest):' "$LLMLAB_DIR/files/eg-crds.yaml" |
  llmlab apply --server-side --force-conflicts -f - > "$LLMLAB_DIR/files/eg-crds.log" &&
  echo "Gateway API and Envoy Gateway CRDs applied: $(wc -l < "$LLMLAB_DIR/files/eg-crds.log")"
llmlab apply --server-side -f "$LLMLAB_DIR/files/inferencepool-crd.yaml" \
  -f "$LLMLAB_DIR/files/objectives-crd.yaml" -f "$LLMLAB_DIR/files/rewrites-crd.yaml"
llmlab wait --for=condition=Established --timeout=60s crd/httproutes.gateway.networking.k8s.io \
  crd/inferencepools.inference.networking.k8s.io crd/inferenceobjectives.llm-d.ai
grep -A4 backendResources "$LLMLAB_DIR/files/eg-inferencepool.yaml"
```

Expected results: five `OK` lines, the CRD count, three `serverside-applied` lines, three `condition met` lines, and the setting that tells Envoy Gateway to accept a new backend kind: `group: inference.networking.k8s.io`, `kind: InferencePool`.

Now install Envoy Gateway with that setting. Before you install the second controller, ask whether Envoy Gateway may read the objects it was just told to watch.

```bash
llmlab_helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 \
  --namespace envoy-gateway-system --create-namespace --skip-crds \
  -f "${LLMLAB_DIR:?run the Setup block first}/files/eg-values.yaml" -f "$LLMLAB_DIR/files/eg-inferencepool.yaml"
LLMLAB_WATCH_BEFORE=$(llmlab auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway) || true
echo "before the second controller, may Envoy Gateway watch InferencePools? $LLMLAB_WATCH_BEFORE"
llmlab_helm install aieg-crd oci://docker.io/envoyproxy/ai-gateway-crds-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --create-namespace --wait --timeout 5m
llmlab_helm install aieg oci://docker.io/envoyproxy/ai-gateway-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --wait --timeout 5m
llmlab -n envoy-gateway-system wait deployment/envoy-gateway --for=condition=Available --timeout=300s
LLMLAB_WATCH_AFTER=$(llmlab auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway) || true
echo "after it: $LLMLAB_WATCH_AFTER"
```

Expected results: three releases with `STATUS: deployed`, `no` before the second controller and `yes` after it, and `deployment.apps/envoy-gateway condition met`.

<details>
<summary>Solution notes for Task 1</summary>

The idea worth keeping: a gateway needs three things before a new backend kind works. The CRD must exist, the controller must be configured to accept the kind, and its service account must be allowed to read it. Here the second controller's chart grants the permission. Waiting for Envoy Gateway to become available *before* installing that chart timed out in an early trial of this lab, and its log said that listing `inferencepools` was forbidden. `kubectl auth can-i ... --as=system:serviceaccount:<namespace>:<name>` answers that question for any controller.

</details>

### Task 2: Start the Model Servers and the Endpoint Picker

Create two simulator Pods, two Services for comparison, and a client Pod. The headless Service `sim` gives each Pod a name, so you can set each one's reported load. The Service `sim-plain` is the ordinary load-balanced path.

```bash
llmlab apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: sim
spec:
  clusterIP: None
  selector:
    app: sim
  ports:
  - name: http
    port: 8000
---
apiVersion: v1
kind: Service
metadata:
  name: sim-plain
spec:
  selector:
    app: sim
  ports:
  - name: http
    port: 8000
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: sim
spec:
  serviceName: sim
  replicas: 2
  podManagementPolicy: Parallel
  selector:
    matchLabels:
      app: sim
  template:
    metadata:
      labels:
        app: sim
    spec:
      containers:
      - name: sim
        image: ghcr.io/llm-d/llm-d-inference-sim:v1.1.0@sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617
        args: ["--model", "lab/tiny-chat", "--port", "8000", "--mode", "echo"]
        env:
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_NAMESPACE
          valueFrom:
            fieldRef:
              fieldPath: metadata.namespace
        ports:
        - name: http
          containerPort: 8000
        resources:
          requests:
            cpu: 10m
            memory: 32Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  terminationGracePeriodSeconds: 0
  containers:
  - name: curl
    image: curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c
    command: ["sleep", "14400"]
EOF
llmlab rollout status statefulset/sim --timeout=180s
llmlab wait --for=condition=Ready pod/client --timeout=180s
llmlab exec client -- curl -sS http://sim-0.sim:8000/metrics |
  grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc)'
```

Expected results: the rollout completes, the client is ready, and sim-0 publishes three gauges at 0: `vllm:kv_cache_usage_perc`, `vllm:num_requests_running` and `vllm:num_requests_waiting`. These are the numbers the picker will read.

Next, install the Endpoint Picker from its chart, which also creates the `InferencePool`. The resource requests are lowered for a laptop, and log level 4 makes the picker print its scores.

```bash
llmlab_helm install sim-pool oci://ghcr.io/llm-d/charts/llm-d-router-gateway --version v1.1.0 --namespace llm-lab \
  --set router.modelServers.matchLabels.app=sim \
  --set provider.name=none \
  --set router.epp.image.tag=v1.1.0 \
  --set router.epp.image.digest=sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940 \
  --set router.epp.image.pullPolicy=IfNotPresent \
  --set router.epp.resources.requests.cpu=100m --set router.epp.resources.requests.memory=256Mi \
  --set router.epp.flags.v=4 \
  --wait --timeout 5m
llmlab get inferencepool sim-pool -o jsonpath='{.spec}{"\n"}'
echo "pool status: $(llmlab get inferencepool sim-pool -o jsonpath='{.status}')"
llmlab get configmap sim-pool-epp -o jsonpath='{.data.default-plugins\.yaml}'
```

Expected results: `STATUS: deployed`, and a pool spec with `"selector":{"matchLabels":{"app":"sim"}}`, `"targetPorts":[{"number":8000}]` and an `endpointPickerRef` naming `sim-pool-epp`, port 9002, `"failureMode":"FailOpen"`. The status is empty (`{}` or nothing). The configuration lists the three scorers with weights 2, 2 and 3.

Before you go on: why is the pool's status empty, although the picker is running?

<details>
<summary>Solution notes for Task 2</summary>

A pool's status has one entry for each parent, a Gateway that uses it. No route names this pool yet, so it has no parent. An empty status on a pool you believe is in use is a real finding: the route points somewhere else, or no controller that understands pools is running.

The configuration does not mention the filter from the lesson. This picker adds `utilization-detector` to every scheduling profile by default, with its thresholds of 5 waiting requests and 0.8 KV-cache use. Defaults like this are why you read the logged scores and do not reason from the configuration alone.

</details>

### Task 3: Route to the Pool and Prove Resolution

Create the `Gateway` and two routes. `llm-route` sends `/v1/` to the pool. `plain-route` sends the same path to the ordinary Service when a request carries the header `x-lab-backend: service`, so you can compare the two. The `EnvoyProxy` object only keeps the gateway's Service internal, because kind has no load balancer.

```bash
llmlab apply -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: EnvoyProxy
metadata:
  name: clusterip-proxy
spec:
  provider:
    type: Kubernetes
    kubernetes:
      envoyService:
        type: ClusterIP
---
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: llm-lab
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
  parametersRef:
    group: gateway.envoyproxy.io
    kind: EnvoyProxy
    name: clusterip-proxy
    namespace: llm-lab
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: inference-gateway
spec:
  gatewayClassName: llm-lab
  listeners:
  - name: http
    port: 80
    protocol: HTTP
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: llm-route
spec:
  parentRefs:
  - name: inference-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /v1/
    backendRefs:
    - group: inference.networking.k8s.io
      kind: InferencePool
      name: sim-pool
    timeouts:
      request: 60s
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: plain-route
spec:
  parentRefs:
  - name: inference-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /v1/
      headers:
      - name: x-lab-backend
        value: service
    backendRefs:
    - name: sim-plain
      port: 8000
EOF
llmlab wait --for=condition=Programmed gateway/inference-gateway --timeout=180s
llmlab wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True \
  httproute/llm-route httproute/plain-route --timeout=120s
llmlab wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True \
  inferencepool/sim-pool --timeout=120s
llmlab wait --for=condition=Available deployment -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway --timeout=180s
llmlab_status() {
  llmlab get httproute llm-route -o jsonpath='{range .status.parents[*].conditions[*]}route {.type}={.status} ({.reason}){"\n"}{end}'
  llmlab get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}pool parent {.parentRef.kind}/{.parentRef.name}{"\n"}{range .conditions[*]}pool {.type}={.status} ({.reason}){"\n"}{end}{end}'
}
llmlab_status
LLMLAB_URL=http://$(llmlab get service -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -o jsonpath='{.items[0].metadata.name}')/v1/chat/completions &&
  echo "$LLMLAB_URL"
```

Expected results: every `condition met`, then the five lines of `llmlab_status` and the gateway's URL. The five lines are `route Accepted=True (Accepted)`, `route ResolvedRefs=True (ResolvedRefs)`, `pool parent Gateway/inference-gateway`, `pool Accepted=True (Accepted)` and `pool ResolvedRefs=True (ResolvedRefs)`. The pool now has a parent, so its status is no longer empty.

Now define the helpers that the rest of the exercise uses. Read what each one does; you do not need to follow the shell.

| Helper | What it does |
|---|---|
| `llmlab_send <n> <system prompt> [curl options]` | Sends *n* chat requests through the Gateway, one after another, each with a random question. Prints how many came back with each status, serving Pod and refusal reason |
| `llmlab_settle working` or `llmlab_settle failing` | Waits, for about a minute at most when requests answer quickly, until three requests in a row succeed or fail. A changed object is accepted before the proxy and the picker act on it, so measuring at once can catch the old behaviour |
| `llmlab_report <pod> <running> <waiting> <kv>` | Tells one simulator which load to *report* |
| `llmlab_scores` | Prints the scores from the picker's latest decision |
| `llmlab_case <name> <sim-0's three values> <sim-1's three values>` | Sets both loads, sends 20 requests, prints the split and the scores, and keeps a copy in `files/case-<name>.txt` |

```bash
llmlab_send() {
  local n=$1 system=$2; shift 2
  llmlab exec client -- sh -c '
    n=$1 system=$2 url=$3; shift 3; i=0
    while [ "$i" -lt "$n" ]; do
      i=$((i + 1))
      curl -sS -o /dev/null --max-time 30 "$@" -H "Content-Type: application/json" \
        -w "%{http_code} %header{x-inference-pod} %header{x-llm-d-request-dropped-reason}\n" "$url" \
        -d "{\"model\":\"lab/tiny-chat\",\"max_tokens\":4,\"messages\":[{\"role\":\"system\",\"content\":\"$system\"},{\"role\":\"user\",\"content\":\"$(cat /proc/sys/kernel/random/uuid)\"}]}"
    done' sh "$n" "$system" "${LLMLAB_URL:?run the first block of Task 3 first}" "$@" | sort | uniq -c
}
llmlab_settle() {
  local try out ok
  for try in {1..20}; do
    out=$(llmlab_send 3 short) || out=
    ok=$(awk '$2 == 200 {n += $1} END {print n + 0}' <<<"$out")
    if [[ $1 == working && $ok -eq 3 ]] || [[ $1 == failing && $ok -eq 0 && -n $out ]]; then return 0; fi
    sleep 2
  done
  echo "requests were not steadily $1 after $try tries; last result: ${out:-none}" >&2; return 1
}
llmlab_report() {
  llmlab exec client -- curl -sS -o /dev/null -w "$1 reports running=$2 waiting=$3 kv=$4 (HTTP %{http_code})\n" \
    -H 'Content-Type: application/json' "http://$1.sim:8000/admin/config" \
    -d "{\"fake-metrics\":{\"running-requests\":$2,\"waiting-requests\":$3,\"kv-cache-usage\":$4}}"
}
llmlab_scores() {
  llmlab logs deployment/sim-pool-epp --since=60s | grep 'Candidate pods for picking' | tail -n 1 |
    grep -o '"endpoints-weighted-score":{[^}]*}'
}
llmlab_case() {
  echo "--- $1"
  llmlab_report sim-0 "$2" "$3" "$4"; llmlab_report sim-1 "$5" "$6" "$7"; sleep 3
  { llmlab_send 20 short; llmlab_scores; } | tee "$LLMLAB_DIR/files/case-$1.txt"
}
llmlab_settle working && echo "the route answers through the pool"
llmlab_case idle 0 0 0.05 0 0 0.05
```

Expected results: `the route answers through the pool`. Then, with both Pods idle, 20 requests split evenly, `10 200 sim-0` and `10 200 sim-1`, and equal scores of 3.9, as in the worked example.

An even split proves nothing about the picker yet: a plain Service could produce it too. The next task separates them.

### Task 4: Predict the Pick

Make sim-0 report heavy load, and send the same 20 requests down both routes.

```bash
llmlab_case busy 5 40 0.95 0 0 0.05
echo '--- the same load through the plain Service'
llmlab_send 20 short -H 'x-lab-backend: service' | tee "${LLMLAB_DIR:?run the Setup block first}/files/service.txt"
llmlab_case swapped 0 0 0.05 5 40 0.95
```

Expected results: through the pool, all 20 requests go to sim-1, and only sim-1 has a score, because the filter removed sim-0 before scoring. Through the Service, both Pods still receive requests: that route does not know what the Pods report. When the load is swapped, the pool's traffic swaps with it, and all 20 go to sim-0.

Those runs changed three numbers at once, so they do not show *which* one mattered. Change one at a time. Write down your prediction for each case, sim-0, sim-1 or both, before you run the block:

| Case | sim-0 reports (running, waiting, KV) | sim-1 reports | Your prediction |
|---|---|---|---|
| `running` | 5, 0, 0.05 | 0, 0, 0.05 | |
| `waiting` | 0, 2, 0.05 | 0, 0, 0.05 | |
| `cache` | 0, 0, 0.50 | 0, 0, 0.05 | |
| `filter` | 0, 0, 0.85 | 0, 4, 0.70 | |
| `all-over` | 0, 20, 0.90 | 0, 10, 0.90 | |

```bash
llmlab_case running 5 0 0.05 0 0 0.05
llmlab_case waiting 0 2 0.05 0 0 0.05
llmlab_case cache 0 0 0.5 0 0 0.05
llmlab_case filter 0 0 0.85 0 4 0.7
llmlab_case all-over 0 20 0.9 0 10 0.9
```

<details>
<summary>Compare your predictions with the results</summary>

| Case | Result | Scores (sim-0, sim-1) | Why |
|---|---|---|---|
| `running` | Both, 10 and 10 | 3.9, 3.9 | No scorer in this profile reads running requests |
| `waiting` | sim-1, all 20 | 1.9, 3.9 | The longer queue scores 0, even at a difference of two |
| `cache` | sim-1, all 20 | 3, 3.9 | KV-cache use lowers the score in proportion |
| `filter` | sim-1, all 20 | none, 2.6 | On scores alone sim-0 would win, 2.3 to 0.6. The filter removes it first, because 0.85 is not below 0.8. sim-1 is then the only candidate, and a queue compared only with itself scores 1 |
| `all-over` | sim-1, all 20 | about 0.2, 2.2 | Both are past the limits, so the filter steps aside and the scorers choose the less bad one |

If you predicted `running` wrongly, you assumed that the picker sees everything the server publishes. It sees what its configuration names. If you predicted `filter` wrongly, you scored before filtering.

</details>

### Task 5: Find Where Affinity Gives Way

Now give the prompts a long shared beginning, about 1,900 characters, as a common system prompt would. Both Pods report the same idle load. Predict the split first: 10 and 10 again, or something else?

```bash
LLMLAB_PREFIX=$(printf 'Rule %s: answer briefly and quote the runbook. ' {1..40}) && echo "${#LLMLAB_PREFIX} characters"
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
{ llmlab_send 20 "$LLMLAB_PREFIX"; llmlab_scores; } | tee "${LLMLAB_DIR:?run the Setup block first}/files/prefix.txt"
LLMLAB_HOT=$(grep -oE 'sim-[01] *$' "$LLMLAB_DIR/files/prefix.txt" | head -n 1 | tr -d ' ') &&
  echo "the Pod that holds the prefix: $LLMLAB_HOT"
```

Expected results: all 20 requests go to one Pod. Either Pod can win the first request; the rest follow it. Its score is 6.525 against 3.9 for the other. The extra 2.625 is the prefix scorer's weight of 3 times a match of 7 blocks in 8: everything but the end of the prompt, where the random question is. To repeat this task later, change a word in `LLMLAB_PREFIX` first, because the next block teaches the prefix to both Pods.

Now work against the affinity. First the Pod that holds the prefix reports two waiting requests, which was enough to lose *every* request in Task 4. Then it also reports KV-cache use of 0.70. Calculate its score in both cases, using 2.625 for the prefix, and predict where the request goes.

```bash
llmlab_report "${LLMLAB_HOT:?run the previous block first}" 0 2 0.05; sleep 3
LLMLAB_PICK_QUEUE=$(llmlab_send 1 "$LLMLAB_PREFIX") && echo "short queue:            $LLMLAB_PICK_QUEUE"
llmlab_scores
llmlab_report "$LLMLAB_HOT" 0 2 0.7; sleep 3
LLMLAB_PICK_BOTH=$(llmlab_send 1 "$LLMLAB_PREFIX") && echo "short queue, fuller KV: $LLMLAB_PICK_BOTH"
llmlab_scores
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05
```

<details>
<summary>Check your calculation</summary>

With a short queue, the Pod that holds the prefix scores `0 + 1.9 + 2.625 = 4.525` against 3.9, and keeps the request. With KV-cache use of 0.70 as well, it scores `0 + 0.6 + 2.625 = 3.225` against 3.9, and the request goes to the other Pod. That other Pod has now processed the prefix too, so the next request with this prompt has two good homes. This is how a popular prefix spreads across a pool under load.

The simulator does not get faster on a prefix hit, so the lab shows the *decision* and not the benefit. On real servers, compare time to first token for hits and misses before you tune the weight.

</details>

### Task 6: Time Out a Stream

Slow the simulators down so that an answer takes about eight seconds: half a second to the first token, then 0.2 seconds for each of the other 39. `llmlab_both` sends the same request twice, streamed and not streamed.

```bash
for llmlab_pod in sim-0 sim-1; do
  llmlab exec client -- curl -sS -o /dev/null -w "$llmlab_pod slowed down (HTTP %{http_code})\n" -H 'Content-Type: application/json' \
    "http://$llmlab_pod.sim:8000/admin/config" -d '{"latencies":{"time-to-first-token":"500ms","inter-token-latency":"200ms"}}'
done
llmlab_both() {  # usage: llmlab_both <name>
  local stream
  for stream in true false; do
    llmlab exec client -- sh -c '
      rc=0
      out=$(curl -sSN --max-time 60 -H "Content-Type: application/json" -o /tmp/body \
        -w "HTTP %{http_code}, first byte %{time_starttransfer}s, total %{time_total}s" "$1" \
        -d "{\"model\":\"lab/tiny-chat\",\"stream\":$2,\"max_tokens\":40,\"ignore_eos\":true,\"messages\":[{\"role\":\"user\",\"content\":\"hello\"}]}" 2>/dev/null) || rc=$?
      echo "stream=$2: $out, curl exit $rc, [DONE] seen: $(grep -c "^data: \[DONE\]" /tmp/body)"' sh "${LLMLAB_URL:?run Task 3 first}" "$stream"
  done | tee "$LLMLAB_DIR/files/timeout-$1.txt"
}
llmlab_access() {  # usage: llmlab_access <n>: the proxy's last n log entries, in short form
  sleep 12
  llmlab logs -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -c envoy --tail=50 | grep '"response_code"' | tail -n "$1" |
    sed -E 's/.*"duration":([0-9]+).*"response_code":([0-9]+),"response_code_details":"([^"]*)","response_flags":"([^"]*)".*"upstream_host":("[^"]*"|null).*/HTTP \2 after \1 ms, flags \4, upstream \5, details \3/'
}
llmlab_both request-60s
```

Expected results: both finish with `HTTP 200` and `curl exit 0` after about 8.3 seconds. The streamed answer's first byte arrives after about half a second; the other's arrives only at the end.

Now predict the next four results. First the route's request timeout drops to 3 seconds. Then it returns to 60 seconds, and an Envoy Gateway policy sets a stream *idle* timeout of 2 seconds instead. Each change gets 15 seconds to reach the proxy.

| | Streamed: finishes, or fails how? | Not streamed: finishes, or fails how? |
|---|---|---|
| Request timeout 3s | | |
| Request timeout 60s, idle timeout 2s | | |

```bash
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"3s"}]'
sleep 15
llmlab_both request-3s
llmlab_access 2 | tee "${LLMLAB_DIR:?run the Setup block first}/files/access-request-3s.txt"
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"60s"}]'
llmlab apply -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: BackendTrafficPolicy
metadata:
  name: idle-limit
spec:
  targetRefs:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    name: llm-route
  timeout:
    http:
      streamIdleTimeout: 2s
EOF
llmlab wait --for=jsonpath='{.status.ancestors[0].conditions[?(@.type=="Accepted")].status}'=True \
  backendtrafficpolicy/idle-limit --timeout=60s
sleep 15
llmlab_both idle-2s
llmlab_access 2 | tee "$LLMLAB_DIR/files/access-idle-2s.txt"
```

<details>
<summary>Compare your predictions with the results</summary>

| | Streamed | Not streamed |
|---|---|---|
| Request timeout 3s | `HTTP 200`, then cut off: `curl exit 18` (transfer closed with data outstanding), no `[DONE]` | `HTTP 504` after 3 seconds |
| Request timeout 60s, idle timeout 2s | Finishes: `HTTP 200`, `curl exit 0`, `[DONE]` | `HTTP 504` after 2 seconds |

If a row on your cluster shows an earlier case's result instead, such as both requests finishing, the proxy had not applied the change yet. Run `llmlab delete backendtrafficpolicy idle-limit`, and then the whole block again; without the delete, the idle limit would still apply to the 3-second case.

Read the first access log again. Its first line says `HTTP 200` with the flag `UT`, upstream request timeout. The proxy recorded a success status and a failure flag for the same request, which is why an alert on status codes misses it. The idle timeout did the opposite job: it left the healthy stream alone, because a token arrived every 0.2 seconds, and ended the silent request, which was equally healthy. The second log shows the difference too: the ended request carries the flag `SI`, stream idle timeout, and the stream carries none. An idle timeout can tell a slow answer from a stuck server only when the client streams, and only once tokens have started. This stream's first token took half a second; with a long queue or prompt it could exceed 2 seconds, and the same limit would cut a healthy stream.

</details>

Remove the policy and the delays before the next task:

```bash
llmlab delete backendtrafficpolicy idle-limit
for llmlab_pod in sim-0 sim-1; do
  llmlab exec client -- curl -sS -o /dev/null -w "$llmlab_pod back to normal (HTTP %{http_code})\n" -H 'Content-Type: application/json' \
    "http://$llmlab_pod.sim:8000/admin/config" -d '{"latencies":{"time-to-first-token":"0s","inter-token-latency":"0s"}}'
done
```

### Task 7: Refuse the Right Requests

Create two objectives: `chat`, which must be served, and `batch`, which may be dropped. Then make *both* Pods report ten waiting requests.

```bash
llmlab apply -f - <<'EOF'
apiVersion: llm-d.ai/v1
kind: InferenceObjective
metadata:
  name: chat
spec:
  priority: 10
  poolRefs:
  - name: sim-pool
---
apiVersion: llm-d.ai/v1
kind: InferenceObjective
metadata:
  name: batch
spec:
  priority: -1
  poolRefs:
  - name: sim-pool
EOF
llmlab get inferenceobjectives
llmlab_objective() {  # usage: llmlab_objective <name> <objective>
  echo "--- $1: $2"
  llmlab_send 5 short -H "x-llm-d-inference-objective: $2" | tee "${LLMLAB_DIR:?run the Setup block first}/files/objective-$1-$2.txt"
}
sleep 3
llmlab_objective idle batch
llmlab_report sim-0 0 10 0.05; llmlab_report sim-1 0 10 0.05; sleep 3
llmlab_objective saturated batch
llmlab_objective saturated chat
```

Expected results: with idle Pods, `batch` is served like anything else. With both Pods saturated, all five `batch` requests get `429 rejected-saturated`, with no Pod name because no Pod saw them, and all five `chat` requests get `200`.

Now the case from the lesson. sim-0 reports 40 waiting requests and sim-1 is completely idle. There is a free Pod. Calculate the pool's saturation, then predict: is a `batch` request served?

```bash
llmlab_report sim-0 0 40 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
llmlab_objective one-busy batch
llmlab_objective one-busy chat
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05
```

<details>
<summary>Check your prediction</summary>

`batch` is refused, all five times, although sim-1 is idle. The larger ratio for sim-0 is `40 / 5 = 8`. For sim-1 it is `0.05 / 0.8`, about 0.06. The average is about 4, well above 1, so the pool counts as saturated. `chat` is served by sim-1, because the router still sees the individual Pods.

This is a property of averaging, not a bug, and it is worth knowing before an incident: one badly overloaded Pod can shed your batch work while others have room. When `429 rejected-saturated` appears although most Pods look idle, look at each Pod's queue.

</details>

Finally, limit a tenant. This policy allows requests with `x-tenant-id: free` three times an hour on this route.

```bash
llmlab apply -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: BackendTrafficPolicy
metadata:
  name: tenant-limit
spec:
  targetRefs:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    name: llm-route
  rateLimit:
    local:
      rules:
      - clientSelectors:
        - headers:
          - name: x-tenant-id
            value: free
        limit:
          requests: 3
          unit: Hour
EOF
llmlab wait --for=jsonpath='{.status.ancestors[0].conditions[?(@.type=="Accepted")].status}'=True \
  backendtrafficpolicy/tenant-limit --timeout=60s
sleep 5
echo '--- tenant free'; llmlab_send 6 short -H 'x-tenant-id: free' | tee "${LLMLAB_DIR:?run the Setup block first}/files/tenant-free.txt"
echo '--- tenant paid'; llmlab_send 6 short -H 'x-tenant-id: paid' | tee "$LLMLAB_DIR/files/tenant-paid.txt"
llmlab delete backendtrafficpolicy tenant-limit
```

Expected results: tenant `free` gets three `200` answers and three `429` responses *without* a reason header. Tenant `paid` gets six `200` answers. Compare the two kinds of `429` in this task: one carries `rejected-saturated` from the picker, and the other comes from the proxy's rate limit. A client should back off for both, but you would fix them in different places.

### Task 8: Diagnose Three Faults

Three changes reach this cluster, one at a time. Each breaks the route in a different way. For each one, collect the same evidence with `llmlab_triage` and name the fault *before* you open the answer. Use the troubleshooting order from the lesson: conditions, response, access log, picker, model servers.

```bash
llmlab_triage() {  # usage: llmlab_triage <name>
  {
    echo "--- $1: responses"; llmlab_send 5 short
    echo "--- $1: conditions"; llmlab_status
    echo "--- $1: access log"; llmlab_access 1
    echo "--- $1: pods"; llmlab get pods --show-labels --no-headers | awk '{print $1, $2, $3, $NF}'
  } | tee "${LLMLAB_DIR:?run the Setup block first}/files/triage-$1.txt"
}
llmlab patch inferencepool sim-pool --type=merge -p '{"spec":{"selector":{"matchLabels":{"app":"simm"}}}}'
llmlab_settle failing
llmlab_triage first
```

<details>
<summary>Diagnosis and repair for the first fault</summary>

The responses are `503 rejected-no-endpoints`. Every condition is `True`, and the picker is running, since it wrote the reason. So the picker answered, and said that it had nobody to choose. That points at membership: compare the pool's selector with the Pods' labels. The pool selects `app=simm`; the Pods carry `app=sim`. The picker's log says the same thing in its own words.

```bash
llmlab get inferencepool sim-pool -o jsonpath='pool selects {.spec.selector.matchLabels}{"\n"}'
llmlab logs deployment/sim-pool-epp | grep -o 'failed to find endpoint candidates[^"]*' | tail -n 1
llmlab patch inferencepool sim-pool --type=merge -p '{"spec":{"selector":{"matchLabels":{"app":"sim"}}}}'
llmlab_settle working
LLMLAB_REPAIR_FIRST=$(llmlab_send 5 short) && echo "$LLMLAB_REPAIR_FIRST"
```

After the repair, all five requests return `200`. No condition changed at any point: the API does not report "this selector matches nothing" on the pool. The pool's `FailOpen` is not about this case either. The API reference describes it for a picker that is non-responsive, and this one responded, with a refusal.

</details>

The second change:

```bash
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"sim-poool"}]'
llmlab_settle failing
llmlab_triage second
```

<details>
<summary>Diagnosis and repair for the second fault</summary>

The responses are `500` with no reason header, so the picker did not write them. This time a condition disagrees: the route shows `ResolvedRefs=False (BackendNotFound)`, and the pool has lost its parent. The access log confirms that the proxy answered by itself: `direct_response`, no upstream. The route names a pool that does not exist. This is the easy fault, and the reason to read conditions first.

```bash
llmlab get httproute llm-route -o jsonpath='{range .status.parents[*].conditions[?(@.type=="ResolvedRefs")]}{.message}{"\n"}{end}'
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"sim-pool"}]'
llmlab_settle working
LLMLAB_REPAIR_SECOND=$(llmlab_send 5 short) && echo "$LLMLAB_REPAIR_SECOND"
```

After the repair, all five requests return `200`.

</details>

The third change removes the picker. Two things you have read now disagree. The pool says `failureMode: FailOpen`, so the gateway should choose a Pod itself. The lesson's troubleshooting table gives `500` for a missing picker. Decide which one you expect clients to see here, and which piece of evidence would settle it, before you run the block:

```bash
llmlab scale deployment sim-pool-epp --replicas=0
llmlab wait --for=delete pod -l llm-d-router-gateway=sim-pool-epp --timeout=180s
sleep 5
llmlab_triage third
echo "failureMode: $(llmlab get inferencepool sim-pool -o jsonpath='{.spec.endpointPickerRef.failureMode}')"
echo '--- the plain route while the picker is gone'
llmlab_send 5 short -H 'x-lab-backend: service' | tee "${LLMLAB_DIR:?run the Setup block first}/files/triage-plain.txt"
```

<details>
<summary>Diagnosis and repair for the third fault</summary>

The responses are `500` again, but every condition is `True`, including the pool's `ResolvedRefs`. That combination sends you to the access log, where the details begin with `ext_proc_error`: the proxy asked the picker and got no connection. There is no upstream, and the Pod list has no `sim-pool-epp`. The plain route still answers, so the model servers and the gateway are healthy.

The pool says `FailOpen`, which should have let the gateway choose a Pod itself. It did not. In this release of the gateway's extension, the filter it builds for a pool sets Envoy's `failure_mode_allow` to false and does not read the pool's field, which is consistent with what you see. In this repository's feasibility trial, Istio 1.32.2 served every request in the same situation. The lesson is not that one product is wrong. It is that a field states an intent, and only a test shows what your gateway does with it. <!-- exam-version-literal: example 1.32 -->

```bash
llmlab scale deployment sim-pool-epp --replicas=1
llmlab rollout status deployment/sim-pool-epp --timeout=180s
llmlab_settle working
LLMLAB_REPAIR_THIRD=$(llmlab_send 5 short) && echo "$LLMLAB_REPAIR_THIRD"
```

Once the picker is back, all five requests return `200`, without any change to the route or the pool.

</details>

### Record What Ran

Keep a record of the exact images and releases, so that you can compare your run with a later one. The `initContainerStatuses` part matters because sidecars that run as restartable init containers appear only there.

```bash
llmlab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
llmlab_helm list -A
llmlab get crd httproutes.gateway.networking.k8s.io -o jsonpath='Gateway API {.metadata.annotations.gateway\.networking\.k8s\.io/bundle-version} {.metadata.annotations.gateway\.networking\.k8s\.io/channel}{"\n"}'
```

Expected results: the images for the gateway, its extension, the picker, the simulator and the client with their digests, four Helm releases, and `Gateway API v1.6.1 experimental`.

### Prediction and Transfer Cards

Use these cards to practise the troubleshooting outcome on cases the tasks did not run. Decide what you would expect, and the next command, before you open each answer.

**Card A.** A teammate moves the model servers' metrics to a separate port, 9400, and leaves inference on 8000. The pool is unchanged. Requests to the Pods still work. The picker scrapes the target port.

<details>
<summary>Check what happens to routing</summary>

The picker no longer gets fresh queue and cache numbers from any Pod, so its load scorers have nothing current to compare. Requests may well still succeed, because this picker's filter falls back to all endpoints when every one is stale. That makes the fault quiet: routing goes on without load information, and saturation, which counts missing metrics as full by default, can shed your low-priority traffic at any load. Check that `/metrics` answers on the port the picker scrapes, then read the picker's log or its own metrics for stale endpoints. Fix the scrape port in the picker's configuration, or put metrics back on the serving port.

</details>

**Card B.** After a release, users of a chat route report that roughly one answer in three comes from the wrong model. Every response is `200`. The route's and the pool's conditions are all `True`, the picker is healthy, and its log shows sensible scores for three endpoints. Last week there were two.

<details>
<summary>Check what to compare</summary>

Compare the pool's selector with every Pod it matches: read `spec.selector.matchLabels`, then run `kubectl get pods -l <that label> --show-labels`. A pool is only a label selector, so any Pod in the namespace that carries the label joins it. Here a different model server was probably deployed with the same label. It must also announce the same served model name, or it would refuse the requests. Nothing reports an error, because the Pod exists, accepts the request and publishes the same metrics; the picker scores load, not whether the Pod runs the right model. Give each interchangeable set of servers its own label, and select on that. This is the opposite of a selector that matches nothing, and it is harder to see because every status looks healthy.

</details>

### Success Criteria

- [ ] Installed a gateway that supports `InferencePool`, and explained the three things a gateway needs before a new backend kind works.
- [ ] Showed from the status of the route and the pool that every reference resolved, and explained why the pool's status was empty before the route existed.
- [ ] Predicted the five single-signal cases, and explained each result from the filter and the logged scores.
- [ ] Calculated where prefix affinity gives way to load, and confirmed it.
- [ ] Explained why a request timeout and an idle timeout fail streamed and non-streamed answers differently, and found the cut stream in the access log.
- [ ] Explained why `batch` requests were refused while one Pod was idle, and told the two kinds of `429` apart.
- [ ] Diagnosed all three faults from evidence, and stated what `FailOpen` did on this gateway.

### Cleanup

Remove only what Setup created: this run's kind cluster, which also removes every object the exercise created inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `LLMLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `LLMLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, downloads, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
llmlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${LLMLAB_CREATED:-} == true && -n ${LLMLAB_CLUSTER:-} && -d ${LLMLAB_DIR:-} && -n ${LLMLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LLMLAB_DIR =~ ^/tmp/ckne-llmlab\.[[:alnum:]]{8}$ ||
    $LLMLAB_CLUSTER != "ckne-llmlab-$(printf %s "${LLMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LLMLAB_DIR and $LLMLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$LLMLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$LLMLAB_DOCKER_ID" ]]; then
    echo "The daemon record $LLMLAB_DIR/docker-id is missing or differs from LLMLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run llmlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LLMLAB_CLUSTER" --kubeconfig "$LLMLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LLMLAB_DIR until deletion of $LLMLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$LLMLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $LLMLAB_CLUSTER; run llmlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$LLMLAB_DIR/cache" "$LLMLAB_DIR/helm" "$LLMLAB_DIR/files" && rm -f -- "$LLMLAB_DIR/kubeconfig" && if ! extra=$(find "$LLMLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $LLMLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$LLMLAB_DIR/docker-id" && rmdir -- "$LLMLAB_DIR" || { printf '%s\n' "$recorded" > "$LLMLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $LLMLAB_CLUSTER and $LLMLAB_DIR."
  unset LLMLAB_CREATED LLMLAB_CLUSTER LLMLAB_DIR LLMLAB_DOCKER_ID LLMLAB_URL LLMLAB_WATCH_BEFORE LLMLAB_WATCH_AFTER \
    LLMLAB_PREFIX LLMLAB_HOT LLMLAB_PICK_QUEUE LLMLAB_PICK_BOTH LLMLAB_REPAIR_FIRST LLMLAB_REPAIR_SECOND LLMLAB_REPAIR_THIRD \
    llmlab_minor llmlab_helm_version llmlab_pod
  unset -f llmlab llmlab_helm llmlab_get llmlab_status llmlab_send llmlab_settle llmlab_report llmlab_scores llmlab_case llmlab_both \
    llmlab_access llmlab_objective llmlab_triage
}
if ! llmlab_cleanup; then
  echo "llmlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-llmlab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$LLMLAB_DIR/kubeconfig" "$LLMLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `LLMLAB_DIR=...`, `LLMLAB_CLUSTER=...` and `LLMLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-llmlab.*` shows run directories, and each cluster name is `ckne-llmlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `LLMLAB_DOCKER_ID=$(<"$LLMLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `LLMLAB_DIR` and `LLMLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `LLMLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-22. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-2.1-llm-traffic-routing.json`, checks the stated results on every run.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — Advanced Traffic Management at 20%, and the competency "Optimizing LLM Traffic".
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the featured tools list and "you will NOT be tested on deep, tool-specific knowledge unless it is referenced in the domains and competencies". [LF Certification Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites.
- [Kubernetes blog: Introducing Gateway API Inference Extension](https://kubernetes.io/blog/2025/06/05/introducing-gateway-api-inference-extension/) (June 2025) — LLM sessions "long-running, resource-intensive, and partially stateful"; the request flow; the benchmark with comparable throughput and lower latency at higher request rates; the older `InferenceModel` resource.
- [Istio: Kubernetes Gateway API Inference Extension](https://istio.io/latest/docs/tasks/traffic-management/ingress/gateway-api-inference-extension/) — the walkthrough within the exam's allowed documentation, and the control-plane setting that enables support.
- [Inference Extension: InferencePool](https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/) and [API overview](https://gateway-api-inference-extension.sigs.k8s.io/concepts/api-overview/) — the pool's purpose and fields, members sharing compute configuration, accelerator, base model and model server, `endpointPickerRef` optional since v1.5.0, the `ext_proc` integration, and the current resource list.
- [`InferencePool` v1 types, v1.6.2](https://github.com/kubernetes-sigs/gateway-api-inference-extension/blob/v1.6.2/api/v1/inferencepool_types.go) — same-namespace selection, `FailOpen` and `FailClose` (the default), `status.parents`, the `Accepted` and `ResolvedRefs` conditions, and the comment that `endpointPickerRef` "is still required by most implementations".
- [Inference Extension v1.6.0 release notes](https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/tag/v1.6.0), [FAQ](https://gateway-api-inference-extension.sigs.k8s.io/faq/) and [implementations](https://gateway-api-inference-extension.sigs.k8s.io/implementations/gateways/) — the move of the Endpoint Picker to llm-d, the removed alpha APIs, the planned move into Gateway API, and the conformant gateways.
- [Gateway API specification](https://gateway-api.sigs.k8s.io/reference/api-spec/main/spec/) and [HTTP timeouts guide](https://gateway-api.sigs.k8s.io/guides/user-guides/http-timeouts/) — `timeouts.request` for the whole transaction, `"0s"` to disable it, and implementation-specific behaviour when it is unset; `backendRefs` group and kind.
- [vLLM: Optimization and Tuning](https://docs.vllm.ai/en/stable/configuration/optimization/) — compute-bound prefill, memory-bound decode, and preemption with recomputation when KV-cache space runs out. [vLLM: Automatic Prefix Caching](https://docs.vllm.ai/en/stable/features/automatic_prefix_caching/) — reuse of a shared prefix's cache. [vLLM: Metrics](https://docs.vllm.ai/en/stable/design/metrics/) — `vllm:num_requests_waiting`, `vllm:kv_cache_usage_perc` as a fraction, TTFT and TPOT.
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy's choice of a backend for each connection.
- [Envoy Gateway v1.10: Load Balancing](https://gateway.envoyproxy.io/v1.10/tasks/traffic/load-balancing/) — least request as the default. [Local Rate Limit](https://gateway.envoyproxy.io/v1.10/tasks/traffic/local-rate-limit/) — limits per Envoy instance. [API reference](https://gateway.envoyproxy.io/v1.10/api/extension_types/) — `streamIdleTimeout`, `connectionIdleTimeout`, retries disabled unless set, and the default retry conditions. [`route.go` at v1.10.1](https://github.com/envoyproxy/gateway/blob/v1.10.1/internal/xds/translator/route.go) — the idle timeout it derives from a route's request timeout. [v1.10.1 release notes](https://gateway.envoyproxy.io/news/releases/notes/v1.10.1/). <!-- exam-version-literal: example 1.10 -->
- [Envoy: How do I configure timeouts?](https://www.envoyproxy.io/docs/envoy/latest/faq/configuration/timeouts) — the 15-second default route timeout, its effect on streaming responses, the idle timeout, and the per-try timeout that applies only until the response starts. [Envoy: Substitution formatter](https://www.envoyproxy.io/docs/envoy/latest/configuration/advanced/substitution_formatter) — the `UT` and `SI` flags.
- [RFC 9110, HTTP Semantics, section 9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) — idempotent methods and "A proxy MUST NOT automatically retry non-idempotent requests."
- [llm-d-router v1.1.0: architecture](https://github.com/llm-d/llm-d-router/blob/v1.1.0/docs/architecture.md) — filter, score, pick, and the default saturation filter. [`utilization-detector`](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/framework/plugins/flowcontrol/saturationdetector/utilization/README.md) — thresholds 5 and 0.8, the averaged saturation, stale metrics, the fallback, and the thundering herd. [`queue-scorer`](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/framework/plugins/scheduling/scorer/queuedepth/queue.go), [`prefix-cache-scorer`](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/framework/plugins/scheduling/scorer/prefix/README.md), [approximate prefix producer](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/framework/plugins/requesthandling/dataproducer/approximateprefix/README.md) and [max score picker](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/framework/plugins/scheduling/picker/maxscore/README.md) — the scoring rules and the tie rotation. [Admission](https://github.com/llm-d/llm-d-router/blob/v1.1.0/pkg/epp/requestcontrol/admission.go) — negative priorities rejected at saturation 1.0. [`InferenceObjective` types](https://github.com/llm-d/llm-d-router/blob/v1.1.0/apix/v1/inferenceobjective_types.go) — priority 0 for a request that names no objective. [Operations](https://github.com/llm-d/llm-d-router/blob/v1.1.0/docs/operations.md) — replica modes.
- [Agent Router v1.3: compatibility](https://theagentrouter.ai/docs/compatibility/), [HTTPRoute with InferencePool](https://theagentrouter.ai/docs/capabilities/inference/httproute-inferencepool/) and [usage-based rate limiting](https://theagentrouter.ai/docs/capabilities/traffic/usage-based-ratelimiting/) — the rename, the Envoy Gateway requirement, one pool for each rule on Envoy Gateway v1.10, and token usage charged after the response. [`inferencepool.go` at v1.3.0](https://github.com/theagentrouter/agent-router/blob/v1.3.0/internal/extensionserver/inferencepool.go) — the filter's `FailureModeAllow: false`, and the processing modes that send request and response bodies to the picker. <!-- exam-version-literal: example 1.10 -->
- [llm-d-inference-sim v1.1.0](https://github.com/llm-d/llm-d-inference-sim/blob/v1.1.0/README.md) and its [configuration guide](https://github.com/llm-d/llm-d-inference-sim/blob/v1.1.0/docs/configuration.md) — what the simulator imitates, reported metrics set at runtime, and the `x-inference-pod` response header.
- [CKNE lab feasibility report](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.1-2.2.md) — the Istio comparison run, including its `FailOpen` result.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins.

## Next Module

[Module 2.2: Routing to Expose Networks & Cluster Egress Gateways](/k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways/) turns from traffic inside the cluster to its edges: routing that exposes cluster networks, and egress gateways that control how traffic leaves.
