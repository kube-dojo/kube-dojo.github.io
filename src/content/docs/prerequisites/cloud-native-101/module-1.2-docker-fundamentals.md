---
revision_pending: false
title: "Module 1.2: Docker Fundamentals"
slug: prerequisites/cloud-native-101/module-1.2-docker-fundamentals
sidebar:
  order: 3
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: Module 1.1: What Are Containers?
>
> **Environment**: Use Bash, curl, and a local Docker Engine set up for Linux containers with the Compose plugin. Confirm you have access to the practice engine before starting.

## What You'll Be Able to Do

- Build an image from a Dockerfile and explain how build inputs, instruction order, and the base image affect it.
- Run a named container with a published port and a runtime setting. Keep a file across container replacement with a Docker volume.
- Diagnose an exited container with logs and inspection. Use process and file checks once the replacement is running.
- Check which user the application runs as and explain how to choose a compatible base image.
- Run cooperating services with Compose and identify when a problem calls for a cluster orchestrator.

## Why this module matters

Suppose a teammate can start a web app on their laptop, but your terminal shows an error. You need to find out which image you both used, how each container started, and where each request went. In this lesson you will run that investigation against a small greeting app. The evidence you collect comes from the same image, start configuration, process, and request path you check when a larger service fails.

## Installing Docker

