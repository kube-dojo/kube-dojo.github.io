---
title: "Module 0.7: What is Networking?"
slug: prerequisites/zero-to-terminal/module-0.7-what-is-networking
sidebar:
  order: 8
revision_pending: false
---
> **Complexity**: `[MEDIUM]` - Long-form foundational read for absolute beginners
>
> **Time to Complete**: 90–120 minutes (long-form beginner read)
>
> **Prerequisites**: [Module 0.4: Files and Directories](../module-0.4-files-and-directories/), [Module 0.5: Editing Files](../module-0.5-editing-files/), and [Module 0.6: Git Basics](../module-0.6-git-basics/) - You should be comfortable navigating directories, editing and redirecting files, and working with terminal command workflows.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** basic connectivity failures by separating DNS resolution, IP reachability, ports, and HTTP response status.
- **Compare** private and public IP addresses and explain how NAT can change the address an external service sees.
- **Implement** terminal checks with `ping`, `curl`, and `nslookup` so you gather evidence before changing configuration.
- **Trace** a request through a Kubernetes Service and choose the next check from its name, address, ports and HTTP response.

---

## Why This Module Matters

Hypothetical scenario: you have just started helping with a small internal app, and someone says, "The site is down." One teammate can open it from their laptop, another sees a browser error, and a third person pastes a screenshot that only says the page was not found. If every one of those reports goes into the same mental bucket, troubleshooting becomes guessing; if you can separate name lookup, network reachability, service ports, and application responses, the same messy report becomes a sequence of checks.

Kubernetes workloads use the same pieces. A Pod has an IP address. An ordinary Kubernetes Service gives clients a stable cluster IP and port for reaching its backends. Cluster DNS can resolve the Service's name, and `kubectl` contacts the API server over HTTPS.

You will use `nslookup` to ask DNS for an address, `ping` to send echo probes, and `curl` to make web requests. Each command answers a different question about the path.

---

## What a Network Really Connects

A **network** connects devices so they can exchange information. For example, your laptop can use home Wi-Fi to send a print job to a printer on the same local network.

Home Wi-Fi is one example of a local area network, or LAN. The Internet connects many networks. When you visit a website, packets can pass through several networks before a server responds.

| Type | What It Is | Example |
|------|-----------|---------|
| **Local Network (LAN)** | Devices connected within a local area | Your laptop and printer on home Wi-Fi |
| **Internet** | Many interconnected networks | Your laptop talking to a server in Tokyo |

Your laptop may reach a printer at home on the same LAN. A friend across town would need a separate route because private addresses are outside public internet routing. In Kubernetes, a Service with a cluster-only address may work for a Pod and still need a separately configured path for clients outside the cluster.

A practical troubleshooting habit starts here: ask **which network path** you are testing. If you run a command from your laptop, you are testing the path from your laptop. If a Pod inside Kubernetes fails to reach a database, your laptop's success may not prove the Pod's path works. This is why engineers are careful about where they run a test, because the source of the request is part of the evidence.

In this diagram, `203.0.113.55` represents the destination. It belongs to an IPv4 range reserved for documentation.

```text
Laptop on Wi-Fi       Home router          Internet           Public server
192.168.1.42     ->   public gateway   ->   many networks  ->  203.0.113.55
     |                    |                                      |
local address       public address                         destination address
```

Pause and predict: if your laptop can reach your router's settings page at `192.168.1.1` while the internet is disconnected, what does that prove, and what does it not prove? Take a moment to separate your local physical or wireless link from the rest of the network path before reading on.

<details><summary>Check your prediction</summary>

You reached the router on its local address. That result leaves public DNS and the path beyond the router untested.

</details>

A **firewall** is a device or program that controls network traffic between hosts or networks. Describe the path in pieces and investigate each part with the appropriate check.

Before you test, write down where the request starts and which endpoint you expect. Two people testing from a VPN and a home network may use different DNS resolvers, routes and firewall rules.

---

## IP Addresses: Finding the Right Computer

On an IP network, an **IP address** identifies a source or destination for packets. In the usual IPv4 notation, four decimal numbers from 0 through 255 are separated by dots.

```text
192.168.1.42
```

An IP address is easiest to understand as a street address for a computer. If the network is a city, the IP address tells delivery systems which building should receive a message. That analogy is imperfect because networks route packets rather than mail, but it is strong enough for beginner troubleshooting: before a program can speak to another program, the network needs a destination address.

| Concept | Network | Real World |
|---------|---------|-----------|
| IP Address | `192.168.1.42` | 123 Main Street |
| What it does | Identifies a network endpoint | Identifies a building |

Not every IP address is meant for the whole internet. RFC 1918 reserves these private IPv4 ranges for private networks; their routing information should not be propagated across the public internet.

