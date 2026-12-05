---
title: "Module 0.11: Your First Server -- Putting It All Together"
slug: prerequisites/zero-to-terminal/module-0.11-your-first-server
sidebar:
  order: 12
revision_pending: false
---
> **Complexity** `[MEDIUM]` · Capstone project
>
> **Time to Complete** Plan 90–120 minutes. If you choose the VM path, set up access with the owner before starting the exercise.
>
> **Prerequisites** [Module 0.1](../module-0.1-what-is-a-computer/) through [Module 0.10](../module-0.10-what-is-the-cloud/).

## What You'll Be Able to Do

- **Deploy** a web page from the terminal on a local Docker container or an authorized cloud VM. Identify the nginx process that serves it.
- **Trace** a request from a browser URL through the address, port and nginx configuration to an HTML file and back as an HTTP response.
- **Diagnose** a failed request by comparing the response, listener state and served file. Change one thing, then test the same URL again.
- **Choose** between a local demo and a remote server based on who needs access, which administration skills you want to practice and what you must clean up.

## Why This Module Matters

Hypothetical scenario. A friend is watching you work and asks what all those terminal commands can produce. You have an HTML file on your laptop. Your job is to make that file appear in a browser through an HTTP request, then explain where you would look if the page stopped loading.

## What a web server does

A web server is a program that accepts requests and sends responses. In this lesson nginx is the server. It listens for requests on a port and uses its configuration to decide which content to send.

Follow one request to `http://127.0.0.1:8080/index.html`:

| Handoff | What happens | What you can check |
| --- | --- | --- |
| Browser → host | The browser connects to address `127.0.0.1`, which refers to the same machine, on port `8080`. A name in the URL may need to be resolved to an IP address first. | Compare the address and port in the URL with the one you published. |
| Host → container | Docker forwards the request on host port `8080` to port `80` in the container. nginx listens on that container port. | Read the published mapping with `docker port` and look for `127.0.0.1:8080`. |
| Request → file | The browser asks for `/index.html` with an HTTP GET. For this static page, nginx adds the URL path to its configured document root, the base directory for served files. | Confirm that the file you changed is under the document root in the environment where nginx runs. |
| Server → browser | nginx sends an HTTP status and the requested HTML on success. | Read the status and save the body with `curl`. Compare the saved bytes with your file. |

**Pause and predict.** Suppose the request reaches nginx, but nginx cannot find `/index.html` at the location it serves. What observation would distinguish that from an inability to connect?

<details>
<summary>Check the two symptoms</summary>

With the default static-file configuration, nginx can return HTTP `404` for a missing file. A client that cannot connect directly to any responder has no HTTP status to read. A `404` gives you a place to investigate the requested path and the server's configuration.
</details>

## Did You Know?

A URL can omit the port and still select one. HTTP defaults to port `80` and HTTPS defaults to `443`. In the first example the explicit `8080` selects the host port. Use the `http://` scheme in the exercise, which publishes an ordinary HTTP endpoint.

## Choose where to run nginx

| What you need | Path | What you own in the exercise |
| --- | --- | --- |
| A demo that runs on your own screen | **A. Local Docker.** The exercise publishes the port on IPv4 loopback. Start here if your lab already has Docker. | Your container and local HTML file. No cloud account is needed for this path. |
| Practice with a different machine and a network boundary | **B. Cloud VM.** Use a prepared disposable Ubuntu VM and compare a request from inside it with one from your computer. | Your session and the VM's lab resources. Agree with the owner on the network rules and teardown before starting. |

On the VM, SSH gives you a remote shell for administration. HTTP goes to nginx through a separate port. A working SSH session confirms that you reached SSH at the tested endpoint. Test HTTP separately. For a public HTTP test, you also need an authorized public endpoint, a listener and access rules that permit your client's traffic.

In both paths nginx reads its document root from configuration. The official nginx container image uses `/usr/share/nginx/html/` for its default site. The Ubuntu package site uses `/var/www/html/` by default. Keep the two paths separate when you copy a file.

Use a VM your instructor prepared or one you already prepared from your provider's guide. For Option B, confirm the assigned public IP, login name, key path, trusted host-key fingerprint and permitted client addresses with the owner. Arrange SSH access on port `22` and HTTP test access on port `80` from your approved source address. Use another terminal window for the external test, and keep the page free of personal information or secrets. If you have no authorized VM, use Option A and write down which two endpoints you would test on the VM and what each would tell you.

### Cloud documentation snapshot (as of 2026-12)

Check current documentation and billing with the resource owner before creating or retaining anything.