Use the [Docker Engine installation guide](https://docs.docker.com/engine/install/) or the [Docker Desktop guide](https://docs.docker.com/desktop/) to prepare a local practice engine for Linux containers. The terminal checks at the start of the exercise confirm which engine the client reaches.

**Lab setup.** Check the engine version and base image against the settings below.

| Item | Exercise setting |
| --- | --- |
| Docker Engine | Use Server version 28.0.0 or later. Docker documents that other hosts on the same local network may reach ports published to localhost on older releases. |
| Base image | The [Python 3.12.16 slim image](https://hub.docker.com/v2/repositories/library/python/tags/3.12.16-slim) supplies the interpreter. The exercise pins the image index digest this tag had on 28 November 2026. |

## From Dockerfile to running process

A Dockerfile is a recipe for building an image. An image packages files and configuration. A container runs a command from the image and has its own writable layer. Two containers can start from the same image and receive different environment variables.

Module 1.1 introduced images, registries, and tags. Here you will use a pinned base image and build your own image on top of it.

| Dockerfile instruction | What it sets up |
| --- | --- |
| `FROM` | Selects the base image for a build stage. |
| `WORKDIR` | Sets the working directory for later instructions such as `RUN`, `COPY`, and `CMD`. |
| `COPY` | Copies files into the image. In this lesson the files come from the build context. |
| `RUN` | Executes a command during the build. |
| `USER` | Sets the user for later build commands and the default user when the container runs. |
| `EXPOSE` | Documents the intended container port. **Lesson advice.** In this exercise, use `-p` to map a port on the host to that container port. |
| `CMD` | Supplies the default command for this image when you start a container without overriding it. |

In `docker build -t dojo-cn12:lab .`, the final dot chooses the current directory as the build context. The context supplies the files the builder can copy. Use a fresh project directory for the exercise.

### Image build patterns

If an application has dependencies, copy the dependency files and install from them before copying the source code. A change to files used by one instruction can invalidate its cache and the instructions that follow. With the dependency step first, editing only application code can reuse the cached installation.

**Pause and predict:** Two Dockerfiles install from the same dependency file. One copies all project files before installing. The other copies the dependency file, installs, and then copies the app. You edit the app and leave the dependency file alone. Which Dockerfile can reuse the installation step?

<details>
<summary>Check the build inputs</summary>

The second Dockerfile can reuse the installation step. Its inputs up to that step are unchanged. In the first Dockerfile the changed app is an input to the earlier copy, so the installation runs again.

</details>

**Lesson advice.** Choose a base that supplies what the app needs. For a Python app, compare the finished image when you use a base with Python already installed and when you install Python yourself. Test the app and its dependencies on each candidate before you compare sizes. A tag can move to another image. A digest lets you pull the same image version again. Update the digest deliberately when you want a newer base.

The lab app reads a greeting and listens on port 8000. Its Dockerfile uses a non-root `USER` to run the process with fewer privileges. When an app creates a new file, Linux checks whether the process has write access to the parent directory.

## Did You Know?

A file added in one image layer can still take up space after a later layer deletes it. Docker hides the file in the combined filesystem view. When an application needs build tools such as a compiler, a multi-stage build can leave those tools in the build stage and copy only the finished application into the runtime stage.

## Common Mistakes

| Mistake | What to change |
| --- | --- |
| Copying the whole project when the image needs one file | **Lesson advice.** Copy that file by name. Use `.dockerignore` to exclude unrelated files from the build context. |
| Assuming a tag always retrieves the same image | Record a digest for the version you tested. Update it when you choose a new base. |
| Giving the app a root user to fix a directory error | **Lesson advice.** Check the directory ownership and permissions. Give the app's user access to the directory it needs. |

## Starting, observing, and replacing containers

The `docker` client sends requests to a Docker daemon. A Docker context tells the client which daemon to use. Check the endpoint before changing Docker state. The local port checks in this lesson assume the daemon belongs to your practice machine.

`docker run` creates and starts a container. You can also use `docker create` and `docker start` as separate commands. Creating first gives you the new container ID before it starts. **Lesson advice.** Keep that ID for inspection and cleanup. Use a named container to make it easier to recognize in a listing.

When the container starts, follow the request. With `-p 127.0.0.1:18082:8000`, the client on your machine contacts host port 18082. Docker forwards to port 8000 in the container. The app must listen on that container port.

**Pause and predict:** A teammate maps `-p 127.0.0.1:18090:8000`. The app still listens on 8000, and a request to host port 18082 fails. Which observation would you check before changing the app?

<details>
<summary>Compare your diagnosis</summary>

Use `docker port` to see which host port was published for 8000/tcp. In this case the host request belongs on port 18090. The app already listens on the mapped container port.

</details>

| Evidence | What to check |
| --- | --- |
| `docker ps -a` | Is the container running or exited? |
| `docker logs` | What did the process write to standard output or standard error? |
| `docker inspect` | What state and configuration does Docker report? |
| `docker top` | What processes are running inside the container? |
| `docker exec` | Can a command in the running container read the expected file? |
| `docker port` | Which host address and port did Docker publish? |

An exited container can still appear in `docker ps -a`. You can inspect it and read its logs, but `docker exec` needs a running container.

A file written to the container's writable layer disappears when you remove that container. A Docker volume has a separate lifecycle. Mount the same volume into a replacement container to read the files it holds. The mount path is where the volume appears inside the container. A bind mount instead connects a path from the Docker host.

## Choosing between Docker, Compose, and Kubernetes

With `docker inspect`, you can read one container's configuration and state. Compose declares the images, commands, and connections for cooperating services in a YAML file. In the default Compose network, one service can call another by service name. The host can reach a service through its published port.

| What you need to learn | Tool to use |
| --- | --- |
| What state or settings one container got at startup | Docker CLI. Inspect that container directly. |
| Whether a local client can reach another service by name | Compose. Run the services on the project network. |
| How to run replicas on a pool of machines and recover from a machine failure | Kubernetes. A Deployment declares the desired number of replicas. Kubernetes can replace lost Pods on available machines, and a Service gives clients a stable endpoint. |

| What the app needs | In the Compose exercise | In Kubernetes |
| --- | --- | --- |
| An image to start from | The web service's `image` field. | The container's `image` field in the Deployment's Pod template. |
| A greeting at startup | A value in the service's `environment` field. | A value in the container's `env` field. |
| A way for clients to reach port 8000 | The service name and port on the project network. Publish a host port for the host request. | Set the Service's `targetPort` to 8000 and send the request to the Service's `port`. |

## Quiz

<details>
<summary>1. Your Dockerfile copies a dependency file and installs from it before copying the app. A teammate updates the dependency file and leaves the app alone. Should Docker reuse the old installation step on the next build? Why?</summary>

The changed dependency file invalidates its copy step. Docker then runs the installation again, even though the app code is unchanged.

</details>

<details>
<summary>2. An app writes a report to its writable layer. What happens to the report if you stop and restart that container? What changes if you remove it?</summary>

The same container keeps its writable layer across stop and restart. Removing it removes that layer. Mount a volume at the report directory if a replacement needs the report.

</details>

<details>
<summary>3. The app container has exited. A teammate reaches for docker exec to check its settings. Which command would you use first, and why?</summary>

Use `docker logs` to see the last process messages. Use `docker inspect` if you need Docker's recorded state or configuration. `docker exec` needs a running container.

</details>

<details>
<summary>4. A process moves to a non-root user and can read its code, but fails when it saves a report. What would you check?</summary>

**Lesson advice.** Check whether the process user can write to the report directory. Adjust access to that directory so the app can keep running under the assigned user.

</details>

<details>
<summary>5. A teammate wants to switch the app to a smaller base image. What would you compare before changing the Dockerfile used for releases?</summary>

**Lesson advice.** Build both images with the same app and test its dependencies where the service will run. Compare the sizes of the finished images that pass. Keep the compatible base if the smaller candidate fails a required test.

</details>

<details>
<summary>6. The team has several machines and wants three copies of the app, with replacements when a machine goes offline. Clients should connect on port 80, and the app listens on 8000. Which tool fits? Where do the image setting and the two ports go?</summary>

Use Kubernetes to manage the workload across machines. In the Deployment, set the desired replica count to three and put the image in its Pod template. For clients in the cluster, set the Service's `port` to 80 and its `targetPort` to 8000. The Service routes connections to port 8000 on the selected Pods.

</details>

## Hands-On Exercise

A teammate built a greeting app. You need to ship a local demo with a configurable greeting, verify its request path, and keep a marker file after replacing a container. For each task, write down the evidence you expect before opening its worked answer.

### Prepare your terminal

Use one Bash session in the local practice environment. Run the commands in order and stop at the first unexpected result. Check that the selected Docker context points to your local practice engine. Stop if it points to another machine, you lack permission, or any setup command fails.

Keep the IDs and volume name you create in this session. As in the Module 1.1 lab, use those values for cleanup. The `${variable:?message}` form tells Bash to stop that command with the message if the variable is missing or empty.

```bash
unset dojo_dir
dojo_context=$(docker context show)
docker context inspect "$dojo_context"
docker --context "$dojo_context" version
docker --context "$dojo_context" buildx version
docker --context "$dojo_context" compose version
```

**Lesson advice.** In the context details, check `Endpoints.docker.Host` and confirm it belongs to your practice engine. Check the Server version against the setup table. If loopback port 18082 or the project name `dojo-cn12` is in use, ask the lab owner for a fresh environment. Use the example's throwaway greeting and keep credentials out of the exercise.

### Level 1. Build the image, start the app, and verify a request

Build the app image, start it with a greeting, and make one request from the host. Then inspect the process and port mapping.

<details>
<summary>Build and check the greeting app</summary>

Check that the name `dojo-cn12` is unused, pull the base, and enter a fresh directory. Continue when the last line starts with `Setup ready`. If it does not, use the table below the block.

```bash
unset dojo_dir
dojo_base=python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
dojo_image=dojo-cn12:lab
dojo_existing=$(
  docker --context "${dojo_context:?Run the terminal checks first}" image ls --quiet dojo-cn12 &&
    docker --context "$dojo_context" compose ls --all --quiet --filter name=dojo-cn12
) &&
if [ -n "$dojo_existing" ]; then
  echo 'Stopped: a dojo-cn12 image or Compose project already exists'
else
  docker --context "$dojo_context" pull "$dojo_base" &&
    dojo_new=$(mktemp -d) && cd "$dojo_new" && dojo_dir=$PWD &&
    echo "Setup ready: $dojo_dir"
fi
```

Each later block starts with the `${variable:?message}` form you met above. It returns to your exercise directory. If setup has not finished in this terminal, it prints a message and skips everything up to the closing `}`. Until cleanup, stay in this terminal and do not change your Docker context settings or `DOCKER_HOST`.

| If you see | What to do |
| --- | --- |
| `Run the terminal checks first` | This terminal has no chosen context. Run the checks in "Prepare your terminal", then setup. |
| `Run the setup block first` | Setup has not finished in this terminal, or you repeated the terminal checks after it. Run setup. |
| `Stopped: a dojo-cn12 image or Compose project already exists` | Start over with the steps below only if these are left from your own run: you saw `Setup ready` on this engine and did not finish the cleanup. Otherwise leave them alone and ask the lab owner for an unused environment. |
| An error from Docker or `mktemp` | Fix the cause it names, then run setup again. |

**Start over, for example in a new terminal.** Use these steps only to remove your own unfinished run.

1. Run the terminal checks again, then `docker compose -p dojo-cn12 down`.
2. List the containers made from the exercise image with `docker ps -a --filter ancestor=dojo-cn12:lab`. Check that each one is yours, then remove it with `docker rm -f` and its ID.
3. List your exercise tags with `docker image ls dojo-cn12`. Remove each one with `docker image rm` and its full name, such as `dojo-cn12:lab`.
4. If you created the exercise volume, remove it with `docker volume rm` and the name you kept. Then run setup.

The example reads `DOJO_GREETING` when it starts. A missing greeting makes the app exit with a message. The app imports a small greeting helper so you can change the app and see Docker reuse the step that copies the unchanged helper. In the Dockerfile, `COPY --chmod=0644` lets the non-root user read both files. The built-in Python server is for this local exercise.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
cat > greeting.py <<'PY'
def render(greeting):
    return f"{greeting}\n".encode()
PY

cat > app.py <<'PY'
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from greeting import render

greeting = os.environ.get("DOJO_GREETING")
if not greeting:
    raise SystemExit("Set DOJO_GREETING")


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(render(greeting))


HTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
PY

cat > Dockerfile <<'DOCKERFILE'
FROM python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
WORKDIR /app
COPY --chmod=0644 greeting.py .
COPY --chmod=0644 app.py .
USER 10001:10001
EXPOSE 8000
CMD ["python", "app.py"]
DOCKERFILE

cat > .dockerignore <<'IGNORE'
rebuild.log
IGNORE

docker --context "$dojo_context" build -t "$dojo_image" .
}
```

Before you run the next block, point to the `Dockerfile` line that sets the process user and predict which user ID the check will print.

**Lesson advice.** If `docker create` reports an error, ignore the rest of the block's output and leave the existing containers alone. After a successful create, keep the ID printed by `printf`, so that you can find this container again.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
dojo_web=$(docker --context "$dojo_context" create --name dojo-cn12-web \
  -p 127.0.0.1:18082:8000 -e DOJO_GREETING='Hello, Docker!' "$dojo_image")
printf '%s\n' "$dojo_web"
docker --context "$dojo_context" start "$dojo_web"
docker --context "$dojo_context" port "$dojo_web" 8000/tcp
curl --noproxy '*' -fsS --max-time 5 --retry 5 --retry-all-errors http://127.0.0.1:18082/
docker --context "$dojo_context" top "$dojo_web"
docker --context "$dojo_context" exec "$dojo_web" id -u
}
```

Check the mapping for `127.0.0.1:18082`, the response for `Hello, Docker!`, the process list for `python app.py`, and the user check for `10001`. Which port does the host request use, and which port did you configure the app to listen on? Stop and remove this container by its recorded ID.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
docker --context "$dojo_context" stop "${dojo_web:?Missing container ID}"
docker --context "$dojo_context" rm "${dojo_web:?Missing container ID}"
}
```

</details>

### Rebuild after a source edit

**Lesson advice.** Edit the app without changing its helper. Before opening the worked example, predict which copy Docker can reuse. Give the rebuild its own tag and keep the original tag for the remaining steps.

<details>
<summary>Walk through the rebuild</summary>

Change the greeting passed to the helper. Build with plain progress output, which puts the build steps in the log. If the build stops, open `rebuild.log` to read the error.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
dojo_edit=dojo-cn12:edit
sed 's/render(greeting)/render(greeting + " (edited)")/' app.py > edited.py
mv edited.py app.py
docker --context "$dojo_context" build --progress=plain -t "$dojo_edit" . > rebuild.log 2>&1
cat rebuild.log
docker --context "$dojo_context" run --rm "$dojo_edit" grep -F 'render(greeting + " (edited)")' /app/app.py
docker --context "$dojo_context" image rm "${dojo_edit:?Missing edited image tag}"
}
```