```text
192.168.x.x    (192.168.0.0/16)
10.x.x.x       (10.0.0.0/8)
172.16-31.x.x  (172.16.0.0/12)
```

`192.168.1.42` may identify your laptop on your home network. Another home can use the same address independently. A remote user needs an authorized route, such as a VPN, or a public endpoint that forwards traffic to the laptop.

Public addresses can be routed on the internet. Whether traffic reaches one also depends on the route and any traffic policies. With Network Address Translation (NAT), a router can rewrite the source address of outbound traffic so multiple devices with private IPv4 addresses share an external address.

The output below is illustrative. On macOS, `ipconfig getifaddr en0` requests the IPv4 address of interface `en0`. Substitute the interface name that matches your network connection.

```text
$ ipconfig getifaddr en0
192.168.1.42
```

On Linux, `hostname -I` lists configured interface addresses, omitting loopback and IPv6 link-local addresses. A machine with several active interfaces may show several addresses. Compare any IPv4 result with the private ranges above.

```text
$ hostname -I
192.168.1.42
```

Pause and predict. Your laptop uses `192.168.1.42` and the router translates outbound IPv4 traffic to its public address. Which address would the external service see?

<details><summary>Check your prediction</summary>

For that IPv4 request, the external service sees the translated address. A request over IPv6 may report an IPv6 address, so compare like address families before drawing a conclusion about IPv4 NAT.

</details>

A public IP check asks an internet service what address it sees for your request. This synthetic output uses a documentation address for the external result.

```text
$ curl -sS https://api64.ipify.org
203.0.113.55
```

IPv6 uses 128-bit addresses, compared with IPv4's 32 bits. Kubernetes can use IPv4, IPv6 or both, a configuration called dual-stack.

When you later see a Pod IP, a Service IP, a node IP, and an external load balancer IP in Kubernetes, do not treat them as interchangeable. Each address answers a different question: which workload instance, which stable service, which machine, or which outside entry point? Module 0.7 is about building the reflex to ask that question before changing configuration.

Address scope is also why documentation examples often use special ranges rather than random real addresses. Addresses such as `203.0.113.55` and `198.51.100.22` belong to ranges reserved for examples, so they are safe for teaching without pointing learners at somebody's live system. When you write notes for yourself, borrow that habit: mark whether an address is private, public, example-only, or internal to a lab so future readers do not mistake a placeholder for a production endpoint.

---

## Ports: Choosing the Right Service on That Computer

An IP address gets traffic to a computer or network endpoint, but a computer runs many programs at once. Your laptop can browse the web, sync files, keep a chat app open, and listen for local development traffic at the same time. The operating system therefore needs a second piece of information that says which program should receive an incoming network connection.

That second piece is a **port**. TCP and UDP port fields hold numbers from 0 through 65535. Port 0 is reserved in the IANA registry. A destination port helps the receiver deliver traffic to the intended service.

```text
IP Address:  192.168.1.42     = 123 Main Street
Port:        80               = Apartment 80

Full address: 192.168.1.42:80 = 123 Main Street, Apt 80
```

The colon in `192.168.1.42:80` separates the IPv4 address from the service port. TCP (Transmission Control Protocol) delivers an ordered stream of bytes to applications. UDP (User Datagram Protocol) sends individual datagrams. The two transports have separate port spaces.

| Port | Service | What It Does |
|------|---------|-------------|
| 80 | HTTP | Default port for an HTTP URL |
| 443 | HTTPS | Default port for an HTTPS URL |
| 22 | SSH | Secure remote terminal access |
| 53 | DNS | Domain name lookups |
| 6443 | Kubernetes API | Common secure API server port; the configured port can differ |

Ports also explain why a host can be reachable while an application is unavailable. A machine may reply to basic network probes but have no web server listening on port 80. Another machine may have HTTPS working on port 443 while SSH on port 22 is intentionally blocked by a firewall. The question is not only "can I reach the computer?" but also "can I reach the service I need?"

Hypothetical scenario. A dashboard moves to port 8080. The reverse proxy that receives users' HTTPS requests still forwards them to the old port. A ping reply from the dashboard host leaves that forwarding path untested. Check the proxy destination against the application's listening port before updating the proxy.

In Kubernetes, a Service can accept traffic on one port and forward it to a target port on selected Pods. This mapping lets clients use the Service without knowing each Pod's address.

```text
HTTP request          Kubernetes Service        Pod container
http://app.example -> Service port 80      ->   target port 8080
                      stable entry              app process
```

A TCP connection can be accepted, refused, or time out. A refusal might mean no process is listening or that a device actively rejected the attempt. A timeout can have several causes, including filtering. Even an accepted connection does not prove that the application is healthy.