| Provider | Find the VM and network setup steps | Review teardown |
| --- | --- | --- |
| Amazon EC2 | [Launch and connect to an instance](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/EC2_GetStarted.html) | [Resources and charges when an instance stops](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html) |
| Google Compute Engine | [Create and start a VM instance](https://docs.cloud.google.com/compute/docs/instances/create-start-instance) | [Delete an instance and choose what to retain](https://docs.cloud.google.com/compute/docs/instances/deleting-instance) |

## Common Mistakes: Read the symptom first

| What you see | First comparison |
| --- | --- |
| `curl: (7)` with a connection-refused message | Compare the URL and published port, then check whether the intended process is listening. A connection error does not tell you which device rejected or missed the connection. |
| A timeout | Check the exact address and port, then compare an inside request with the external request. If the inside request returns your page, check the listener address and the access rule for the external client before changing either. |
| HTTP `404` | A responder returned an HTTP status. Check the URL path and the document root before editing firewall rules. |
| HTTP `200` with unexpected HTML | Compare the response body with the file you edited. Look at the requested URL and the configuration that selects the file. Counting any `200` as success can hide a wrong-file or wrong-endpoint error. |

For example, suppose an inside request to the VM returns your custom HTML while an external request times out. Start by checking that the external URL uses the assigned IP. In the VM's socket list, `127.0.0.1:80` means that socket accepts only IPv4 loopback connections. A public request needs a listener it can reach. If the address and listener match the intended path, inspect the provider rule for the client and port. The two requests give you evidence about different paths, even when they request the same file.

## Quiz

<details>
<summary>1. A working local container maps 127.0.0.1:9090 to port 80. A browser still uses port 8080. What should you change first?</summary>

Use port `9090` in the URL. The port in the URL selects the host-side mapping. Port `80` is the port inside this container. Test the updated URL before editing the file or reconfiguring nginx.
</details>

<details>
<summary>2. You copied index.html into /var/www/html inside the official nginx container, but the welcome page still appears. Where would you check?</summary>

Check the container configuration and copy destination. The official image uses `/usr/share/nginx/html/` for its default site. `/var/www/html/` is the default Ubuntu package site's document root in Option B. Verify the served body again after copying to the right path.
</details>

<details>
<summary>3. The VM's HTTP test works inside the server at 127.0.0.1. The socket list shows only 127.0.0.1:80. Would permitting TCP 80 in the provider firewall make a direct request to the VM's public IP work?</summary>

A rule alone does not change the listener. The local request used the loopback address, which is on the VM itself. Inspect the listener configuration with the owner and decide whether an approved external address should be served. Then verify the access rules for that address and client.
</details>

<details>
<summary>4. A teammate needs to verify a demo from a different network. Which lab path would you choose and what evidence would you ask them to record?</summary>

Use the authorized remote path when you need the teammate's independent network test. Give them the approved endpoint and ask for the exact URL, status and a line of the response body. Compare those with your inside test. The loopback URL in Option A is a local demo address.
</details>

<details>
<summary>5. The browser shows an older title, but a fresh curl request to the same URL returns your new title. Which part of the path would you compare next?</summary>

Confirm that the browser requested the same address, port and path. If they match, refresh the browser and compare its response with the fresh request before editing server files again. The terminal response already returned the new title.
</details>

## Hands-On Exercise: Make it yours

Give your demo a distinctive title so you can recognize the response. In your lab notes, keep the URL, symptom, command and conclusion for each test. Start by making the page work, then predict what changes when you break one part of the request path.

### Option A. Check the Docker endpoint

Use a Bash shell with curl 7.71 or later and a preconfigured local Docker Engine on a machine you are authorized to use. Check the context's endpoint and the **Server** version. `docker --version` prints the client version. Save the selected context in `lesson_context`. A context identifies the Docker endpoint. The later commands pass `--context` to keep using that checked endpoint. Keep the same terminal for the whole exercise.

If you are preparing your own machine, use the [Docker Engine installation guide](https://docs.docker.com/engine/install/) for your operating system before starting the exercise.

```bash
lesson_context=$(docker context show)
docker context inspect "$lesson_context"
docker --context "$lesson_context" version
```

Proceed only if the endpoint is your authorized local Docker Engine and its Server version is at least `28.0.0`. Older Docker releases can expose localhost-published ports to other hosts on the same local network segment. Even with a current release, custom routing and firewall rules affect reachability. If you cannot confirm the runtime or policy, ask your instructor for a prepared environment.

In the context output, read `Host` under `Endpoints` → `docker`. An example on Linux is `unix:///var/run/docker.sock`. In the version output, read `Version` under `Server`, below the separate `Client` section. If you own the machine and set up Docker yourself, check the endpoint against that setup.

### Option A. Create, start and verify

The image packages the files and instructions for running nginx. A container is an instance created from that image. `docker create` prepares the instance and prints its ID without starting it. Docker pulls the image if it is missing. This example uses a digest to select the same published nginx image. Your Docker Engine selects the matching platform from it.

```bash
lesson_image='nginx@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3'
lesson_container=$(docker --context "$lesson_context" create -p 127.0.0.1:8080:80 "$lesson_image")
printf '%s\n' "$lesson_context" "$lesson_container"
```

Stop if creation fails or the ID is empty. Copy the printed context and full container ID into your lab notes. If you close the shell, check the saved context's endpoint again and use the exact ID you recorded for this creation. The `-p` values are the host address, host port and container port. The IPv4 loopback address limits this example's host-side publication. Without a host address, Docker publishes on all host addresses by default.

```bash
docker --context "$lesson_context" start "$lesson_container"
docker --context "$lesson_context" port "$lesson_container" 80/tcp
docker --context "$lesson_context" top "$lesson_container"
```

Expect `127.0.0.1:8080` from the port command and an nginx process in `docker top`'s process list. If the start fails because the address and port are in use, remove only the container ID created in the preceding block with `docker --context "$lesson_context" rm "$lesson_container"`. Choose an unused host port and use it in the mapping and your test URLs. If you lose the context or ID, recover your creation evidence before removing anything.

Before replacing the welcome page, decide which file you need to change. The image serves static files from `/usr/share/nginx/html/` with its default configuration. Create a fresh temporary directory and write your demo page there. Replace the sample title and sentence with your own text inside the block.

```bash
lesson_dir=$(mktemp -d) && cat > "$lesson_dir/index.html" <<'HTML'
<!doctype html>
<meta charset="utf-8">
<title>My first server</title>
<h1>My first server</h1>
<p>I deployed this page from the terminal.</p>
HTML
```

The `&&` runs `cat` only if `mktemp` succeeds. The quoted `HTML` marker tells Bash to send the following lines as literal input to `cat`, up to the closing marker. The `>` writes that input to `index.html` in the new directory. Stop if that step fails. Copy the file to the container's document root.

```bash
docker --context "$lesson_context" cp "$lesson_dir/index.html" "$lesson_container:/usr/share/nginx/html/index.html"
```

Ask for the file over HTTP. `curl` saves the response body with `-o` and prints the HTTP status with `-w`. `--noproxy 127.0.0.1` keeps this loopback request direct. The retry options repeat this GET up to four times if startup causes an error such as a refusal or a reset. `cmp` compares the saved body with the source file byte for byte and is quiet when they match.

```bash
curl --noproxy 127.0.0.1 --retry 4 --retry-all-errors --max-time 5 -sS -o "$lesson_dir/served.html" -w '%{http_code}\n' http://127.0.0.1:8080/index.html
cmp "$lesson_dir/index.html" "$lesson_dir/served.html"
```

Record the expected `200` and matching body. Then open `http://127.0.0.1:8080/index.html` in your browser and look for your title. If you see the welcome page or different HTML, check the container ID, copy destination and URL before changing ports.

### Option A. Break the listener, explain the result and restore it

Your demo needs to come back at the same URL after a stop. Before running these commands, write down the outcome you expect and which layers you are leaving alone. A connection failure should look different from an HTTP error page.

```bash
docker --context "$lesson_context" stop "$lesson_container"
curl --noproxy 127.0.0.1 --max-time 5 -sS http://127.0.0.1:8080/index.html
```

Expect a connection failure if no other process is listening there. Keep the error message. Decide how to restore the path, then use the hints if needed.

<details>
<summary>Hint 1: Locate the break</summary>

You kept the URL and HTML file. Which part of the handoff did the stop interrupt?
</details>

<details>
<summary>Hint 2: Choose the resource</summary>

Check the ID from creation. The stopped container still holds the copied HTML. Starting that same container brings its original mapping and file back into use.
</details>

<details>
<summary>Hint 3: Confirm the repair</summary>

Start the captured container with `docker start`, then rerun the request and compare the saved response with `index.html`. If the final status is `200` but the bytes differ, check the copy destination. If the retries end without an HTTP response, check the start result and the mapping before copying again. For `404`, compare the URL and document root.
</details>

```bash
docker --context "$lesson_context" start "$lesson_container"
curl --noproxy 127.0.0.1 --retry 4 --retry-all-errors --max-time 5 -sS -o "$lesson_dir/served.html" -w '%{http_code}\n' http://127.0.0.1:8080/index.html
cmp "$lesson_dir/index.html" "$lesson_dir/served.html"
```

A refusal or reset message can appear before a final `200` when a retry succeeds. Record the diagnostic, if any, the final status and the comparison. The repair passes when `curl` succeeds with `200` and `cmp` finds identical bytes. For an optional extension, make a second HTML file named `notes.html` with a different title. Predict its URL, copy the file to the same web root and verify both pages at their own URLs. Leave the port mapping and the original file alone.

When you are finished, stop and remove the container you created. Your demo files remain in the temporary directory.

```bash
docker --context "$lesson_context" stop "$lesson_container"
docker --context "$lesson_context" rm "$lesson_container"
```

### Option B. Open the remote shell and check nginx

Use this path only on the prepared VM described above. From your computer, replace `YOUR_USER`, `YOUR_PUBLIC_IP` and the key path before running the commands. `chmod 400` gives the file owner read permission and gives group and other users no permissions. `ssh -i` selects the private key for authentication. Check the displayed host-key fingerprint with the owner before accepting a new host key.

```bash
chmod 400 ~/Downloads/my-key.pem
ssh -i ~/Downloads/my-key.pem YOUR_USER@YOUR_PUBLIC_IP
```

After login, run the following in the VM's shell. The prepared VM should have sudo, nano and curl. Install nginx from its configured Ubuntu repositories. `apt update` refreshes the package lists. Read the installation prompt before confirming.

```bash
sudo apt update && sudo apt install nginx
sudo systemctl status nginx
ss -ltn 'sport = :80'
```

`systemctl status` reports the service state and shows the main process when it is running. If it opens a pager, press `q` to return to the shell. In `ss`, `-l` shows listening sockets, `-t` selects TCP and `-n` displays numeric ports. The `sport` expression selects the local port. Record the listener address and service state. If nginx is inactive or there is no listener on port `80`, diagnose that before testing the provider rule.

### Option B. Test both sides, break one file and restore it

Ubuntu's standard nginx site uses `/var/www/html/` as its document root. If you inherited a different configuration, ask the owner which root and listener to use. On the prepared default site, save a new `first-server.html` in that directory. If the filename already exists, agree on an unused one and update all the test paths. Copy the short HTML example from Option A, or write your own distinctive title and a line of text.

```bash
sudo nano /var/www/html/first-server.html
curl --noproxy 127.0.0.1 -i --max-time 5 http://127.0.0.1/first-server.html
```

In nano, save with `Ctrl+O`, confirm the name with Enter and exit with `Ctrl+X`. Record the local HTTP status and whether it returned your text. Open a second terminal **on your own computer** and run the external test, replacing the IP placeholder.

```bash
curl -i --max-time 5 http://YOUR_PUBLIC_IP/first-server.html
```

The `-i` flag includes response headers so you can read the status line as well as the body. Compare the two responses. If only the external request fails, check the VM's assigned address and the rule for TCP port `80` from your client. If both responses show the wrong content, compare the URL and document root before editing network rules.

In the VM terminal, predict what your same URL will return after the file moves. Rename only your own file and decline any prompt to overwrite another file.

```bash
sudo mv -i /var/www/html/first-server.html /var/www/html/first-server.off
curl --noproxy 127.0.0.1 -i --max-time 5 http://127.0.0.1/first-server.html
```

The default site returns `404` for that missing path. Record the actual result and check whether it still contains your title. Restore the original filename and repeat the same local and external tests. Explain why this observation differs from the stopped-container test.

```bash
sudo mv -i /var/www/html/first-server.off /var/www/html/first-server.html
curl --noproxy 127.0.0.1 -i --max-time 5 http://127.0.0.1/first-server.html
```

After the final external check, type `exit` in the VM shell. Follow the agreed teardown with the resource owner. Check which disks and addresses remain allocated and confirm the resulting inventory and billing. Closing SSH ends the session. It does not delete the VM or its resources.

### Success criteria

- [ ] Your page's title appeared at the expected URL, and you recorded its status and body before the break and after the repair.
- [ ] You can show the change that caused the failure and name the first handoff you checked.
- [ ] You can trace the request through the port and nginx to the file, and describe one layer the other deployment path would add.
- [ ] You stopped and removed the practice container, or confirmed the VM's agreed teardown with its owner.

To apply the same method to a different service, sketch the endpoint, the process that answers and where its response comes from. Choose one observation you would take before changing its configuration.

## Sources

- [HTTP methods, response codes and URL schemes (RFC 9110)](https://www.rfc-editor.org/rfc/rfc9110.html)
- [nginx beginner's guide to serving static content](https://nginx.org/en/docs/beginners_guide.html)
- [Docker port publishing and direct routing](https://docs.docker.com/engine/network/port-publishing/)
- [nginx Docker Official Image](https://hub.docker.com/_/nginx)
- [OpenSSH client manual](https://man.openbsd.org/ssh)
- [curl command-line manual](https://curl.se/docs/manpage.html)

## Next Module

Continue to [Cloud Native 101](/prerequisites/cloud-native-101/module-1.1-what-are-containers/) and then [Kubernetes Basics](/prerequisites/kubernetes-basics/module-1.1-first-cluster/). For more practice with processes, files and networking, take the optional [Linux Fundamentals](/linux/) route.