In the log, find the step number for `COPY --chmod=0644 greeting.py .` and check for a cache hit on that step. The helper is unchanged, so Docker can reuse its copy step. Check that the file in the rebuilt image contains the edited line. Which tag did you give that rebuild?

</details>

### Level 2. Diagnose a failed start and keep a file through replacement

Start the same image without a greeting. Use the exit state and logs to explain the failure. Run a replacement with your own greeting, then check its process, app file, and configuration. Next write a marker to a new volume and predict where a replacement will find it.

<details>
<summary>Hint 1. Pick where to look first</summary>

The greeting comes from the process environment. Check what the failed process wrote before trying to start a second command in the container.

</details>

<details>
<summary>Hint 2. Separate state from configuration</summary>

Use `docker logs` for the process message and `docker inspect` for Docker's record of the container. Keep the image and change the startup setting on the replacement.

</details>

<details>
<summary>Hint 3. Check one field</summary>

`docker inspect --format '{{.State.Status}}' CONTAINER` prints the state. Pass `DOJO_GREETING` with `-e` to the new container.

</details>

<details>
<summary>Diagnose the failure and check the replacement</summary>

```bash
cd "${dojo_dir:?Run the setup block first}" && {
dojo_failed=$(docker --context "$dojo_context" create "$dojo_image")
docker --context "$dojo_context" start "$dojo_failed"
docker --context "$dojo_context" wait "$dojo_failed"
docker --context "$dojo_context" inspect --format '{{.State.Status}}' "$dojo_failed"
docker --context "$dojo_context" logs "$dojo_failed"
}
```