For a beginner, the operational rule is simple: name the address and the port together when you discuss a network dependency. Saying "the database is at `10.0.5.50`" is incomplete if the application expects PostgreSQL on `5432`. Saying "the database is at `10.0.5.50:5432`" gives a teammate enough information to test the same destination and avoid accidentally checking a web port instead.

Ports also help you avoid blaming the wrong team. If an application is configured to call the right database address on the wrong port, the database team may see no meaningful traffic at all. If a firewall permits the address but denies the service port, the host can look alive while the application path still fails. When you include the port in your report, you give network, platform, and application engineers a shared target to verify.

When the Service accepts traffic on its port but the application is unreachable, compare the configured target port with the port the Pod's application listens on.

---

## DNS: Turning Names into Addresses

Clients use IP addresses to connect. The **Domain Name System**, or DNS, can answer questions such as "which IP address should I use for this name?" The addresses in these diagrams are placeholders.

```text
You type:    app.example
DNS returns: 192.0.2.10
Your computer connects to: 192.0.2.10
```

DNS is often described as the phone book of the internet. The analogy works because a name is convenient for a person, while the underlying system needs the numeric destination. It also helps explain a common failure mode: if the phone book entry is missing, stale, or pointing to the wrong place, the server can be perfectly healthy and still unreachable by name.

| Without DNS | With DNS |
|-------------|----------|
| "Call 192.0.2.10" | "Call the app by name" |
| You need to memorize numbers | You just remember names |
| Like the old days of memorizing phone numbers | Like your phone's contact list |

A simplified DNS lookup has several steps. Your computer may first check a local cache, then ask a configured resolver. That resolver may have a cached answer or ask other DNS servers. The following example assumes the router forwards DNS queries; other networks use different resolvers.

```text
1. You type: app.example
2. Your computer asks your router: "What's the IP for app.example?"
3. Your router asks a DNS server: "What's the IP for app.example?"
4. The DNS server responds: "192.0.2.10"
5. Your computer connects to 192.0.2.10
```

The useful distinction is between a **name failure** and an **address failure**. `NXDOMAIN` is a resolver's answer that the queried name does not exist. If `nslookup api.example.com` returns it, you have tested that resolver's answer, not the application. One IP can serve several named sites, or **virtual hosts**, selected using the hostname in the request. A direct-IP request may reach a default site or intermediary, so its response does not establish that the named application works.

DNS records carry a time-to-live (TTL) for caching. During a move to a new address, one resolver can already have the new answer while another continues to use its cached answer. UTC timestamps and the resolver used make the two observations easier to compare.

Cluster DNS can give a normal Kubernetes Service a name that resolves to its cluster IP. A namespace groups Kubernetes objects. For instance, a Service called `web` in namespace `shop` has the full DNS name `web.shop.svc.cluster.local` if the cluster uses `cluster.local` as its DNS suffix. A headless Service can return addresses of the backends directly.

If the client cannot resolve the host it needs for a direct request, it can fail before sending any HTTP request. Record the name, resolver and error. Check the DNS records held by the server responsible for that part of the name tree, called a zone.

The reverse mistake is also common: a name resolves successfully, so someone assumes DNS can be ignored. Resolution only tells you that a name produced an address; it does not guarantee the address is current, intended, reachable from every source, or serving the right application. When the result looks suspicious, compare the returned address with deployment notes, load balancer configuration, or the expected public endpoint before moving on.

---

## HTTP Responses and Terminal Evidence

For web traffic, HTTP responses include a status code. An HTTP responder might be the intended server or an intermediary, so the status is evidence about the response to this request, not proof of which backend handled it.

`200 OK` reports a successful request. `404 Not Found` means the responding server did not find a current representation or is unwilling to disclose one; it does not prove the resource is absent. `500 Internal Server Error` reports an unexpected server condition.

Follow an ordinary direct HTTPS request through these steps. Each result points to a different next check.

```text
Name:       app.example
DNS answer: 192.0.2.10 (simulated)
Endpoint:   192.0.2.10:443
Request:    ask for a page over HTTPS
Response:   read the HTTP status
```

The commands in this module give you evidence at different points in that chain. `nslookup` checks whether a name becomes an address. `ping` can show whether a host responds to ICMP probes, though not every host allows them. `curl` tests web protocols and can show response headers, status codes, redirects, and raw content.

`ping` sends echo requests using ICMP (Internet Control Message Protocol) and waits for echo replies. An echo reply tests the echo path. Use an HTTP request to check for a web response. The following outputs are synthetic.

```text
$ ping -c 4 example.com
PING example.com (192.0.2.10): 56 data bytes
64 bytes from 192.0.2.10: icmp_seq=0 ttl=118 time=11.4 ms
64 bytes from 192.0.2.10: icmp_seq=1 ttl=118 time=10.8 ms
64 bytes from 192.0.2.10: icmp_seq=2 ttl=118 time=11.2 ms
64 bytes from 192.0.2.10: icmp_seq=3 ttl=118 time=10.9 ms
```

