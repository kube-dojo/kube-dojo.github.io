---
title: "Module 0.1: CKNE Exam Strategy, Environment & Allowed Docs"
slug: k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment
sidebar:
  order: 11
---
> **Complexity**: `[MEDIUM]` - Exam mechanics, layered triage and pacing under a clock
>
> **Time to Complete**: 45-60 minutes for the reading; allow about 50 minutes more for the hands-on drill. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: CKA-level Kubernetes administration, the [CKNE hub](/k8s/ckne/) and [Part 0 overview](/k8s/ckne/part0-exam-readiness/), [CKA 0.4: kubernetes.io Navigation](/k8s/cka/part0-environment/module-0.4-k8s-docs/) and [CKA 0.5: Exam Strategy - Three-Pass Method](/k8s/cka/part0-environment/module-0.5-exam-strategy/)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on drill pins the Kubernetes 1.37 kind node image, the exam's version when the drill was last proven. If the exam version shown here is newer, the drill has not yet been proven on it; the commands and objects it uses are expected to be the same. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Execute** the CKNE host workflow for one task: reach the designated host, confirm where you are, raise privileges only where the task needs them, and return to the base system before the next task.
- **Classify** a networking fault by layer from the exact error a contract check prints, and **choose** the first piece of evidence to collect at that layer.
- **Diagnose and repair** three stacked faults, each in a different layer, by rerunning one contract check until it passes.
- **Locate** an answer in the allowed resources (the Kubernetes documentation and blog, the Cilium and Istio documentation, the task's Quick Reference and the host's man pages) and **evaluate** whether that source matches the exam cluster's version.
- **Plan** a three-pass time budget for 15-20 tasks in 2 hours, and **decide** when to stop working on a task and move on.

---

## Why This Module Matters

CKNE tasks are networking problems, and a networking problem does not announce its layer. "The client cannot reach the service" can be a Corefile, a Service selector, a kube-proxy rule, a NetworkPolicy, a Gateway route or a firewall rule on one node. Each of those has its own owner and its own evidence, as the layer map below shows. If you guess the layer, you spend the task's minutes reading the wrong objects. If you read the error, you can rule layers out before you open anything.

The exam environment has rules of its own. Every task runs on a designated host that you reach over SSH, and the base system you start from has none of the task tools; the CKA and CKAD instructions describe the same host model. The allowed documentation is where CKNE differs from the CKA: it adds the Cilium and Istio sites to the Kubernetes documentation, the Kubernetes Blog and each task's Quick Reference box, and it leaves out the Helm and Gateway API sites that the CKA list includes. None of this is hard. Learn it before exam day, not during the exam.

Hypothetical scenario: a task says that a client Pod must reach the `web` Service by name. You open the Service manifest, then a NetworkPolicy, then the kube-proxy logs. Twelve minutes later you notice that the client's error was `Could not resolve host`. The Service was never the problem, because the name was never resolved. This module trains a different habit: write the contract check first, read its error, name the layer, collect evidence there, fix it, and run the check again.

---

## Exam Knowledge and Lab Scaffolding

The drill at the end runs on kind. kind has no SSH hosts, so some lab steps only imitate the exam environment on your machine. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| `docker exec <node> ...` | kind's way to run a command on a node, because a kind node is a container, where you are already root | `ssh <host>` as the task's infobox says, then `sudo -i` or `sudo <command>` where the task needs root |
| The `drill` helper | A wrapper around `kubectl` that pins this run's kubeconfig, context and namespace | `k` (the preinstalled alias), against the cluster the host's configuration points to |
| The fault-injection block | Lab setup that breaks the cluster on purpose | The exam's cluster arrives with its own faults |
| `curlimages/curl` client Pod and `agnhost` web Pods | Illustrative workloads that give the lab a client and a server | Whatever workloads the task names |
| `curl` exit codes, EndpointSlices, the Corefile, `iptables -L -v`, `man` | Exam knowledge | The same tools and objects |

The tool names in this module fall into two groups as well. The competencies name some tools directly: `iptables`, `ip`, `tcpdump`, kube-proxy, CoreDNS and the Gateway API. The Linux Foundation's list of featured tools (Istio, Cilium, Envoy, Gateway API, Hubble, Prometheus, Helm, Jaeger, cert-manager) is introduced as "examples of what may be included in the CKNE exam", with the note that "you will NOT be tested on deep, tool-specific knowledge unless it is referenced in the domains and competencies". For a featured tool, learn what it does and where its documentation answers your question.

---

## The Exam Environment

### Exam snapshot

> **Exam snapshot - as of 2026-12, checked 2026-12-21. Exam rules change; recheck the [Important Instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne), [Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) and [FAQ](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ckne) before you book and again before exam day.**
>
> | Aspect | What the Linux Foundation states |
> |---|---|
> | Tasks and time | "The exams consist of 15-20 performance-based tasks." "Candidates have 2 hours to complete the CKNE exam." |
> | Passing score | "a score of 67% or above must be earned to pass" |
> | Scoring | "exams are scored automatically"; the score report arrives by email within 24 hours |
> | Kubernetes version | Kubernetes {{exam-version ckne}}, aligned with the newest minor "within approximately 4 to 8 weeks of the K8s release date" |
> | Where you work | "You must complete each task in this exam on a designated `host`." |
> | Tools on each SSH host | `kubectl` with the `k` alias and Bash autocompletion; `yq` "for YAML processing"; `curl` and `wget` "for testing web services"; `man` "and man pages for further documentation" |
> | Tools on `base` | None of the above |
> | Allowed sites, in the browser inside the exam's remote desktop | `https://kubernetes.io/docs`, `https://kubernetes.io/blog/`, `https://docs.cilium.io/`, `https://istio.io/latest/docs/`, and the task's Quick Reference box |
> | Also allowed | The exam content instructions presented in the command line terminal, documents installed by the distribution under `/usr/share`, and packages that are part of the distribution |
> | Practice | Two Killer.sh simulator attempts per exam registration, each with 36 hours of access |
> | Timer | It cannot be paused, and lost time is not added back after a connection loss |

The official pages we checked do not say how tasks are weighted, whether a partly finished task earns points, or how the interface lets you move between tasks. Do not plan on any of those. The FAQ says the Killer.sh simulator lets you "experience the exam environment", so rehearse navigation and the host workflow there.

### The host model

Each task starts on the base system and ends there. The task's infobox gives you the SSH command for its host:

```text
  Remote desktop (Firefox for the allowed docs, a Linux terminal)
  +--------------------------------------------------------------------+
  |  base  (hostname "base"; no kubectl, yq, curl or man)              |
  |    |                                                               |
  |    |  ssh <host from the task's infobox>                           |
  |    v                                                               |
  |  host  kubectl + k alias, yq, curl, wget, man                      |
  |    |   sudo -i  -> root shell   |  sudo <command> -> one command   |
  |    |                                                               |
  |    |  exit (leave the root shell first, if you opened one)         |
  |    v                                                               |
  |  base  -> next task: ssh to that task's host                       |
  +--------------------------------------------------------------------+
```

A task-start routine that follows these rules looks like this:

```text
base$ ssh <host>          # copy the exact command from the task's infobox
host$ hostname            # confirm you are on the host the task names
host$ k get nodes         # confirm which cluster kubectl talks to
host$ ...                 # write the contract check, work, verify
host$ exit                # back to base before you open the next task
base$
```

Three rules from the Important Instructions shape it. "Nested ssh is not supported", so you never `ssh` from one host to another; you `exit` to base first. You must not reboot `base`, because "Rebooting the base system will NOT restart your exam environment." And everything you need is on the host, because "all tasks on this exam must be completed on a designated `SSH` host".

Two consequences are easy to miss. First, anything you set in a shell (a variable, an alias, a `cd`) is gone when you `exit`. Do not build an elaborate shell setup at the start; the `k` alias and completion are already there. Second, the instructions describe the tools as installed for the SSH hosts, but they do not say what a root shell from `sudo -i` contains. If you open one, check before you rely on it: `type k` shows whether the alias exists, and `kubectl get nodes` shows whether root has a kubeconfig that works. When you need root for a single node command, such as `iptables` or `tcpdump`, `sudo <command>` from your own shell keeps your user's environment for everything else.

### Terminal and editor keys

These come from the Important Instructions and cost real time when you meet them on exam day:

| Situation | What to do |
|---|---|
| Copy or paste inside the Linux terminal | `Ctrl+Shift+C` and `Ctrl+Shift+V`, or the right-click menu |
| Copy or paste in other remote desktop applications | `Ctrl+C` and `Ctrl+V` |
| You reach for `Ctrl+W` (in Bash and vim, delete the previous word) | "Use Ctrl+Alt+W instead of Ctrl+W.", because "Ctrl+W is a keyboard shortcut that will close the current tab in Google Chrome." The PSI Secure Browser that shows the exam is Chrome-based |
| Start typing in vim | Type `i`; the INSERT key is prohibited in the remote desktop |
| Find a term on a long documentation page | `Ctrl+F` in Firefox opens Find in Page |

### Shell tools you can count on

`kubectl`, `yq`, `curl` and `man` are on every host. For networking checks they look like this:

```bash
# On the exam hosts the alias and completion already exist. To practise the same
# way on your own Bash shell, use the lines the kubectl Quick Reference gives
# (completion needs the bash-completion package):
source <(kubectl completion bash)
alias k=kubectl
complete -o default -F __start_kubectl k
# k: kubectl, with completion.
k get endpointslices -l kubernetes.io/service-name=web
# yq: pull one field out of a manifest or live object.
k get service web -o yaml | yq '.spec.selector'
# curl: print only the status code and fail fast. Service names resolve inside Pods, not in the host's shell, so ask for the address.
curl -sS -o /dev/null -w '%{http_code}\n' --connect-timeout 3 "http://$(k get service web -o jsonpath='{.spec.clusterIP}')/"
# man: reference pages on the host, including curl's exit codes.
man curl
```

The instructions do not say which `yq` implementation or version the hosts carry, so run `yq --version` once before you write anything beyond a simple path like the one above.

> **Pause and predict:** you open a root shell with `sudo -i` on a task's host, type `k get pods`, and Bash answers `k: command not found`. Have you reached the wrong host?

<details>
<summary>Reveal the answer</summary>

Not necessarily. The instructions promise the `k` alias for the SSH hosts, but an alias lives in one user's shell configuration, and `sudo -i` starts a login shell for root with root's configuration. Check `hostname` to confirm the host, then either use `kubectl` directly (and confirm root has a kubeconfig with `kubectl get nodes`), or leave the root shell and run only the commands that need root through `sudo`.

</details>

---

## The Allowed Resources

### What you may open

The Resources Allowed page lists the CKNE sources. Open them in "the browser within the VM", never in a browser on your own computer: "Candidates are not allowed to have other applications or browser windows running except the one on which the Exam is being shown."