Check the exit code for `1`, the state for `exited`, and the logs for `Set DOJO_GREETING`. Find the line in the app that accounts for the message. Keep the same image and change the replacement's environment.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
docker --context "$dojo_context" rm "${dojo_failed:?Missing container ID}"
dojo_fixed=$(docker --context "$dojo_context" create \
  -p 127.0.0.1:18082:8000 -e DOJO_GREETING='Hello again!' "$dojo_image")
docker --context "$dojo_context" start "$dojo_fixed"
curl --noproxy '*' -fsS --max-time 5 --retry 5 --retry-all-errors http://127.0.0.1:18082/
docker --context "$dojo_context" top "$dojo_fixed"
docker --context "$dojo_context" exec "$dojo_fixed" ls /app/app.py
docker --context "$dojo_context" inspect \
  --format '{{range .Config.Env}}{{println .}}{{end}}' "$dojo_fixed" |
  grep '^DOJO_GREETING='
}
```

Check the response for `Hello again!`, the process for `python app.py`, the file listing for `/app/app.py`, and the filtered environment for `DOJO_GREETING=Hello again!`. Why should you stop and remove the replacement before starting the Compose project on the same host port?

```bash
cd "${dojo_dir:?Run the setup block first}" && {
docker --context "$dojo_context" stop "${dojo_fixed:?Missing container ID}"
docker --context "$dojo_context" rm "${dojo_fixed:?Missing container ID}"
}
```

</details>

<details>
<summary>Write and read the volume marker</summary>

Let Docker generate a volume name. Record it and use that name in both mounts.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
dojo_volume=$(docker --context "$dojo_context" volume create)
printf '%s\n' "$dojo_volume"
docker --context "$dojo_context" run --rm \
  --mount "type=volume,source=${dojo_volume:?Missing volume name},target=/data" \
  "$dojo_base" sh -c 'printf "%s\n" retained > /data/marker'
docker --context "$dojo_context" run --rm \
  --mount "type=volume,source=${dojo_volume:?Missing volume name},target=/data,readonly" \
  "$dojo_base" cat /data/marker
}
```