The `-c 4` flag limits the test to four probes. Without a count, `ping` on Linux and macOS commonly keeps running until you press **Ctrl+C**. `time=11.4 ms` is one probe's round-trip time. The `ttl` value is the remaining lifetime of the reply packet. DNS TTL describes how long a record can stay in a cache.

`curl` is a web client for your terminal. It can fetch a page, request only headers, follow redirects when asked, display errors, and send data for API testing. For this module, the key idea is that `curl` exercises HTTP or HTTPS, so it can prove things that `ping` cannot prove.

```text
$ curl -sS --max-time 10 https://example.com/
```

`-s` hides the progress meter and error messages. Adding `-S` puts error messages back. `--max-time 10` limits the time curl spends on the transfer. With a successful request for an HTML page, you can see the HTML that a browser would render.

```html
<!doctype html>
<html>
<head>
    <title>Example Domain</title>
...
```

A plain curl request for a page uses GET to request its content. Use `curl -I` to send HEAD when you only need the status and headers. A redirect such as `302 Found` can include a `Location` header that tells the client which URL to try next. If curl reports a proxy's connection status first, read the later status for the HEAD request.

```text
$ curl -I https://example.com/
HTTP/1.1 200 OK
Content-Type: text/html; charset=UTF-8
...
```

`nslookup` asks a DNS server about a name. In the example below, the first address identifies the server queried. The address under `Name` is the answer. `Non-authoritative answer` means the response did not come with a claim of authority over that name. Output varies by system and query result.

```text
$ nslookup example.com
Server:    192.168.1.1
Address:   192.168.1.1#53

Non-authoritative answer:
Name:   example.com
Address: 192.0.2.10
```

A careful check usually combines commands rather than relying on one. If DNS fails, use `nslookup` to confirm the name problem. If DNS works but HTTP fails, use `curl -I` to inspect the status or timeout. If ping fails but curl succeeds, remember that ICMP may be blocked while normal web traffic is allowed.

When you write a handoff note, include both the command and your interpretation. For example, "`nslookup api.example.com` returned `203.0.113.100`, so DNS produced an address from my laptop's resolver; `curl -I` to that name returned `500`, so an HTTP responder reported an unexpected condition." That note lets the next engineer see the evidence and the questions that remain open.

---

## When This Doesn't Apply

This beginner model does not replace deeper network engineering. It will not teach you subnet calculations, packet captures, BGP routing, TLS certificate validation, service mesh policy, or Kubernetes Container Network Interface internals. Those topics matter later, but starting with them would hide the more common beginner need: deciding whether a failure belongs to name lookup, address reachability, port selection, or application response.

The model also does not mean every tool is authoritative in every environment. Corporate networks, VPNs, proxies, firewalls, and cloud load balancers can deliberately change what a command sees. A proxy may allow browser traffic while direct `curl` requests fail, or a firewall may allow HTTPS while blocking ping. The lesson is to interpret each command according to what it actually tests.

Use the pattern of layered evidence when you are new to a system. Start with the name, then the address, then the port, then the protocol response, and keep notes about where each test ran. Avoid the anti-pattern of changing DNS records, firewall rules, application code, and Kubernetes manifests all at once, because that destroys the evidence trail and makes the next symptom harder to explain.

| Pattern | Use It When | Why It Works |
|---------|-------------|--------------|
| Test from the failing location | A report comes from one laptop, Pod, or server | The source network path is part of the bug |
| Separate name from address | A hostname fails or returns a surprising endpoint | DNS can fail while the destination server is healthy |
| Name the port explicitly | A service is reachable in one tool but not another | Ports identify the specific program, not just the host |
| Prefer evidence over labels | Someone says "network issue" or "site down" | The same phrase can describe several unrelated failures |

An anti-pattern worth calling out early is treating a successful ping as proof that the application is healthy. Ping can show that one kind of network probe received a reply, but it does not prove HTTP works, the database accepts connections, DNS points at the intended host, or Kubernetes routed traffic to healthy Pods. It is a useful knock, not a full health check.

Another anti-pattern is treating a `404` as proof of a network outage or an absent resource. An HTTP responder answered, but it may not have found a representation or may be withholding disclosure. Check the URL, endpoint, routing, content, and authorization policy rather than assuming either complete network failure or complete network correctness.

---

## When You'd Use This vs Alternatives

Choose the probe that answers the first open question. Record its output before escalating the issue or changing configuration.

When a probe narrows the problem without explaining it, choose a follow-up that tests the same address, port and path. The table pairs common observations with their next checks.