| Source | What it answers well | How to search it |
|---|---|---|
| [Kubernetes documentation](https://kubernetes.io/docs/) | Object fields and YAML, Service and DNS behavior, debugging walkthroughs | The site search, opening only results on the allowed sites: "using the search function on https://kubernetes.io/docs/ is allowed, but you must not open external search results" |
| [Kubernetes Blog](https://kubernetes.io/blog/) | What changed in a release, and design background for a feature | Posts are organized by date; the release announcement for the exam's minor lists its enhancements |
| [Cilium documentation](https://docs.cilium.io/) | Helm values, `cilium-dbg` commands, policy and Hubble | The allowed link opens the `stable` documentation |
| [Istio documentation](https://istio.io/latest/docs/) | Traffic management, security and diagnostic tasks, configuration reference | `latest` documents the newest Istio release |
| The task's Quick Reference box | "links to documentation for various tools that might be needed to solve a task" | Read it before you open anything else |
| Man pages and `/usr/share` on the host | Exact flags for `ip`, `iptables`, `tcpdump`, `curl` | `man <tool>`, then `/` to search inside the page |

The allowance "includes all available language translations" of these sites, but the Linux Foundation recommends the English version "as it is the most up-to-date". For finding things on kubernetes.io quickly, [CKA 0.4](/k8s/cka/part0-environment/module-0.4-k8s-docs/) covers the site's structure and search. The rest of this section covers what is different for CKNE.

### Version skew between the docs and the exam

The documentation can be ahead of the exam. `kubernetes.io/docs` documents the newest Kubernetes minor, while the exam follows "within approximately 4 to 8 weeks", so for weeks at a time the allowed docs describe a newer minor than the exam cluster (the Version Snapshot below shows the gap on the day we checked). The site keeps "documentation for the current and previous 4 versions of Kubernetes", but the older versions live on separate hosts named `vX-YY.docs.kubernetes.io`, and those hosts are not on the CKNE list. The Istio and Cilium links point to `latest` and `stable` in the same way.

The documentation you are allowed to read may therefore describe a newer release than the cluster in front of you. Two habits handle that. Read the feature-state note at the top of a section, and check the cluster's own schema with `k explain` before you rely on a new field. For a Cilium or Istio command, check the installed version on the host first, for example from the agent's image tag in `k -n kube-system get daemonset cilium -o wide`, and treat a flag the installed version rejects as a version difference, not a typo.

### Where the Kubernetes Blog earns its place

The Kubernetes Blog is allowed for CKNE, and it answers a question the reference pages answer only in part: what changed in a release, and why. A reference page's feature-state note tells you in which version a feature reached its current state. Each minor release also has an announcement post that lists the release's enhancements; the one in the Version Snapshot below has a section on deprecations and removals, with a kube-proxy item in it. Feature posts explain a behavior in depth, such as "NFTables mode for kube-proxy" (2025-02-28). When behavior on the exam cluster differs from what a reference page leads you to expect, read the announcement for the exam's minor, and for the newer minor the docs site documents: a deprecation or a changed default is spelled out there. Then read forward by date, because a later post can revise the plan an announcement gave; the Version Snapshot shows one that did. Use the reference documentation for the YAML itself.

### What is not on the list

Some useful sites are missing for CKNE. `gateway-api.sigs.k8s.io` is listed as "CKA only", and the Helm documentation is listed for CKA and CKAD, so do not follow links from a Kubernetes page to either site unless a task's Quick Reference box gives you the link. The Kubernetes [Gateway API concept page](https://kubernetes.io/docs/concepts/services-networking/gateway/) and the cluster's own schema (`k explain`) are the allowed fallbacks for Gateway API fields. Helm is not among the tools the instructions list for every host; where a task's host has it, `helm <command> --help` is your reference. The CoreDNS website is not on the list either; the Kubernetes page [Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) shows the default Corefile and explains each plugin in it.

> **Pause and predict:** a task asks for an `HTTPRoute` with a header-based match. You know the Gateway API site has a full guide. Where do you look, and what do you check first?

<details>
<summary>Reveal the answer</summary>

Read the task's Quick Reference box first: if it links the Gateway API documentation, that link is allowed for this task. Otherwise use the Kubernetes Gateway API concept page and the cluster itself: `k explain httproute.spec.rules.matches.headers` shows the fields the installed CRD accepts, which is the version that matters. The Gateway API site is listed as "CKA only", so do not open it from a Kubernetes page link.

</details>

---

## Contract-First Triage

### The contract is the end state

Read a CKNE task as an end state to reach: for example, a Pod that reaches a Service by name, a Gateway that routes a path, or a policy that blocks one source and allows another. The FAQ says that exams "are scored automatically"; it does not say how. KubeDojo's advice follows from the task text rather than from a grading rule: the end state the task describes is what you must produce, so write it as a command before you touch anything, and that command becomes your contract check. A good contract check is cheap to run, fails fast and prints an error specific enough to tell you where to look:

```bash
# Contract: Pod "client" in namespace "shop" reaches Service "web" by name on port 80.
k -n shop exec client -- curl -sS --connect-timeout 5 http://web/
```

Then work in a loop: run the contract, read the error, name the layer, collect evidence at that layer, fix it at its owner, and run the contract again. Each fix should change the error or clear it. If the error stays the same after a fix, either the fix did not land yet or the fault was somewhere else.

```mermaid
flowchart TD
    A[Write the contract check from the task text] --> B[Run it]
    B -->|passes| Z[Verify the other stated requirements, exit to base]
    B -->|fails| C[Read the exact error and exit code]
    C --> D[Name the layer the error points to]
    D --> E[Collect evidence with that layer's tools]
    E --> F[Fix it at the owner of that layer]
    F --> B
```

### From error to layer

`curl` is on every host, and its exit codes are documented in `man curl`. Three of them map onto Kubernetes networking layers, once you also read the message that comes with them:

| Exit code and meaning (`man curl`) | What it tells you | Where to look next |
|---|---|---|
| `6` Could not resolve host | A DNS server answered that the name does not exist, or resolution failed outright; nothing below DNS has been tested | The Pod's `/etc/resolv.conf`, the CoreDNS Pods and the `kube-dns` endpoints, then the Corefile |
| `7` Failed to connect to host | The name resolved, and the connection was turned away straight away | A Service without ready endpoints first, then the Service's ports; also a REJECT rule in a firewall, or no route to the address. Add `-v` to see the kernel's reason, such as `Connection refused` |
| `28` Operation timeout | Something did not answer in time, either the DNS lookup or the connection | Rerun with `-v`. No `Trying <address>:<port>...` line: the name never resolved, so treat it as DNS (CoreDNS, its endpoints, or an egress policy or rule that blocks port 53 to `kube-dns`). A `Trying` line: the name resolved and the connection got no reply, so look at the path: a NetworkPolicy, a node firewall rule, a route |
| `0` with an HTTP status such as 404 or 503 | DNS and TCP both worked | The layer 7 hop: a Gateway route, a mesh rule or the application itself (add `-w '%{http_code}'`) |

The `28` row matters because `--connect-timeout` covers name resolution too: in the man page's words, "The connection phase is usually considered complete when the DNS lookup and requested TCP, TLS or QUIC handshakes are done." A DNS fault can therefore end in `28` instead of `6`. Do not rely on the wording of the timeout message to tell the two apart: curl 8.24 has more than one place that reports a timeout before a connection is made, and one of them says `Connection timeout after ... ms` without naming the phase. The verbose output does tell the phases apart, because curl prints its `Trying` line only once it has an address to connect to. In this module's lab, kube-proxy in its iptables mode adds a REJECT rule for a Service with no endpoints, so a client gets exit code `7` straight away rather than a timeout. That is why a refused connection points at the Service first.

The full layer map for CKNE, with the owner and the first evidence for each layer, looks like this. The drill at the end breaks three of its rows and leaves you to find out which:

| Layer | Owner | Typical symptom | First evidence |
|---|---|---|---|
| API and control plane | kube-apiserver, controllers | `k` itself fails, or objects never reconcile | `k get nodes`, `k get events -A --sort-by=.lastTimestamp` |
| Pod network | Container runtime and CNI plugin | Pods stuck in `ContainerCreating`; Pod IPs unreachable | `k describe pod` events, `ip route` on the node ([Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/)) |
| Service datapath | kube-proxy, or an eBPF replacement such as Cilium's | Refused or timed-out ClusterIP while the Pod IP works | EndpointSlices, then the proxy's rules (`iptables-save`, `nft list ruleset`, `cilium-dbg service list`) |
| DNS | CoreDNS | `Could not resolve host` | The Pod's `/etc/resolv.conf`, CoreDNS Pods and endpoints, the Corefile |
| Policy | NetworkPolicy and CNI-specific policy | Timeouts from some sources only | `k get networkpolicy -A`, policy-verdict flows in Hubble where Cilium runs |
| Gateway and mesh | Gateway controller, Envoy, Istio | HTTP errors from a proxy; a route not accepted | `status.conditions` on the Gateway, `status.parents[].conditions` on the route; `istioctl analyze` |
| Node kernel | Netfilter, routes, interfaces | Timeouts on one path; a growing DROP counter | `iptables -L -n -v`, `ip route get`, a bounded `tcpdump` |

The Kubernetes [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) page walks a similar path from the top: "Does the Service exist?", "Any Network Policy Ingress rules affecting the target Pods?", "Does the Service work by DNS name?", "Does the Service work by IP?", "Is the Service defined correctly?", "Does the Service have any EndpointSlices?", "Are the Pods working?", "Is the kube-proxy working?" It is on the allowed list, so you can keep it open as a checklist.

### Fix at the owner, then let the fix land

A fix belongs to whatever owns the broken state. If the Corefile is wrong, fix the `coredns` ConfigMap, not the client Pod's DNS settings. If a Service selector is wrong, fix the Service, not the Pod labels that other objects may depend on. The repair in the drill follows that rule three times.

Some fixes take time to arrive. The Customizing DNS Service page says that after you edit the CoreDNS ConfigMap you should "allow two minutes for your changes to take effect". On an exam clock you can restart the CoreDNS Deployment instead, so that new Pods read the corrected ConfigMap when they start. A restart has its own risk: a new Pod that cannot load the Corefile does not become ready, so watch the rollout, and if it stalls, read the new Pod's logs before you change anything else. Endpoint and proxy-rule updates are not instant either, so rerun the contract until its error changes rather than trusting a single run.

> **Pause and predict:** a contract check returns exit code `28`, and the same request with `-v` shows a `Trying` line for the Service's ClusterIP. You run the same `curl` against one backend Pod's IP and target port from the same client, and it also times out. Which layers can you rule out, and which host do you reach next?

<details>
<summary>Reveal the answer</summary>

DNS worked: the `Trying` line shows that the name resolved to the ClusterIP, and the direct request uses no name at all and still fails. The Service translation is not the cause either, because the direct Pod IP fails in the same way. The fault is on the path to that Pod: a NetworkPolicy that selects it, a firewall rule or route on a node, or the Pod itself. Check `k get networkpolicy -n <namespace>` from your host first, because it costs one command. Then reach the node that runs the backend Pod (`k get pod -o wide` names it) and read its packet counters with `sudo iptables -L -n -v` or a bounded `tcpdump`.

</details>

---

## Pacing: A Three-Pass Budget

Two hours for 15-20 tasks is 6 to 8 minutes per task on average. Networking tasks vary widely: creating a Service is a few commands, while a fault behind two layers takes several rounds of evidence and repair. [CKA 0.5](/k8s/cka/part0-environment/module-0.5-exam-strategy/) explains the three-pass method; this is a CKNE version of the budget. The numbers are KubeDojo's planning suggestions, not exam rules:

| Pass | What you do | Cap per task | Aim to finish by |
|---|---|---|---|
| 1 | Do every task whose contract you can write and meet quickly; for any other task, note its number and the layer you suspect, then move on | About 5 minutes | Minute 50 |
| 2 | Return to tasks with a known path: several objects to write, or one layer to repair | About 10 minutes | Minute 100 |
| 3 | Spend the remaining time on the deepest faults, one at a time | What is left | Minute 115 |
| Last minutes | Start nothing new; rerun the contract checks of tasks you changed in pass 3 | - | Minute 120 |

Five minutes is a ceiling, not a booking. Eighteen tasks at five minutes each would take 90 minutes, so pass 1 fits into 50 only because you leave most of the harder tasks after a minute or two: reach the host, read the task, note its number and the layer you suspect, and `exit`. If minute 50 arrives while some tasks are still unread, do not abandon pass 1. Tighten it: give each unread task about 3 minutes, and keep only what you can finish and verify in that time.

The cap is the decision point. When a task reaches it and the contract still fails, write down the last error and the layer you were in, `exit` to base, and move on. The note matters: in pass 3 you return with a starting point instead of a blank screen. Because the timer cannot be paused, a stuck task costs the same minutes as a solved one.

Two more costs belong in the budget. Each task has its own SSH round trip, so even a task that looks like one command costs you the time to reach the host, verify the result and leave. And documentation lookups on a networking task can span sites (Kubernetes for the object, Cilium or Istio for the tool), so practise those lookups until they take about a minute each, as the Part 0 readiness checklist suggests.

---

## Version Snapshot

> **Landscape snapshot - as of 2026-12, checked 2026-12-21. These sites and projects release often; recheck before relying on specifics.**
>
> | Item | Value on 2026-12-21 |
> |---|---|
> | Exam cluster | Kubernetes {{exam-version ckne}} (Linux Foundation Important Instructions) |
> | `kubernetes.io/docs` | Documents Kubernetes {{kubernetes-latest-stable}}; older minors on `vX-YY.docs.kubernetes.io` |
> | Kubernetes Blog | The announcement for the exam's minor is "Kubernetes v1.37: Garhwal" (2026-08-26); its section "Deprecations, removals and community updates" includes "Deprecation of kube-dns" (the older DNS add-on that CoreDNS replaced; CoreDNS still answers behind the Service named `kube-dns`) and "Deprecating kube-proxy's support for ipvs mode", which expects ipvs mode disabled by default by v1.40 and removed by v1.43. A later post, "Scheduling the removal of the kube-proxy IPVS backend" (2026-11-16), revises that: SIG Network "now plan to remove it in Kubernetes 1.40" <!-- exam-version-literal: example 1.37 1.40 1.43 --> |
> | Istio `latest` docs | Istio 1.32 <!-- exam-version-literal: example 1.32 --> |
> | Cilium docs | The allowed link opens `/en/stable`, whose page title ends in "Cilium 1.20.6 documentation" <!-- exam-version-literal: example 1.20 --> |
> | Drill images | kind v0.33.0 with `kindest/node:v1.37.0`, `registry.k8s.io/e2e-test-images/agnhost:2.68.0`, `curlimages/curl:8.24.0`, each pinned by digest |

---

## Did You Know?

- **The exam expects tools you have not used.** The Important Instructions say that a CKNE "is expected to complete tasks using unfamiliar tools by relying on help and documentation available in the exam". That is why this module trains the lookup as well as the commands.
- **You can make room for long output.** The panel that shows the tasks can be resized by dragging the border between it and the remote desktop, and the "+" and "-" buttons on the secure browser's toolbar change the font size in the remote desktop.
- **Installing a tool on the exam may take more than an install command.** The Exam Technical Instructions warn that "Installation of services and applications included in this exam may require modification of system security policies to successfully complete." If an install of a CNI plugin or a mesh stalls, check what the host's policy allows before you retry it.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Starting the next task's `ssh` from the previous task's host | The previous shell looks like a terminal like any other | Nested SSH is not supported: `exit` to `base` (check with `hostname`), then follow the new infobox |
| Relying on aliases or variables set in an earlier task | They worked a few minutes ago | They die with the SSH session; use the preinstalled `k` and type the rest |
| Assuming a `sudo -i` shell has `k` and a kubeconfig | Tools are described as installed on the host | Check `type k` and `kubectl get nodes` as root, or use `sudo <command>` only for root-only commands |
| Pressing `Ctrl+W` to delete a word | Shell and vim habit | The instructions say to use `Ctrl+Alt+W` instead, because `Ctrl+W` closes the current tab in the Chrome-based secure browser |
| Following a link from kubernetes.io to `gateway-api.sigs.k8s.io` | It is one click from an allowed page | That site is listed for CKA only; use the Quick Reference box, the Kubernetes concept page and `k explain` |
| Copying a field from the docs that the cluster rejects | `kubernetes.io/docs` documents a newer minor than the exam cluster | Check the feature-state note and `k explain` against the cluster |
| Starting with the object the task names instead of the error | The task text mentions a Service, so the Service feels like the problem | Run the contract check first and let its error choose the layer |
| Editing the CoreDNS ConfigMap and testing once | The edit looks right, so the first failure looks like a second fault | Restart CoreDNS or wait for `reload`, then rerun until the error changes |
| Reading every `curl: (28)` as a network path problem | The exit code and even the message can be the same for a DNS timeout and a connection timeout | Rerun with `-v`: no `Trying` line means DNS got no answer, for example because an egress NetworkPolicy blocks port 53 to `kube-dns` |
| Spending 25 minutes on one fault in pass 1 | Each next command feels like the last one | Respect the cap: note the error and layer, `exit`, move on |

---

## Quiz

<details>
<summary>1. You finish a task on host <code>node-a</code> and the next task's infobox says to connect to <code>node-b</code>. You type <code>ssh node-b</code> and it connects. What is wrong, and what should you have done?</summary>

You opened an SSH session from `node-a` to `node-b`, which is nested SSH, and the Important Instructions say "Nested ssh is not supported". Even if the connection opens, you are working in a configuration the exam does not support, and anything that depends on the expected session may not behave as the task assumes. Exit both sessions until `hostname` prints `base`, then run the command from the new task's infobox. Making `exit` and `hostname` the last two commands of every task prevents this.

</details>

<details>
<summary>2. A contract check from a client Pod prints <code>curl: (6) Could not resolve host: web</code>. A colleague suggests checking the Service's EndpointSlices first. Evaluate that order.</summary>

It is the wrong first step. Exit code `6` means the name never resolved, so `curl` never tried to connect. A Service with a ClusterIP resolves to that address whether or not it has endpoints, so its endpoints cannot have caused this error. (A headless Service is the exception, because its name resolves to the Pods' own addresses.) Start with DNS: the client's `/etc/resolv.conf` (nameserver and search domains), whether the CoreDNS Pods are running and ready, whether the `kube-dns` Service has endpoints, and then the Corefile. The EndpointSlices may still be broken too, but you will only see that once the name resolves and the error changes to `7` or `28`.

</details>

<details>
<summary>3. After you fix DNS, the same check prints exit code 7 straight away. The Service exists and its port is 80. What two reads tell you whether the Service layer is at fault, and what do you expect them to show?</summary>

Read the Service's selector and its EndpointSlices: `k get service web -o wide` and `k get endpointslices -l kubernetes.io/service-name=web`. If the EndpointSlice lists no endpoints, compare the selector with the Pod labels from `k get pods --show-labels`. An immediate refusal with no endpoints fits kube-proxy's REJECT rule for a Service without endpoints in iptables mode. If endpoints are listed, read their `ready` condition with `-o yaml`, because the short output does not show it, and then check the Service's `targetPort` against the port the container listens on, because a wrong target port also produces a refusal.

</details>

<details>
<summary>4. A task asks you to change CoreDNS so that a custom domain is forwarded to a specific server. You edit the ConfigMap, run your contract check once, and it still fails. Should you look for a second fault?</summary>

Not yet. The Kubernetes documentation says to allow two minutes after editing the CoreDNS ConfigMap for the change to take effect. Either wait and rerun the check a few times, or restart the CoreDNS Deployment with `k -n kube-system rollout restart deployment/coredns` and wait for the rollout, so that new Pods start with the new Corefile. Look for a second fault only once you know the new configuration is live, for example when the error has changed or the CoreDNS logs show a configuration error.

</details>

<details>
<summary>5. You need the flags for a <code>CiliumNetworkPolicy</code> feature, and the Cilium documentation shows a field that the cluster rejects as unknown. Name two likely causes and the check for each.</summary>

The allowed Cilium link opens the `stable` documentation, which may describe a newer Cilium than the one installed. Check the installed version from the agent's image tag (`k -n kube-system get daemonset cilium -o wide`) and compare it with the version the page describes. The second cause is a mistake in the manifest itself, such as the wrong nesting level, so check the installed CRD's schema with `k explain ciliumnetworkpolicy.spec` and walk down to the field. If the field is not in the installed schema, solve the task with what the installed version offers.

</details>

<details>
<summary>6. Fifty minutes into the exam you have finished 7 of 18 tasks. Task 8 is a Gateway that returns HTTP 503, you have spent 9 minutes on it, and you suspect the backend Service. What do you do, and what do you write down?</summary>

Stop: 9 minutes is past a pass 1 cap of about 5 minutes. Write down the task number, the last error (HTTP 503 from the Gateway), and the layer and object you suspect (the backend Service referenced by the route), then `exit` to base. You are also behind the budget: pass 1 should end at minute 50, and 10 tasks are still unseen. Do not abandon pass 1; tighten it. Skim the remaining tasks with a cap of about 3 minutes each and bank only the ones you can finish and verify at once, which pushes pass 2 later but keeps the cheap points. Protect the last minutes in the budget as planned. In pass 2 you return to Task 8 with a starting point: read the route's `status.parents[].conditions` and the backend Service's EndpointSlices first.

</details>

<details>
<summary>7. Classify each error and name the first evidence to collect: (a) <code>curl: (28)</code> from one namespace and success from another; (b) HTTP 404 with a <code>server: envoy</code> header; (c) a Pod stuck in <code>ContainerCreating</code> with a <code>FailedCreatePodSandBox</code> event.</summary>

(a) Policy: the same destination works from one source and times out from another, which is how a NetworkPolicy that selects the destination and allows only some sources behaves. An egress policy in the failing source's namespace can look the same. Read `k get networkpolicy -A`, then compare the `ingress.from` selectors at the destination and any `egress` rules at the source with the failing request. (b) The Gateway or mesh layer: DNS and TCP worked, and the header shows that an Envoy proxy handled the response. Either the proxy found no matching route or the backend itself answered 404, so read the route's `status.parents[].conditions`, its hostnames and its path matches first, then ask the backend directly. (c) The Pod's sandbox, which is where the runtime sets up the Pod network. The event alone does not prove a network fault, so read its message: if it carries an error from a CNI plugin, go to the CNI configuration on that node, as [Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) shows.

</details>

<details>
<summary>8. A task's kube-proxy logs a deprecation warning at startup, and the task asks you to say which proxy mode the cluster runs and whether that mode is deprecated. Which two allowed sources answer this together, and what does each contribute?</summary>

The Virtual IPs and Service Proxies reference page describes each proxy mode; for ipvs, its feature-state note says since which minor the mode has been deprecated, and its text says why and gives a plan for disabling and removing it. Remember that it documents the newest minor, which may be ahead of the exam's, and that a later blog post can revise such a plan: the Version Snapshot shows a post that moved the removal earlier than the plan the announcement gave. A release announcement on the Kubernetes Blog adds what the reference page does not: the announcement in the Version Snapshot says that clusters running ipvs mode "now log a deprecation warning on startup", which explains the warning in the task, and shows how to confirm the mode from the `kube-proxy` ConfigMap. Use both, then answer from the cluster itself: `k -n kube-system get configmap kube-proxy -o yaml` shows the configured `mode`.

</details>

---

## Hands-On Exercise

This drill rehearses the whole contract-first loop on a disposable two-node kind cluster. You deploy a web Service and a client, run a contract check, inject three faults in different layers, and repair them one error at a time while you time each round. The rounds give you hints instead of instructions; the commands are in the last hint. An optional fourth fault, a pacing plan, a docs lookup drill and a written host routine follow. The tasks with code blocks state results that the repository's lab harness checks when it runs those blocks on a GitHub-hosted runner, with kind v0.33.0 and the pinned Kubernetes 1.37.0 node image. Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider, and node-level steps run inside the kind node containers with `docker exec`), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), and network access to the container registries. Use one Bash session for the whole exercise. The cluster is small; give Docker at least 2 CPUs and 4 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a drill cluster, if the `kubectl` client is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. kind's default network plugin and kube-proxy in its default iptables mode run as usual. The cluster's kubeconfig is written only into the run directory.

The `drill` helper runs `kubectl` with the run's kubeconfig, its `kind-<cluster name>` context, the `drill` namespace and a cache directory inside the run directory. A `-n kube-system` on a `drill` command overrides the namespace but never the kubeconfig or context.

```bash
drill() {
  command kubectl --kubeconfig "${DRILL_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$DRILL_DIR/cache" \
    --context "kind-${DRILL_CLUSTER:?run the Setup block first}" --namespace drill "$@"
}
drill_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${DRILL_CREATED:-} || -n ${DRILL_DIR:-} ]]; then
  echo "This shell already has Setup state for '${DRILL_CLUSTER:-unknown}'. Run the Cleanup block if DRILL_CREATED is true, or follow the failed-Setup notes below." >&2; false
elif [[ -z $drill_minor || $drill_minor -lt 36 || $drill_minor -gt 38 ]]; then
  echo "kubectl client minor '${drill_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! DRILL_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $DRILL_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset DRILL_DOCKER_ID; false
else
  DRILL_DIR=$(mktemp -d /tmp/ckne-drill.XXXXXXXX) &&
    DRILL_CLUSTER=ckne-drill-$(printf %s "${DRILL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$DRILL_DOCKER_ID" > "$DRILL_DIR/docker-id" &&
    printf 'DRILL_DIR=%s\nDRILL_CLUSTER=%s\n%s\n' "$DRILL_DIR" "$DRILL_CLUSTER" 'DRILL_DOCKER_ID=$(<"$DRILL_DIR/docker-id")' &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' '- role: control-plane' '- role: worker' > "$DRILL_DIR/kind.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DRILL_CLUSTER" --kubeconfig "$DRILL_DIR/kubeconfig" \
      --config "$DRILL_DIR/kind.yaml" --wait 180s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    DRILL_CREATED=true &&
    DRILL_CP=$DRILL_CLUSTER-control-plane && DRILL_WORKER=$DRILL_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$DRILL_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$DRILL_CP $DRILL_WORKER " ]] &&
    command kubectl --kubeconfig "$DRILL_DIR/kubeconfig" --cache-dir "$DRILL_DIR/cache" \
      --context "kind-$DRILL_CLUSTER" create namespace drill &&
    drill wait --for=condition=Ready node --all --timeout=180s &&
    drill version && drill get nodes -o wide
fi
```

Continue only when the block printed the `DRILL_DIR=...`, `DRILL_CLUSTER=...` and `DRILL_DOCKER_ID=...` lines, `namespace/drill created`, a server version of `v1.37.0`, and two `Ready` nodes, `<cluster name>-control-plane` and `<cluster name>-worker`. Keep the three printed lines: they let you clean up from a new shell. Stop if `kind create cluster` fails, and open the recovery steps below.

<details>
<summary>If Setup fails</summary>

If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$DRILL_DIR/kind.yaml" "$DRILL_DIR/kubeconfig"; kept_id=$(<"$DRILL_DIR/docker-id"); rm -f "$DRILL_DIR/docker-id" && rmdir "$DRILL_DIR" && unset DRILL_DIR DRILL_CLUSTER DRILL_DOCKER_ID || { printf '%s\n' "$kept_id" > "$DRILL_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`: if it lists this run's name, run `DRILL_CREATED=true` and the Cleanup block; if the listing succeeds without the name, remove the run directory with the same command; if the listing itself fails, it proves nothing, so keep the directory and try again once Docker answers.

</details>

### Task 1: Deploy the Service and Write the Contract

The task: "Pod `client` in namespace `drill` must reach the Service `web` by name on port 80 and receive the name of the `web` Pod that answered." The web Pods run on the worker and the client runs on the control-plane node, so every request crosses between nodes.

```bash
drill apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      nodeSelector:
        kubernetes.io/hostname: ${DRILL_WORKER}
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
        args: ["netexec", "--http-port=8080"]
        ports:
        - containerPort: 8080
        readinessProbe:
          httpGet:
            path: /hostname
            port: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 8080
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeSelector:
    kubernetes.io/hostname: ${DRILL_CP}
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: curl
    image: curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c
    command: ["sleep", "86400"]
EOF
drill rollout status deployment/web --timeout=180s
drill wait --for=condition=Ready pod/client --timeout=180s
drill -n kube-system rollout status deployment/coredns --timeout=180s
drill_contract() {
  drill exec client -- curl -sS --connect-timeout 5 -w '\n' http://web/hostname
}
drill_recheck() {
  local i out rc
  for i in $(seq 15); do
    out=$(drill_contract 2>&1); rc=$?
    [[ " $* " != *" $rc "* ]] && break
    sleep 2
  done
  printf '%s\n' "$out"
  return "$rc"
}
drill_recheck 7
```

`drill_contract` is the task's contract written as one command. `drill_recheck` reruns it until its exit code is no longer one of the codes you name, then prints the final output and returns its code: up to 15 attempts, 2 seconds apart, which comes to about 2 minutes when every attempt waits out the 5-second timeout. It waits for the error to change, not for a fixed time.

The block already uses it once. A Pod being ready is not the end of the story: the Service's EndpointSlice and kube-proxy's rules on the client's node follow a moment later. In a hosted run of this lab, a contract started straight after the rollout was refused with exit code `7` after 0 ms, which is consistent with kube-proxy not yet having replaced its rule for a Service without endpoints. `drill_recheck 7` waits out that window.

Expected: `deployment.apps/web created`, `service/web created`, `pod/client created`, the rollouts and the wait succeed (the block also waits for CoreDNS, which the contract needs), and the contract prints the name of one `web-...` Pod. The contract passes before anything is broken, which proves the check itself works. A contract check that cannot pass on a healthy cluster tells you nothing about a broken one.

### Task 2: Inject Three Faults

Run the next block without studying it; the point of the drill is to find the faults from their symptoms. It changes one setting in each of three layers and starts a timer. Its output names what it touched, so run `clear` before you go on.

<details>
<summary>Fault-injection block (open it, run it, and read it only after the drill)</summary>

```bash
drill patch service web -p '{"spec":{"selector":{"app":"web-v2"}}}'
docker exec "$DRILL_WORKER" iptables -I FORWARD 1 -p tcp --dport 8080 -j DROP
drill -n kube-system get configmap coredns -o yaml | sed 's/kubernetes cluster\.local /kubernetes cluster.lokal /' | drill -n kube-system replace -f -
mapfile -t drill_old < <(drill -n kube-system get pods -l k8s-app=kube-dns -o name)
drill -n kube-system rollout restart deployment/coredns
drill -n kube-system rollout status deployment/coredns --timeout=180s
drill -n kube-system wait --for=delete "${drill_old[@]}" --timeout=120s
drill_t0=$SECONDS
```

Expected: `service/web patched`, no output from `docker exec`, `configmap/coredns replaced`, and a CoreDNS rollout that restarts and completes, followed by `pod/coredns-... condition met` for each old CoreDNS Pod that was still terminating, or no output if they were already gone. The block waits for those old Pods to be gone because the default Corefile's `lameduck 5s` keeps CoreDNS running for 5 seconds before it shuts down. Until then an old Pod could still answer with the previous Corefile, and the drill should show one fault at a time.

</details>

### Task 3: Round 1

Goal: make the contract's first error change. Run the contract, and read the error and the exit code before you do anything else.

```bash
drill_contract; drill_rc=$?
echo "Round 1 contract exit code: $drill_rc"
```

The block keeps the exit code in `drill_rc` and prints it. Now work the loop yourself. Write down the layer you suspect, the first evidence you would collect there, and who owns the setting you would change. Collect that evidence, repair the fault, and run `drill_recheck <code>` with the exit code you saw. Open the hints one at a time, and only when you are stuck.

<details>
<summary>Hint 1: which layer?</summary>

The contract fails either with exit code `6` (`curl: (6) Could not resolve host: web`), if the lookups come back quickly as names that do not exist, or within about five seconds with exit code `28` and a timeout message, if they do not finish in time. A hosted run of this lab gave exit code `28` with `curl: (28) Connection timeout after 5001 ms` (the milliseconds can differ). Do not guess the layer from the code alone: repeat the request with `-v` and look for a `Trying` line. The table in [From error to layer](#from-error-to-layer) says what its absence means.

</details>

<details>
<summary>Hint 2: which evidence?</summary>

Work from the client outward: the client's resolver settings, the CoreDNS Pods, the `kube-dns` endpoints and the Corefile. Most of what you read will look healthy. Compare the names the client asks for with the names CoreDNS is configured to serve.

</details>

<details>
<summary>Hint 3: the commands</summary>

The first command repeats the request with `-v` and keeps only the lines that show how far curl got. The others collect the evidence in the order of Hint 2.

```bash
drill exec client -- curl -sv --connect-timeout 5 http://web/hostname 2>&1 | grep -E 'Trying|timeout|timed out|resolve'
drill exec client -- cat /etc/resolv.conf
drill -n kube-system get pods -l k8s-app=kube-dns -o wide
drill -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns
drill -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}'
```

</details>

> **Pause and predict:** before you repair anything, say in one sentence which setting is wrong. Every Pod involved is `Running` and ready. Why does that not help the client?

<details>
<summary>Check your diagnosis</summary>

The verbose run printed no `Trying` line, so curl never got an address. The CoreDNS Pods are `Running` and ready, and `kube-dns` has endpoints. The client's search list starts with `drill.svc.cluster.local`, but the Corefile's `kubernetes` plugin serves the zone `cluster.lokal`. No Kubernetes zone covers `cluster.local`, so CoreDNS passes the query to its `forward` plugin, and the upstream resolver knows nothing about `cluster.local` names. No search expansion produces an address, whether the lookups end quickly with "does not exist" or run past curl's five seconds, so curl never reaches the point of trying a connection. The DNS service is up; its configuration answers for the wrong domain. A running, ready DNS Pod tells you the server works, not that it serves the right zone.

</details>

<details>
<summary>Check your repair</summary>

Fix the Corefile at its owner, the `coredns` ConfigMap, then restart CoreDNS so that new Pods start with the repaired Corefile, wait until the old Pods are gone, and rerun the contract until the DNS error is gone. The wait matters: during its `lameduck` delay an old Pod still runs, so it could answer a query from the broken Corefile, so one good answer would not prove that the next lookup works. `drill_recheck 6 28` waits while the contract still fails with either code the DNS fault produced:

```bash
drill -n kube-system get configmap coredns -o yaml | sed 's/kubernetes cluster\.lokal /kubernetes cluster.local /' | drill -n kube-system replace -f -
mapfile -t drill_old < <(drill -n kube-system get pods -l k8s-app=kube-dns -o name)
drill -n kube-system rollout restart deployment/coredns
drill -n kube-system rollout status deployment/coredns --timeout=180s
drill -n kube-system wait --for=delete "${drill_old[@]}" --timeout=120s
drill_recheck 6 28
echo "Round 1 finished at $((SECONDS - drill_t0)) seconds"
```

On the exam you would make the same change with `k -n kube-system edit configmap coredns`. Expected: the contract still fails, but the error has changed to `curl: (7) Failed to connect to web:80 ...: Could not connect to server` with `command terminated with exit code 7`. That is progress: the name now resolves, and you are one layer further down.

If the first error stays, check your repair before you look for another fault. An old CoreDNS Pod may still be answering, or a new one may not be ready: list both with `drill -n kube-system get pods -l k8s-app=kube-dns`, and read the logs of a Pod that does not become ready.

</details>

### Task 4: Round 2

The error changed, so the first repair landed and you are looking at a different fault. Work the loop again: name the layer, collect its evidence, repair the fault at its owner, and run `drill_recheck <code>`.

<details>
<summary>Hint 1: which layer?</summary>

Exit code `7` came back at once, and curl's message, `Could not connect to server`, does not say why. Rerun the contract once with `-v`, which prints the reason the kernel gave for the failed connection. An immediate refusal is an answer: something turned the connection away. Ask what a Service needs before it has anywhere to send traffic.

</details>

<details>
<summary>Hint 2: which evidence?</summary>

Read the Service and its selector, its EndpointSlices, and the labels on the Pods it should select. Then read what kube-proxy wrote for this Service on the client's node.

</details>

<details>
<summary>Hint 3: the commands</summary>

The first command shows the reason for the refusal. The others collect the evidence in the order of Hint 2.

```bash
drill exec client -- curl -sv --connect-timeout 5 http://web/hostname 2>&1 | grep 'failed:'
drill get service web -o wide
drill get endpointslices -l kubernetes.io/service-name=web
drill get pods -l app=web --show-labels -o wide
docker exec "$DRILL_CP" iptables-save -t filter | grep 'drill/web'
```

</details>

<details>
<summary>Check your diagnosis</summary>

The verbose line ends in `failed: Connection refused`, so something actively refused the connection rather than dropping it. The Service's selector is `app=web-v2`, its EndpointSlice lists no endpoints (`<unset>` in the ENDPOINTS column), the two `web` Pods are `Running` with the label `app=web`, and the node's filter table holds a rule commented `drill/web has no endpoints` with the target `-j REJECT`. That REJECT rule is why the client was refused at once instead of timing out. The Pods were healthy all along; the Service did not select them.

</details>

<details>
<summary>Check your repair</summary>

Fix the selector on the Service, which owns it, and rerun the contract until the refusal is gone:

```bash
drill patch service web -p '{"spec":{"selector":{"app":"web"}}}'
drill_recheck 7
drill get endpointslices -l kubernetes.io/service-name=web
echo "Round 2 finished at $((SECONDS - drill_t0)) seconds"
```

Expected: `service/web patched`, a contract that still fails, now with `curl: (28)` and `command terminated with exit code 28` after about five seconds, and an EndpointSlice that lists the two `web` Pods. The name resolves and the Service has endpoints, so something on the path now drops the traffic.

</details>

<details>
<summary>After the repair: one more question</summary>

**Pause and predict:** suppose the selector had been right, but neither `web` Pod had passed its readiness probe. What would the client have seen, and which command would tell that fault from the one you just repaired? Answer before you open the next reveal.

</details>

<details>
<summary>Reveal the answer to that question</summary>

The client would have seen the same refusal. By default kube-proxy sends traffic only to ready endpoints, so a Service whose endpoints are all unready is treated like a Service without endpoints. The evidence differs: the EndpointSlice would list both Pod addresses with the condition `ready: false`, which `drill get endpointslices -l kubernetes.io/service-name=web -o yaml` shows, and `drill get pods` would show `0/1` in the READY column. The owner would be the Pod or its probe, not the Service.

</details>

### Task 5: Round 3

The contract now ends in exit code `28`, but this is not round 1 again. Work the loop once more, and before you collect anything, write down what the last two rounds have already ruled out.

<details>
<summary>Hint 1: which layer?</summary>

DNS is not in doubt: round 1 fixed it, and round 2's verbose line showed curl connecting to the Service's ClusterIP, so the name resolves. This time nothing answered the connection. Find out whether the Service translation is involved by going around it.

</details>

<details>
<summary>Hint 2: which evidence?</summary>

Send the request straight to one `web` Pod's IP and target port, and read which node runs that Pod. If the direct request fails too, the fault is below the Service, on the way to that Pod, so the next evidence comes from the node. The layer map names the tools that count packets there.

</details>

<details>
<summary>Hint 3: the commands</summary>

First go around the Service:

```bash
DRILL_POD_IP=$(drill get pods -l app=web -o jsonpath='{.items[0].status.podIP}')
drill get pods -l app=web -o wide
drill exec client -- curl -sS --connect-timeout 5 "http://$DRILL_POD_IP:8080/hostname"
```

Expected: both `web` Pods run on the worker, and the direct request also fails with `curl: (28)` and `command terminated with exit code 28`. The fault is below the Service, on the way to the worker's Pods, so read the worker's rules and counters. On the exam this is `ssh <worker host>` and `sudo iptables ...`; in the lab, `docker exec` runs the same command on the worker node as root.

```bash
docker exec "$DRILL_WORKER" iptables -L FORWARD -n -v --line-numbers
```

</details>

> **Pause and predict:** you have found something on the path that could explain the timeouts. What would prove that it is dropping your requests, and is not just sitting there?

<details>
<summary>Check your diagnosis</summary>

Line 1 of the worker's `FORWARD` chain is a `DROP` rule for `tcp dpt:8080`, the web Pods' target port, with a `pkts` count above zero. Cross-node Pod traffic is routed through the worker, so it passes the `FORWARD` chain, and this rule comes before every other rule there. The packet counter is what turns a suspicion into evidence: it grows each time you rerun the contract. If the counter stayed at zero, the traffic would be dropped somewhere else and you would capture on the node next.

</details>

<details>
<summary>Check your repair</summary>

Remove the rule on the node that holds it, then rerun the contract until the timeout is gone:

```bash
docker exec "$DRILL_WORKER" iptables -D FORWARD -p tcp --dport 8080 -j DROP
drill_recheck 28
echo "Round 3 finished at $((SECONDS - drill_t0)) seconds"
```

Expected: the contract passes and prints the name of a `web-...` Pod, followed by the elapsed time.

</details>

One contract, three errors, three layers. Each repair changed the error, which is how you knew that it had landed and that the next problem was a different one.

<details>
<summary>Solution notes for Tasks 3 to 5</summary>

The order came from the errors, not from a fixed checklist. Exit code `6`, or `28` with no `Trying` line, blocked everything below DNS, so no Service or node evidence could matter until the name resolved. Exit code `7` with no endpoints pointed at the Service's selector, not at the Pods, which were ready all along. Exit code `28` on both the ClusterIP and the Pod IP placed the fault on the path to the worker's Pods, and the DROP rule's counter confirmed it. In each round the fix went to the owner: the `coredns` ConfigMap, the `web` Service and the worker's netfilter rules.

</details>

### Stretch: One More Fault (Optional)

This round has no hints. The task now has a second requirement: "Only Pods labelled `role=frontend` may reach the `web` Pods, and that restriction must stay in force." Run the block without studying it, then work the loop until the contract passes and both requirements hold.

<details>
<summary>Fault-injection block (open it, run it, and read it only after the round)</summary>

```bash
drill apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-allow-frontend
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: frontend
    ports:
    - protocol: TCP
      port: 8080
EOF
drill_recheck 0
```

Expected: `networkpolicy.networking.k8s.io/web-allow-frontend created`, then a contract that fails with `curl: (28)` and `command terminated with exit code 28`.

</details>

<details>
<summary>Compare your round</summary>

```bash
drill get networkpolicy
drill describe networkpolicy web-allow-frontend
drill get pod client --show-labels
drill label pod client role=frontend
drill_recheck 28
```

Expected: the policy selects `app=web` and admits only Pods labelled `role=frontend`, the client has no such label, and after `pod/client labeled` the contract prints the name of a `web-...` Pod.

The symptom is round 3's, exit code `28`, but the owner is not. You removed the DROP rule yourself, so the next owner on the path to the Pod is policy, and listing the policies costs one command. Deleting the policy would also make the contract pass, and it would break the second requirement. The policy already says who may connect, so the repair is to give the client the label it asks for.

</details>

**The loop carries over to the layers this drill did not break.** Only the contract and the evidence change: a Gateway task starts from an HTTP status and the route's `status.parents[].conditions`, and a Pod stuck in `ContainerCreating` starts from its events. Choose the Pod network row or the Gateway and mesh row of the [layer map](#from-error-to-layer). Write down the contract check you would run for it, the error you would expect, and the first command you would type. Then compare your answer with the lesson for that layer: [Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) for the Pod network, or [Module 1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) for the Gateway.

### Task 6: Pacing Review and Plan

Compare your round times with the budget. The drill's timer starts at the fault injection and keeps running, so subtract the previous round's time to get the length of rounds 2 and 3. Each round here involved one layer, roughly a pass 1 or pass 2 repair on the exam.

| Round | Your time | Target |
|---|---|---|
| 1 | | About 5 minutes, from the first error to the changed error |
| 2 | | About 3 minutes |
| 3 | | About 5 minutes, including the node round trip |

If a round took more than twice its target, find where the minutes went: reading the error, choosing the evidence, or finding the fix. Repeat the drill (Cleanup, then Setup) until each round fits. The targets are KubeDojo's suggestions for practice, not exam rules.

Now plan a whole exam. The numbers are invented for the exercise. You have 18 tasks. Nine look like quick tasks of about 4 minutes each, six need about 8 minutes each, and three are deep faults you cannot size. Reading and noting a task you leave for later costs about 1.5 minutes. Write down when each pass ends and how much time is left for the deep faults. Then decide: it is minute 72, you are 11 minutes into one of the 8-minute tasks, and its contract still fails with the same error. What do you do?

<details>
<summary>Hint</summary>

Pass 1 pays for two things: the quick tasks you solve and the notes on the nine tasks you leave. Compare each pass with the budget table before you move on to the next one.

</details>

<details>
<summary>Compare your plan</summary>

Pass 1 takes 9 x 4 = 36 minutes of solving and 9 x 1.5 = 13.5 minutes of notes, so it ends at about minute 50. Pass 2 takes 6 x 8 = 48 minutes and ends at about minute 98. That leaves 17 minutes until minute 115 for three deep faults, which is enough for one or perhaps two, so choose the one whose layer you already named.

At minute 72, stop. Eleven minutes is past the pass 2 cap of about 10, and an unchanged error means that the last repair did not land or was in the wrong layer. Note the error and the layer, `exit`, and take the next task. Staying would spend the time of a task you know how to finish on one you do not.

</details>

### Task 7: Docs Lookup Drill

Do these lookups in a browser, using only the allowed sources and the man page, and give yourself about one minute each. Write down the page and the answer before you open the solution.

1. On `kubernetes.io/docs`, find how to make CoreDNS log the queries it receives. Which plugin do you add, and on which page did you find it?
2. On `kubernetes.io/docs`, find which EndpointSlice condition is a shortcut for "`serving` and not `terminating`".
3. On the Kubernetes Blog, find the post about the nftables mode for kube-proxy. Which kernel version does it say that mode needs?
4. In the Cilium documentation, find the command the troubleshooting guide runs inside a Cilium agent Pod to check its health.
5. In the Istio documentation, find the diagnostic tool that checks your mesh configuration for problems.
6. In `man curl`, find the option that limits the time of the whole transfer, not only the connection phase. (Locally, use your own `man curl`; on the exam it is on every host.)
7. On `kubernetes.io/docs`, open the Virtual IPs and Service Proxies page and find the feature-state note about NodePort Services on `127.0.0.1` in nftables mode. Compare it with the server version that `drill version` prints. Which state is the feature in on this cluster, and where does the documentation say so?

<details>
<summary>Hint: where to start</summary>

Choose the area before you search. For a procedure, such as question 1, start under Tasks; for an object or a component, such as questions 2 and 7, start under Concepts or Reference. Search the site for the object's exact name, open one result, and use `Ctrl+F` for the word from the question. The blog is ordered by date.

</details>

<details>
<summary>Answers</summary>

1. The `log` plugin, on [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/).
2. [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/): `ready`, which the page calls "essentially a shortcut for checking "`serving` and not `terminating`"".
3. [NFTables mode for kube-proxy](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/): "currently it requires a 5.13 or newer kernel".
4. [Cilium Troubleshooting](https://docs.cilium.io/en/stable/operations/troubleshooting/): `cilium-dbg status`, run in the agent Pod.
5. [Istio Diagnostic Tools](https://istio.io/latest/docs/ops/diagnostic-tools/): "Diagnose your Configuration with Istioctl Analyze", which uses `istioctl analyze`.
6. `--max-time`, or `-m`.
7. Alpha, and off by default. On 2026-12-22 the note on [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) said "Beta since Kubernetes v1.38; enabled by default", but this cluster's server is `v1.37.0`. The [feature gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) page lists every stage of `KubeProxyNFTablesLocalhostNodePorts`: Alpha and off in 1.37, Beta and on from 1.38. A feature-state note tells you when the current state began, not when the feature first appeared, so check the gate's history before you decide that a feature is missing or on. <!-- exam-version-literal: example 1.37 1.38 -->

</details>

### Task 8: Host Routine on Paper

kind has no SSH hosts, so practise the host routine in writing, then in the Killer.sh simulator. Two consecutive tasks read:

- Task 4, infobox `ssh cluster1-node1`: "On this node, list the `FORWARD` chain rules with their packet counters and save the output to `/opt/ckne/forward.txt`."
- Task 5, infobox `ssh cluster2-controlplane`: "In namespace `shop`, make Pod `client` reach Service `web` by name on port 80."

Write every command you would type from the moment Task 4 starts on `base` until Task 5's contract passes and you are back on `base`. Mark which commands need root, and how you get it.

<details>
<summary>Hint</summary>

Both tasks have the same frame: reach the host, confirm where you are, do the work, check the result, and leave. Then decide which commands need root: `iptables` works on the kernel's firewall, which takes an administrator's privileges, and your user may not be allowed to write to the path the task names.

</details>

<details>
<summary>Compare your routine</summary>

| Where you are | Command | Why |
|---|---|---|
| `base` | `ssh cluster1-node1` | From Task 4's infobox |
| `cluster1-node1` | `hostname` | Confirm the host |
| `cluster1-node1` | `sudo iptables -L FORWARD -n -v --line-numbers \| sudo tee /opt/ckne/forward.txt` | Root reads the rules and writes the file |
| `cluster1-node1` | `head -n 3 /opt/ckne/forward.txt` | Verify the saved result |
| `cluster1-node1` | `exit` | Back to `base`; never `ssh` onward |
| `base` | `hostname` | Prints `base` |
| `base` | `ssh cluster2-controlplane` | From Task 5's infobox |
| `cluster2-controlplane` | `hostname` | Confirm the host |
| `cluster2-controlplane` | `k get nodes` | Confirm which cluster `k` talks to |
| `cluster2-controlplane` | `k -n shop exec client -- curl -sS --connect-timeout 5 http://web/` | The contract, first |
| `cluster2-controlplane` | ... | Triage from the error, fix, rerun the contract |
| `cluster2-controlplane` | `exit` | Back to `base` |

Two commands need root on Task 4: reading the netfilter rules and writing under `/opt`, if your user cannot write there. `sudo <command>` covers both without a root shell, which keeps your user's `k` alias for later. The commands shown for Task 5 need no root, but the repair might, if the fault turns out to be on a node. The hostnames and the output path here are invented for the exercise; on the exam, copy them from the task.

</details>

### Success Criteria

- [ ] Ran the contract check on the healthy cluster and saw it pass before you injected faults.
- [ ] Wrote down the layer you suspected in each round before you collected evidence, and collected that layer's evidence.
- [ ] Fixed each fault at its owner: the `coredns` ConfigMap, the `web` Service's selector and the worker's `FORWARD` rule.
- [ ] Used the direct Pod IP request to rule out the Service layer, and the rule's packet counter to confirm the node fault.
- [ ] Recorded your round times, compared them with the budget, and planned three passes for an 18-task exam.
- [ ] Wrote a two-task host routine that never nests SSH and uses root only where a command needs it.
- [ ] Answered the seven lookups from the allowed sources and the man page, and checked one documented feature against the cluster's version.

### Cleanup

Remove only what Setup created: this run's kind cluster, which also removes every object and fault the drill created inside it, and the run's private directory. The function refuses to run unless this session created the cluster, `DRILL_CLUSTER` is the name Setup derives from the directory in `DRILL_DIR`, and Docker still answers from the daemon Setup recorded, because kind deletes nodes on whichever daemon the Docker CLI currently selects. It deletes the cluster by name, confirms that kind no longer lists it, and only then removes the run's files.

```bash
drill_cleanup() {
  local clusters daemon recorded extra
  [[ ${DRILL_CREATED:-} == true && -n ${DRILL_CLUSTER:-} && -d ${DRILL_DIR:-} && -n ${DRILL_DOCKER_ID:-} ]] || {
    echo 'This session did not create a drill cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $DRILL_DIR =~ ^/tmp/ckne-drill\.[[:alnum:]]{8}$ ||
    $DRILL_CLUSTER != "ckne-drill-$(printf %s "${DRILL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$DRILL_DIR and $DRILL_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$DRILL_DIR/docker-id") || [[ -z $recorded || $recorded != "$DRILL_DOCKER_ID" ]]; then
    echo "The daemon record $DRILL_DIR/docker-id is missing or differs from DRILL_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run drill_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DRILL_CLUSTER" --kubeconfig "$DRILL_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $DRILL_DIR until deletion of $DRILL_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$DRILL_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $DRILL_CLUSTER; run drill_cleanup again." >&2; return 1
  fi
  rm -rf -- "$DRILL_DIR/cache" && rm -f -- "$DRILL_DIR/kubeconfig" "$DRILL_DIR/kind.yaml" || return
  if ! extra=$(find "$DRILL_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster is gone, but $DRILL_DIR holds files this drill did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
  fi
  rm -f -- "$DRILL_DIR/docker-id" && rmdir -- "$DRILL_DIR" || { printf '%s\n' "$recorded" > "$DRILL_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $DRILL_CLUSTER and $DRILL_DIR."
  unset DRILL_CREATED DRILL_CLUSTER DRILL_DIR DRILL_DOCKER_ID DRILL_CP DRILL_WORKER DRILL_POD_IP drill_minor drill_t0 drill_rc drill_old
  unset -f drill drill_contract drill_recheck
}
if ! drill_cleanup; then
  echo "drill_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-drill-..."`, then the `Removed kind cluster ...` line. There is no automatic cleanup on exit: interrupting the drill must not silently delete it. If you stopped in the middle, deleting the cluster is the restore, because every fault exists only inside this run's cluster. If you lose the Bash session, paste the three lines Setup printed into a new Bash session in that order, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `DRILL_CREATED=true` and the Cleanup block. If you no longer have the lines, `ls -d /tmp/ckne-drill.*` shows run directories, and each cluster name is `ckne-drill-` plus its directory's suffix in lower case; set `DRILL_DIR` and `DRILL_CLUSTER`, then take the daemon ID from the run's own record with `DRILL_DOCKER_ID=$(<"$DRILL_DIR/docker-id")`, never from whatever daemon Docker selects now, and leave any directory without that record alone. **Lesson advice.** Do this only for a run directory and cluster you know this drill created.

---

## Sources

Lab observations come from hosted runs of this module's drill through the repository's lab harness, with the proof `scripts/labs/proofs/ckne-0.1-exam-strategy-drill.json`.

- [Linux Foundation: Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — "The exams consist of 15-20 performance-based tasks."; "Candidates have 2 hours to complete the CKNE exam."; a CKNE "is expected to complete tasks using unfamiliar tools by relying on help and documentation available in the exam"; the featured tools, introduced as "examples of what may be included in the CKNE exam", and "you will NOT be tested on deep, tool-specific knowledge unless it is referenced in the domains and competencies"; the Exam Technical Instructions (do not reboot `base`; "Use Ctrl+Alt+W instead of Ctrl+W." with "Ctrl+W is a keyboard shortcut that will close the current tab in Google Chrome."; `Ctrl+Shift+C` and `Ctrl+Shift+V`; the prohibited INSERT key and `i`; "Installation of services and applications included in this exam may require modification of system security policies to successfully complete."); "the secure browser is Chrome-based"; the CKNE Exam Environment tab ("You must complete each task in this exam on a designated `host`.", the infobox, `exit` to `base`, "Nested ssh is not supported", `sudo -i`, `sudo` at any time, the preinstalled tools, the bare `base` system, the sentence giving the environment's Kubernetes version (recorded in `docs/pins/kubernetes.yaml`), and alignment "within approximately 4 to 8 weeks of the K8s release date"); `Ctrl+F` for Find in Page in Firefox; the resizable Content Panel and the font-size buttons; "Candidates are not allowed to have other applications or browser windows running except the one on which the Exam is being shown."
- [Linux Foundation: Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — "Use the browser within the VM to access the following"; the Kubernetes documentation (with the search note), Kubernetes Blog, Cilium documentation and Istio documentation; the Quick Reference box and its "links to documentation for various tools that might be needed to solve a task"; documents under `/usr/share`; distribution packages; "This includes all available language translations", the English version recommended "as it is the most up-to-date", and "Localized documentation may not reflect the latest changes and is not updated with every release." The same page's CKA and CKAD section lists the Helm documentation and "CKA only: Gateway API Documentation".
- [Linux Foundation: Important Instructions: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) — the same designated-host model: "You must complete each task in this exam on a designated `host`.", "Nested ssh is not supported" and the bare `base` system.
- [Linux Foundation: Frequently Asked Questions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ckne) — "a score of 67% or above must be earned to pass"; "exams are scored automatically" with a score report within 24 hours; the Killer.sh simulator "allowing you to experience the exam environment", two attempts per registration and 36 hours of access each.
- [Linux Foundation Candidate Handbook: Take Exam](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/taking-the-exam) — "The system does not offer a way to pause the exam timer or to add time back to the exam during connection loss events".
- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — the five domains and the competencies that name `iptables`, `ip`, `tcpdump`, kube-proxy, CoreDNS and the Gateway API.
- [Kubernetes Documentation home](https://kubernetes.io/docs/home/) — "documentation for the current and previous 4 versions of Kubernetes"; the site's [configuration](https://github.com/kubernetes/website/blob/main/hugo.toml) names the `vX-YY.docs.kubernetes.io` hosts of the older minors.
- [Kubernetes: Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — the section headings quoted in Contract-First Triage, in page order.
- [Kubernetes: Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — checking the local `resolv.conf`, the DNS Pods, the DNS Service and its endpoints, and adding the `log` plugin to see queries.
- [Kubernetes: Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — the default Corefile with `kubernetes cluster.local in-addr.arpa ip6.arpa`, the `reload` plugin and "allow two minutes for your changes to take effect".
- [Kubernetes: EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the `ready`, `serving` and `terminating` conditions.
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — the kube-proxy modes, with `iptables` the Linux default; the IPVS proxy mode marked deprecated in its feature-state note, with a timeline that the 2026-11-16 blog post below revises; the feature-state note for NodePort Services on `127.0.0.1` in nftables mode; [Feature Gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — the stages of `KubeProxyNFTablesLocalhostNodePorts`.
- [Kubernetes: Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — a policy selects Pods with `podSelector` and allows sources with `ingress.from`; [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0) — "Out-of-the-box support for network policy".
- [Kubernetes: Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/) — the concept page for `GatewayClass`, `Gateway` and `HTTPRoute`.
- [kubectl Quick Reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/) — `source <(kubectl completion bash)` with "bash-completion package should be installed first"; "You can also use a shorthand alias for kubectl that also works with completion", `alias k=kubectl` and `complete -o default -F __start_kubectl k`.
- [Kubernetes Blog](https://kubernetes.io/blog/) — posts by date; [Kubernetes v1.37: Garhwal](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/) (2026-08-26), with its section "Deprecations, removals and community updates", the items "Deprecation of kube-dns" and "Deprecating kube-proxy's support for ipvs mode", the rationale, "now log a deprecation warning on startup", and the `kube-proxy` ConfigMap check, including "By v1.40, ipvs mode for kube-proxy is expected to be disabled by default" and "By v1.43, support for ipvs mode would be removed entirely"; [Scheduling the removal of the kube-proxy IPVS backend](https://kubernetes.io/blog/2026/11/16/ipvs-removal/) (2026-11-16): "now plan to remove it in Kubernetes 1.40"; [NFTables mode for kube-proxy](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/) (2025-02-28). <!-- exam-version-literal: example 1.37 1.40 1.43 -->
- [Cilium: Troubleshooting](https://docs.cilium.io/en/stable/operations/troubleshooting/) — `cilium-dbg status` run in the context of the agent Pod. The [`stable` documentation home](https://docs.cilium.io/en/stable/) has the page title "Welcome to Cilium's documentation! — Cilium 1.20.6 documentation". <!-- exam-version-literal: example 1.20 -->
- [Istio: Diagnostic Tools](https://istio.io/latest/docs/ops/diagnostic-tools/) — "Diagnose your Configuration with Istioctl Analyze"; the [getting started guide](https://istio.io/latest/docs/setup/getting-started/) in the `latest` documentation uses the package `istio-1.32.2` as its example. <!-- exam-version-literal: example 1.32 -->
- [curl man page](https://curl.se/docs/manpage.html) — exit codes `6` "Could not resolve host.", `7` "Failed to connect to host.", `28` "Operation timeout."; `--max-time`; `--connect-timeout` "only limits the connection phase", and "The connection phase is usually considered complete when the DNS lookup and requested TCP, TLS or QUIC handshakes are done." curl 8.24.0 source: [`lib/cf-ip-happy.c`](https://github.com/curl/curl/blob/curl-8_24_0/lib/cf-ip-happy.c) reports a timeout in its connect filter as "Connection timeout after ... ms", and [`lib/multi.c`](https://github.com/curl/curl/blob/curl-8_24_0/lib/multi.c) has a separate "Resolving"/"Connection" "timed out after" message; [`lib/cf-socket.c`](https://github.com/curl/curl/blob/curl-8_24_0/lib/cf-socket.c) prints the verbose "Trying ..." line when it starts a connection to an address, and the "connect to ... failed:" line with the system error.
- [agnhost netexec](https://github.com/kubernetes/kubernetes/blob/master/test/images/agnhost/netexec/netexec.go) — the `/hostname` endpoint and the `--http-port` flag the drill's web Pods use.
- [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/) — the default network plugin and the default `iptables` kube-proxy mode.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the CKNE exam pin and the `kindest/node:v1.37.0` digest the drill uses.

## Next Module

[Module 1.1: CNI Configuration, IPAM, Multus & Packet-Level Triage](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) starts Domain 1. It takes the bottom layer from this module's map, the Pod network, and teaches you to install, repair and trace it on a node.