Check the second container's output for `retained`. Docker's `--rm` removes the container when it exits. The named volume survives container removal. After reading the marker, remove the exercise volume using your recorded name.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
docker --context "$dojo_context" volume rm "${dojo_volume:?Missing volume name}"
}
```

</details>

### Level 3. Check a Compose service from a second container

The team wants a separate client to verify the greeting. Use the same image for the web service and the client. Before you open the answer, write down the address the host uses and the address the client needs inside the Compose project.

<details>
<summary>Declare the services and compare both requests</summary>

In the same exercise directory, create `compose.yaml`. The client service overrides the image's command to make one request and print the greeting.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
cat > compose.yaml <<'YAML'
services:
  web:
    image: dojo-cn12:lab
    pull_policy: never
    environment:
      DOJO_GREETING: Hello from Compose!
    ports:
      - "127.0.0.1:18082:8000"
  probe:
    image: dojo-cn12:lab
    pull_policy: never
    command:
      - python
      - -c
      - |
        from http.client import HTTPConnection
        connection = HTTPConnection("web", 8000, timeout=5)
        connection.request("GET", "/")
        response = connection.getresponse()
        if response.status != 200:
            raise SystemExit(f"Unexpected HTTP status {response.status}")
        greeting = response.read().decode().strip()
        print(f"Probe saw: {greeting}")
YAML

docker --context "$dojo_context" compose -f compose.yaml -p dojo-cn12 config --quiet
docker --context "$dojo_context" compose -f compose.yaml -p dojo-cn12 up -d web
dojo_host_greeting=$(curl --noproxy '*' -fsS --max-time 5 --retry 5 --retry-all-errors http://127.0.0.1:18082/)
printf 'Host saw: %s\n' "$dojo_host_greeting"
docker --context "$dojo_context" compose -f compose.yaml -p dojo-cn12 run --rm -T probe
}
```