| Situation | First Tool | What It Can Tell You | Better Follow-Up If Needed |
|-----------|------------|----------------------|----------------------------|
| Hostname looks wrong | `nslookup` | Whether DNS returns an address | Check DNS provider records and TTL |
| Host may be unreachable | `ping -c 4` | Whether ICMP replies arrive | Test the actual application port |
| Website or API misbehaves | `curl -I` | HTTP status and headers | Inspect app logs, proxy logs, or routes |
| Local and external address observations differ | `curl` with an address echo service | What address the service sees | Compare address families and check where translation or forwarding occurs |
| Kubernetes API is unreachable | Full `kubectl` command output | What error the client reports | Check the configured endpoint and credentials; 6443 is a common API server port |

Use the deeper alternatives when the first evidence points there. If DNS resolves to the expected address and `curl` returns a `500`, application logs are a better next stop than more DNS commands. If the address and port time out from one network but work from another, firewall or routing evidence matters more than code changes. The beginner tools do not solve every issue; they tell you where a sharper tool belongs.

---

## Did You Know?

An empty DNS answer can mean the name exists without a record of the type you requested. For example, a name with an IPv6 address may have no IPv4 address record. Keep the requested record type with your result so you can distinguish this case from `NXDOMAIN`.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting `-c` with ping | On Linux and macOS, `ping` often keeps running until interrupted | Use `ping -c 4 host.example` or press **Ctrl+C** to stop a long-running probe |
| Pinging a site that blocks ICMP | A server or firewall may drop ping traffic while allowing web traffic | Treat ping failure as a clue, then test the real service with `curl -I` |
| Confusing IP address and port | Both appear near each other in connection strings, so beginners merge them mentally | Say the full destination as `address:port`, such as `192.168.1.42:80` |
| Treating a private IP as publicly reachable | Addresses in the private ranges are outside public routing | Check whether clients have an authorized route or a published entry point |
| Forgetting the URL scheme with curl | Without a scheme, curl generally assumes HTTP | Include `http://` or `https://` to test the intended protocol |
| Assuming DNS failure means the server is down | A missing or stale DNS record can fail before traffic reaches the server | Test the known IP when appropriate, then repair the DNS record or cache plan |
| Calling every `404` a network problem | A responder answered, but did not find or disclose a representation | Check the URL, endpoint, routing, authorization policy, and application logs |
| Changing multiple layers at once | Pressure during an outage makes random edits feel productive | Change one thing at a time and rerun the same evidence-gathering command |

---

## Quiz

<details><summary>Question 1. Two laptops use <code>192.168.1.42</code> and <code>192.168.1.43</code> behind the same NAT router. They visit the same address-checking site over IPv4. Why might the site report the same address to both?</summary>

Both local addresses are in the private IPv4 range. The router can translate both requests to use its public IPv4 address. The site reports the external address it observes for each request.

</details>

<details><summary>Question 2. Your laptop can open the same HTTPS URL that times out for a colleague at home. What would you compare before changing the server?</summary>

Compare the resolved address, destination port, source network and time of the two attempts. Your successful request establishes what happened on your path. It leaves the path from your colleague's network open for investigation.

</details>

<details><summary>Question 3. You moved the website to a new address. Two resolvers reply, but only one returns the new address. How could both lookups have succeeded?</summary>

One resolver may still have the previous address cached under its TTL. Compare each answer and lookup time with the records for the zone before touching the server.

</details>

<details><summary>Question 4: A customer says the website is down. You run <code>curl -I https://example.com</code> and receive <code>500 Internal Server Error</code>. What does the response show, what remains open, and what would you check next?</summary>

An HTTP responder reported an unexpected condition for this request. It could be a gateway or another intermediary, so the response alone does not prove that the intended application was reached or that DNS selected the expected endpoint. Compare the destination with the expected endpoint and inspect gateway and application logs.

</details>

<details><summary>Question 5. A teammate asks whether the responder sends a redirect and where it points. Which command would you use first, and which two pieces of output would you record?</summary>

Use `curl -I` with the exact URL and record the status and the `Location` header if present. HEAD returns the headers without a response body. Test a GET separately if the issue specifically concerns that method.

</details>

<details><summary>Question 6: An application should connect to a database at <code>10.0.5.50:5432</code>, but the logs say <code>Connection refused to 10.0.5.50 on port 80</code>. What is the most likely configuration error?</summary>

The logged attempt uses the expected address but the wrong port. Port 80 is the conventional HTTP port, while the scenario specifies port 5432 for the database. A refusal can result from a missing listener or an active rejection. Check the connection configuration and verify the intended database endpoint before changing it.

</details>

<details><summary>Question 7. A Kubernetes Service accepts traffic on port 80 and forwards to port 8080 on the selected Pods. A teammate sets the caller to use port 8080 on the Service name. What should the caller use?</summary>

Use the Service name and its port 80. The Service's target port 8080 identifies the destination port for traffic forwarded to a selected Pod.

</details>

---

## Hands-On Exercise: Exploring the Network

### Objective

Build a short troubleshooting note for a teammate who has only heard that a site is down. Record the command, what you observed, and one justified next check. Use the guided probes first, then write the same kind of note for the three diagnostic cases and the Kubernetes request.

### Setup

Use one Bash session on Linux, macOS or Windows Subsystem for Linux (WSL). Check for all three tools. Look for an executable path or shell command name for each. If a tool is missing, use the corresponding worked example until you can install it.

```bash
command -v curl ping nslookup
```

The first task uses a known local address to show an echo reply before you try a name over a public network. In an incident, choose the first probe from the reported symptom. Use the synthetic outputs below if your network restricts the public requests.

### Tasks

1. **Start with a local ping.** Send two echo probes to `127.0.0.1`, the IPv4 loopback address. This tests your own machine without a public network path.

```bash
ping -c 2 127.0.0.1
```

<details><summary>Solution notes</summary>

Look for two reply lines with `time=` values. A successful loopback probe tells you the local echo path works. If ping reports `Operation not permitted`, record the permission error and continue with DNS and HTTP. Use the synthetic ping transcript to practise reading a reply.

</details>

2. **Try the same probe across the network.** Predict what could differ when the destination is `example.com`. Run the check if your network permits public ping, then record the resolved address if shown and any reply times.

```bash
ping -c 4 example.com
```

<details><summary>Solution notes</summary>

Record a lookup error separately from a resolved address that sends no echo replies. Compare the reply times with loopback only when both probes reply. Continue to DNS and HTTP even if the public probe fails.

</details>

3. **Find your local IP address.** Use the command that matches your operating system, then decide whether the result looks private. A private address commonly starts with `192.168.`, `10.`, or a `172.16` through `172.31` range.

On macOS, substitute your active interface if it differs from `en0`. If `ipconfig` prints no address, use the address shown in your network settings or record that the interface has no IPv4 result from this command.

```bash
ipconfig getifaddr en0
```

On Linux, look for an IPv4 address in the list. If you have several and cannot identify the one your connection uses, label each candidate. If the list is empty, check whether you have an active connection and record that the command found no eligible interface address.

```bash
hostname -I
```

<details><summary>Solution notes</summary>

Compare each IPv4 candidate with the three private ranges above. Addresses outside those ranges can still be special-purpose, as the loopback example shows. Record when the available evidence is insufficient to label an address public.

</details>

4. **Compare with an external view.** If your network permits it, query ipify for the address it observes. Keep that value in your private notes. If the request fails, use the synthetic result in the IP addresses section.

```bash
curl -sS --max-time 10 https://api64.ipify.org
```

<details><summary>Solution notes</summary>

Compare the result with your local address. With IPv4 NAT, the destination sees the translated address. If one result is IPv4 and the other is IPv6, the two checks used different address families, so this comparison alone cannot establish that NAT was involved.

</details>

5. **Resolve a domain name.** Use `nslookup` to ask for addresses for `example.com`. Write down the resolver and one address from the answer. If the lookup fails, record the error from this resolver.

```bash
nslookup example.com
```

<details><summary>Solution notes</summary>

The first address identifies the DNS server queried in the example format above. Use an address in the answer section as the result for the name. If the resolver connection is refused or no server can be reached, record the error and check the configured resolver or network connection. Continue to the HTTP step to record what its client sees.

</details>

6. **Fetch a web page.** Use HTTPS explicitly. Look for an HTML title in the body.

```bash
curl -sS --max-time 10 https://example.com/
```

<details><summary>Solution notes</summary>

Expect HTML with a title for Example Domain. If you receive something else, use the next step to inspect the HTTP status. If curl reports a lookup, connection or timeout error, record it separately from any HTTP response. The example domain's web service is best effort.

</details>

7. **Examine server response headers.** Find the HTTP status line. If you are using a proxy, distinguish any proxy connection response from the response to the HEAD request.

```bash
curl -sSI --max-time 10 https://example.com/
```

<details><summary>Solution notes</summary>

A `200` means the responder reports success for this HEAD request. A redirect also supplies HTTP evidence. Look for its `Location` header when present. Record the status and explain which responder or path details the status leaves open.

</details>

8. **Compare a second path.** Predict how a `404` for this path would differ from the lookup error in Task 5.

```bash
curl -sSI --max-time 10 https://example.com/this-page-does-not-exist
```

<details><summary>Solution notes</summary>

A `404` is an HTTP response. The responder may have no representation for the path or may be withholding it. If you receive another status, record it and compare it with the first HEAD request. Use Incident C below to practise interpreting a `404` if your live check produced a different result.