Check the two results for `Host saw: Hello from Compose!` and `Probe saw: Hello from Compose!`. From the host, use `127.0.0.1:18082`. From the client container, use `web:8000` on the Compose network. For cleanup, run the commands below from the exercise directory with the same context and project name. Keep the directory if you want to inspect your files later.

```bash
cd "${dojo_dir:?Run the setup block first}" && {
docker --context "$dojo_context" compose -f compose.yaml -p dojo-cn12 down
docker --context "$dojo_context" image rm "${dojo_image:?Missing exercise image tag}"
}
```

</details>

**Optional extension.** A local batch job exits before it produces a report. Design a check a teammate could run to tell whether the job failed or wrote an output file to the wrong place. Which container evidence would you collect before changing its settings?

### Success criteria

- [ ] Explain the build context and the user check. Use the rebuild log to determine whether Docker reused the helper's copy step.
- [ ] Compare the greetings from the two containers that use the same image. Which startup setting changed?
- [ ] Explain the failed start using the exit code and logs, then inspect the running replacement.
- [ ] Read the volume marker from the second container after Docker removes the first one.
- [ ] Compare the two Compose responses and explain why the host and client container use different addresses.
- [ ] Confirm removal of the containers, exercise volume, Compose project, and image tags you created.

## Sources

- [Running containers](https://docs.docker.com/engine/containers/run/)
- [Dockerfile instructions](https://docs.docker.com/reference/dockerfile/)
- [Build cache and instruction order](https://docs.docker.com/build/cache/optimize/)
- [Port publishing and mapping](https://docs.docker.com/engine/network/port-publishing/)
- [Docker volumes](https://docs.docker.com/engine/storage/volumes/)
- [Networking in Compose](https://docs.docker.com/compose/how-tos/networking/)
- [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [Services](https://kubernetes.io/docs/concepts/services-networking/service/)

## Next Module

[Module 1.3: What Is Kubernetes?](../module-1.3-what-is-kubernetes/)