</details>

9. **Save the response.** Create a fresh practice directory before writing the file. `mktemp -d` replaces the Xs with a unique suffix. Keep the path in `network_lab` for cleanup. Stop if setup reports an error. Check that `pwd` identifies the new directory and `ls -a` shows only `.` and `..`.

```bash
network_lab=$(mktemp -d "$HOME/kubedojo-networking.XXXXXX") && cd -- "$network_lab"
pwd
ls -a
```

Redirect the response body to `my-first-webpage.html` in the practice directory. `-f` makes curl report an error for most HTTP responses with status 400 or above. `&&` runs `cat` only if curl returns success and the file is nonempty.

```bash
curl -fsS --max-time 10 https://example.com/ > my-first-webpage.html &&
  test -s my-first-webpage.html && cat my-first-webpage.html
```

<details><summary>Solution notes</summary>

Check the title again. If curl prints an error or the file is empty, inspect the status and headers as in Task 7 before interpreting the file. Shell redirection can create the file even when the transfer fails.

</details>

After saving any notes you want to keep, run cleanup from the same shell and practice directory. The first check stops the chain if you have moved elsewhere. It removes the downloaded file, returns to your home directory, then removes the practice directory only if it is empty.

```bash
test -n "$network_lab" && test "$PWD" = "$network_lab" &&
  rm -f -- my-first-webpage.html && cd -- "$HOME" && rmdir -- "$network_lab"
```

If `rmdir` reports other files in the directory, inspect them before deciding what to keep.

### Practice diagnosing network reports

Practise diagnosing connectivity failures from DNS, echo and HTTP evidence. The transcripts are synthetic. For each case, write what you observed, what remains uncertain and what you would check next.

**Incident A. The missing API name.** A developer's test suite cannot connect to `api.example.com`. You gather these checks from the same workstation.

```text
$ nslookup api.example.com
Server:    192.168.1.1
Address:   192.168.1.1#53

** server can't find api.example.com: NXDOMAIN

$ curl -I http://203.0.113.100
HTTP/1.1 200 OK
Content-Type: application/json
Date: Thu, 17 Sep 2026 11:20:00 GMT
```

What did each check establish, and what would you verify before changing the name or address?

<details><summary>Hints and diagnosis for the API name</summary>

<details><summary>Hint 1: Which kind of evidence?</summary>

Which command tests the name, and which sends an HTTP request to an address?
</details>

<details><summary>Hint 2: Narrow the conclusion</summary>

Does the direct-IP response identify the site that would answer the named request?
</details>

<details><summary>Diagnosis and layer analysis for Incident A</summary>

The resolver reported `NXDOMAIN`. The direct-IP request received `200`, potentially from a different virtual host. Compare the expected name and address with the authoritative DNS records and see whether the resolver has an earlier answer cached.

</details>

</details>

**Incident B. The silent ping probe.** An automated alert reports packet loss for `payment-gateway.example.com`. You gather these two checks.

```text
$ ping -c 4 payment-gateway.example.com
PING payment-gateway.example.com (198.51.100.75): 56 data bytes
Request timeout for icmp_seq 0
Request timeout for icmp_seq 1
Request timeout for icmp_seq 2
Request timeout for icmp_seq 3
--- payment-gateway.example.com ping statistics ---
4 packets transmitted, 0 packets received, 100.0% packet loss

$ curl -I https://payment-gateway.example.com
HTTP/2 200
content-type: application/json
date: Thu, 17 Sep 2026 11:22:00 GMT
```

What did the two probes establish, and what would help explain the different results?

<details><summary>Hints and diagnosis for the silent probe</summary>

<details><summary>Hint 1: Which kind of evidence?</summary>

Which protocol does each probe test?
</details>

<details><summary>Hint 2: Narrow the conclusion</summary>

Does a missing echo reply explain why it is missing, or rule out an HTTPS response?
</details>

<details><summary>Diagnosis and layer analysis for Incident B</summary>

No echo replies arrived. An HTTPS responder reported success for the HEAD request. Compare the destinations and timing of both probes before investigating ICMP filtering. If you need to know whether a particular operation works, test that operation.

</details>

</details>

**Incident C. The missing runbook.** A colleague reports an outage after trying to open a runbook. You receive these headers.

```text
$ curl -I https://internal-docs.example.com/team/runbooks/networking
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=UTF-8
Server: nginx/1.24.0
Date: Thu, 17 Sep 2026 11:24:00 GMT
Content-Length: 162
```

What did the response establish, and what would you verify before concluding that the document was removed?

<details><summary>Hints and diagnosis for the runbook</summary>

<details><summary>Hint 1: Which kind of evidence?</summary>

Did the command receive an HTTP response or fail before one arrived?
</details>

<details><summary>Hint 2: Narrow the conclusion</summary>

Does a 404 identify the responding backend or prove that the document is absent?
</details>

<details><summary>Diagnosis and layer analysis for Incident C</summary>

An HTTP responder returned `404` for the URL. Check the URL, the expected endpoint, and the access policy before deciding whether the runbook moved or was removed. Treat the `Server` header as information from the responder. It cannot establish the software running behind an intermediary.

</details>

</details>

### Trace a Kubernetes Service request

Use the name, address, ports and HTTP status to trace this request. In a hypothetical cluster, a Pod looks up `web.shop.svc.cluster.local` and receives the Service's cluster IP `10.96.0.10`. The Service's TCP port is `80` and its target port is `8080`. The Pod makes an HTTP request to the Service name and receives `500`. What would you check next?

<details><summary>Check the Service mapping and response</summary>

The client uses `web.shop.svc.cluster.local` at `10.96.0.10:80`. The Service maps that port to `8080` on its selected Pods. Check that the resolved address and configured mapping are the ones you expect. Use the application's request logs to identify which backend handled the request and investigate the `500`.

</details>

### Success Criteria

You have completed this exercise when you can explain the evidence from each command without treating every failure as the same kind of outage:

- [ ] Compare the local and public ping observations, including missing public replies if applicable.
- [ ] Compare a local IPv4 address with the private ranges and identify any uncertainty about its scope.
- [ ] Explain the local and external address comparison from your probes or the supplied examples.
- [ ] Look up a domain name with `nslookup` and identify the returned address.
- [ ] Fetch a web page with `curl` and recognize raw HTML output.
- [ ] Compare the HEAD results and explain what a `404` establishes in Incident C.
- [ ] Save a web page to a file and read that file from the terminal.
- [ ] Explain whether each command tested DNS, address reachability, a port, or HTTP behavior.
- [ ] Explain what each diagnostic transcript shows, what remains uncertain, and what to check next.
- [ ] Trace the Kubernetes request through its name, address and port mapping, then choose a follow-up check for the HTTP response.

---

## Sources

- [RFC 1918: Address Allocation for Private Internets](https://www.rfc-editor.org/rfc/rfc1918)
- [RFC 3022: Traditional IP Network Address Translator](https://www.rfc-editor.org/rfc/rfc3022)
- [RFC 5737: IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737)
- [RFC 6335: Service Name and Transport Protocol Port Number Registry Procedures](https://www.rfc-editor.org/rfc/rfc6335)
- [Kubernetes 1.35: Service](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes 1.35: DNS for Services and Pods](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes 1.35: Pods](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/)
- [RFC 1034: Domain Names - Concepts and Facilities](https://www.rfc-editor.org/rfc/rfc1034)
- [RFC 1035: Domain Names - Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035)
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.txt)
- [Kubernetes 1.35: Ports and Protocols](https://v1-35.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/)
- [RFC 8200: Internet Protocol, Version 6 Specification](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 9293: Transmission Control Protocol](https://www.rfc-editor.org/rfc/rfc9293)
- [RFC 768: User Datagram Protocol](https://www.rfc-editor.org/rfc/rfc768)
- [IANA IPv4 Special-Purpose Address Registry](https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml)
- [IANA Example Domains](https://www.iana.org/help/example-domains)
- [curl command line tool manual](https://curl.se/docs/manpage.html)
- [Linux ping manual](https://man7.org/linux/man-pages/man8/ping.8.html)
- [macOS ping manual source](https://raw.githubusercontent.com/apple-oss-distributions/network_cmds/main/ping.tproj/ping.8)
- [macOS ipconfig manual source](https://raw.githubusercontent.com/apple-oss-distributions/bootp/main/ipconfig.tproj/ipconfig.8)
- [Debian hostname manual](https://manpages.debian.org/bookworm/hostname/hostname.1.en.html)
- [Kubernetes 1.35: Controlling Access to the Kubernetes API](https://v1-35.docs.kubernetes.io/docs/concepts/security/controlling-access/)
- [Debian nslookup manual](https://manpages.debian.org/bookworm/bind9-dnsutils/nslookup.1.en.html)
- [Apache: Name-based Virtual Host Support](https://httpd.apache.org/docs/2.4/vhosts/name-based.html)
- [RFC 9499: DNS Terminology](https://www.rfc-editor.org/rfc/rfc9499.html)
- [RFC 792: Internet Control Message Protocol](https://www.rfc-editor.org/rfc/rfc792.html)
- [NIST: Firewall](https://csrc.nist.gov/glossary/term/firewall)

## Next Module

**Next Module**: [Module 0.8: Servers and SSH](../module-0.8-servers-and-ssh/) - Learn what a server is, where servers live, and how to connect to them remotely.
