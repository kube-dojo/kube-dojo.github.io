---
revision_pending: false
title: "Module 4.1: ConfigMaps"
slug: k8s/ckad/part4-environment/module-4.1-configmaps
sidebar:
  order: 1
lab:
  id: ckad-4.1-configmaps
  url: https://killercoda.com/kubedojo/scenario/ckad-4.1-configmaps
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: Allow about 35–45 minutes for reading and practice. Cluster setup time varies.
>
> **Prerequisites**: You can read a Pod manifest, use a Bash shell and follow a [Deployment rollout](../../part2-deployment/module-2.1-deployments/).

## Which closing time would you trust?

A parcel desk changes its closing time from **17:00** to **18:00**. In this exercise you make one change in Kubernetes. A few minutes later the web page says 18:00. An environment variable in the very container serving that page still says 17:00.

Before you restart anything, how would you find out where each time came from?

You will build that example, get the two readings to agree, then fix a second application that cannot start. By the end you should be able to take a file or a few settings, put them in a ConfigMap and choose how an application should receive the next change.

## One setting, three places to look

An image can carry the program for every parcel desk. Each desk can supply its own hours when the program runs. A **ConfigMap** is a named Kubernetes object that holds those settings as key and value pairs. You can change the hours independently of the image.

There are three different questions here.

1. **What value did I save?** Look at the ConfigMap in the Kubernetes API.
2. **What reached the container?** Read the environment variable or open the mounted file inside it.
3. **What is the application using?** Ask it. In this lab you will make an HTTP request.

Suppose the first two answers are 18:00 but the web page still says 17:00. The program might have read its file once at startup and kept the value in memory. Editing the ConfigMap again is unlikely to help. Find out when the program reads its settings.

### Follow one key

Our ConfigMap is called `hours`. One entry in its `data` field is `CLOSE: "17:00"`. Here are two ways to get that string to a program.

| How the program reads it | What the Pod asks for | What happens when you change `CLOSE` |
| --- | --- | --- |
| An environment variable named `CLOSING_TIME` | Select the key with `env` and `configMapKeyRef`. | The running process keeps the value it received at startup. |
| A file named `/www/close.txt` | Mount a ConfigMap volume at `/www` and map the key to `close.txt`. | The kubelet, the agent on the node, eventually refreshes the file. The program needs to open it again to see the new value. |

The file can lag behind the API. The kubelet checks volumes periodically and may be using a cached copy. The delay depends on its settings. A successful edit tells you the API accepted the new value. It says nothing about whether an application has read it yet.

A third option matters when the image already contains files in `/www`. Mounting a volume there hides those files for as long as it is mounted. You could mount just `close.txt` at a single path with **`subPath`**. That leaves its neighbours visible, but the file at that mount will **keep the old value** through ConfigMap updates. You will put the second copy beside a file already in `/etc` and check both paths.

### What belongs in the object?

Use a ConfigMap for non-confidential settings. Put passwords and private keys in an appropriately protected [Secret](../module-4.2-secrets/) or a secret manager. Anyone who can read the ConfigMap can read its values.

The [ConfigMap API](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-object) has a 1 MiB data limit. Use `data` for UTF-8 strings, including complete text files. Quote values such as `"true"` and `"3"` in YAML to keep them strings. Use `binaryData` for binary content, represented in base64 in the manifest. The same key cannot appear in both. Typical keys are `CLOSE`, `desk-name` and `app.conf`.

A [key](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go#L405-L421) can contain 1 to 253 ASCII letters, digits, hyphens, underscores or dots. A single dot and names beginning with two dots are reserved.

The references you put in a Pod look in **the Pod's namespace**. A ConfigMap called `hours` in another namespace cannot satisfy them. The lab uses the default namespace of a new cluster throughout.

## Hands-On Exercise

Use a fresh Bash terminal on a disposable machine dedicated to this exercise. You need local Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), kubectl matching [the CKAD Kubernetes version](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) ({{exam-version ckad}}) and access to Docker Hub. The separate hosted lab has its own instructions.

Run the blocks in order in this terminal. Where you see a task, try it before opening the solution. If you already did it, go straight to the check. Stop on an unexpected error.

### Set up a private cluster

Keep this terminal open and use the same local Docker connection throughout. If creation fails or you lose the terminal, discard the practice machine and start fresh. A new shell may point at a different cluster.

<details>
<summary>Open setup and run both blocks before continuing</summary>

The first block gives this run a private directory and kubeconfig. It records which Docker engine you are using so cleanup can check it later.

```bash
export KIND_EXPERIMENTAL_PROVIDER=docker
daemon=$(docker info --format '{{.ID}}')
lab=$(mktemp -d)
export KUBECONFIG="${lab:?}/config"
cluster="ckad-hours-$$"
echo "$cluster" "$lab"
kind get clusters
```

If your printed name is already in the list, stop and leave that cluster alone. Otherwise, create the cluster. Note the name and directory for the final check.

```bash
kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 3m
kubectl config current-context
kubectl get nodes
node=$(docker inspect --format '{{.Id}}' "$cluster-control-plane")
readonly lab cluster node daemon KUBECONFIG
```

Continue only after creation succeeds, the context is `kind-` followed by your printed cluster name and the node is `Ready`.

</details>

### Turn two lines into settings

Start with a small file on your machine. Run this block once. The parentheses keep the shell's protection against overwriting an existing file local to this step.

```bash
(set -C && printf 'DESK=west\nCLOSE=17:00\n' > "${lab:?}/hours.env")
kubectl create configmap hours --from-file="$lab/hours.env" --dry-run=client -o yaml
```

Look under `data`. How many keys are there? The preview has **one**, `hours.env`. Its value contains both lines. That works if your program reads a whole file. Our web page needs the closing time by itself.

Predict the keys in the next preview. Neither preview saves anything to the cluster.

```bash
kubectl create configmap hours --from-env-file="$lab/hours.env" --dry-run=client -o yaml
```

Now `DESK` and `CLOSE` are separate keys. An env file is a list of assignments. Leave off shell quotes unless you want them in the value. Always supply the `=` and the value here. With a name alone, kubectl can copy a value from your own environment.

**Your turn.** Create `hours` with the two separate keys. Inspect the saved object and decide whether the application can ask for `CLOSE` by name.

<details>
<summary>Hint</summary>

Choose the preview with the right shape. Which option prevented kubectl from saving it?

</details>

<details>
<summary>One solution</summary>

```bash
kubectl create configmap hours --from-env-file="$lab/hours.env"
```

</details>

```bash
kubectl get configmap hours -o yaml
```

Check for `CLOSE: "17:00"` and `DESK: west` under `data`. Quoting in the output may vary. If you see only `hours.env`, you saved a single file. Replace that entry under `data` with the two keys from the second preview before continuing.

For a short setting you can also supply `--from-literal=DESK=west`. Repeat the flag for more entries. For a directory of configuration files, `--from-file` with the directory path uses regular files directly inside it, with their filenames as keys. Use a directory that contains only the intended files. For a single file you can choose the key with `--from-file=desk.conf=path/to/file`. Use `--from-env-file` separately from literal and file inputs.

### Connect the desk to the ConfigMap

Read this manifest from the bottom up. First find `hours`. Then follow `CLOSE` to `close.txt`. The two mounts use the same volume name, `board`. One exposes the whole directory and the other pins a single file at `/etc/snapshot.txt`. The `items` list deliberately leaves `DESK` out of the web directory. Notice that `subPath` names the path **after** mapping (`close.txt`), even though the key is `CLOSE`. Kubernetes mounts ConfigMap volumes read-only. The manifest makes that explicit.

Now find `CLOSE` again, under `env`. This time it supplies a variable with a different name. The small BusyBox web server serves files from `/www` on port 8080.

```bash
kubectl apply -f - <<'YAML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: desk
spec:
  replicas: 1
  selector:
    matchLabels: {app: desk}
  template:
    metadata:
      labels: {app: desk}
    spec:
      containers:
      - name: board
        image: busybox:1.37.0@sha256:5b0da975d434fb4475a57a353c505122dffbe8b066b7414a3a4391e20bc41028
        command: ["httpd", "-f", "-p", "8080", "-h", "/www"]
        env:
        - name: CLOSING_TIME
          valueFrom:
            configMapKeyRef:
              name: hours
              key: CLOSE
        volumeMounts:
        - name: board
          mountPath: /www
          readOnly: true
        - name: board
          mountPath: /etc/snapshot.txt
          subPath: close.txt
          readOnly: true
      volumes:
      - name: board
        configMap:
          name: hours
          items:
          - key: CLOSE
            path: close.txt
YAML
kubectl rollout status deployment/desk --timeout=2m
```

Check the environment, the two files and a real request from inside the container. Each file holds the five characters of the time without a line break. The extra `echo` puts the next answer on a new line.

```bash
kubectl get pods -l app=desk
kubectl exec deploy/desk -- ls /etc/passwd /etc/snapshot.txt
kubectl exec deploy/desk -- printenv CLOSING_TIME
kubectl exec deploy/desk -- cat /etc/snapshot.txt
echo
kubectl exec deploy/desk -- cat /www/close.txt
echo
kubectl exec deploy/desk -- wget -qO- http://127.0.0.1:8080/close.txt
echo
```

Write down the Pod name and restart count. Look for both the image's `passwd` file and your `snapshot.txt`. Mounting the whole volume over `/etc` would hide the original files. All four time readings should be **17:00**. An HTTP connection error means you have not yet seen what the server returns. Check that the Pod is running and retry the request before changing any settings.

### Change the hours without touching the Deployment

Make a prediction first. Which readings will change if the same container keeps running? Which can disagree for a while even when everything works?

```bash
kubectl patch configmap hours --type=merge -p '{"data":{"CLOSE":"18:00"}}'
kubectl get configmap hours -o yaml
```

Check that the API has `18:00` and still has `DESK: west`. The patch changed one key. You did not edit the Deployment's Pod template, so this edit alone does not start a rollout.

Read the **directory file** first. If it still says 17:00, repeat the block periodically with the Pod running. After a few minutes, use the checks below to investigate a stale file.

```bash
kubectl exec deploy/desk -- cat /www/close.txt
echo
kubectl exec deploy/desk -- wget -qO- http://127.0.0.1:8080/close.txt
echo
kubectl exec deploy/desk -- printenv CLOSING_TIME
kubectl exec deploy/desk -- cat /etc/snapshot.txt
echo
kubectl get pods -l app=desk
```

<details>
<summary>Explain the four readings before you open this</summary>

Once the volume has refreshed, expect **18:00, 18:00, 17:00, 17:00**, in that order. The server opens the file for the new request. The container environment and the single-file mount still have their startup values. Check that the Pod name and restart count are unchanged. A replacement or a container restart could give you a different experiment.

If the directory file stays at 17:00, compare the live ConfigMap name, the mapped key and the mount path against the manifest. Check the node and the Pod's events if the mapping is right. If the file changed but a different application still shows old hours, investigate its reload behaviour.

</details>

**Your turn.** Bring all four readings to 18:00. Keep the image and the ConfigMap you already have. Which object needs to replace its Pods?

<details>
<summary>Hint</summary>

Think back to rolling restarts. A new container gets a fresh environment and a fresh mount.

</details>

<details>
<summary>One solution</summary>

```bash
kubectl rollout restart deployment/desk
kubectl rollout status deployment/desk --timeout=2m
```

</details>

```bash
kubectl get pods -l app=desk
kubectl exec deploy/desk -- printenv CLOSING_TIME
kubectl exec deploy/desk -- cat /etc/snapshot.txt
echo
kubectl exec deploy/desk -- cat /www/close.txt
echo
kubectl exec deploy/desk -- wget -qO- http://127.0.0.1:8080/close.txt
echo
```

Look for a new running Pod with a different name and four readings of **18:00**. The rollout replaced the Pod from its template. The next container picked up the current values when it started.

### Diagnose a label printer that will not start

A second application prints labels at the desk. It needs all the text settings from `hours` with a `SITE_` prefix. It also needs a separate `PRINTER` variable. The manifest below is a **broken exercise**. Apply it as written. Your job is to work out why it fails and make it print `west 18:00 blue` without changing the Pod.

`envFrom` imports the ConfigMap's text entries in one step. With this prefix, `CLOSE` becomes `SITE_CLOSE`. An explicit `env` entry wins if it defines the same variable name. Use explicit entries when a program needs only a few keys or expects different names.

Both methods read `data` only. Put `binaryData` in a volume. In Kubernetes {{exam-version ckad}}, `envFrom` preserves even a key like `app.conf` before adding any prefix. A shell would read `$app.conf` as `$app` followed by `.conf`. For a shell script, map that key to `APP_CONF` with `env`. The [kubectl set env command](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_env.go#L206-L213) makes that name change automatically when importing `app.conf` from a ConfigMap.

```bash
kubectl apply -f - <<'YAML'
apiVersion: v1
kind: Pod
metadata:
  name: printer
spec:
  restartPolicy: Never
  containers:
  - name: printer
    image: busybox:1.37.0@sha256:5b0da975d434fb4475a57a353c505122dffbe8b066b7414a3a4391e20bc41028
    command: ["sh", "-c", 'echo "$SITE_DESK $SITE_CLOSE $PRINTER"']
    envFrom:
    - prefix: SITE_
      configMapRef:
        name: hours
    env:
    - name: PRINTER
      valueFrom:
        configMapKeyRef:
          name: hours
          key: LABEL_COLOUR
YAML
```

The API accepted the Pod. Did the program start? Find the missing input in the cluster before making a change.

<details>
<summary>Hint</summary>

If the program never started, there may be no application log. Compare what the node is trying to supply with the keys that actually exist.

</details>

<details>
<summary>Inspect the failure</summary>

```bash
kubectl get pod printer
kubectl describe pod printer
kubectl describe configmap hours
```

If the image is still downloading, repeat the Pod checks after the pull. Look for a waiting container with reason `CreateContainerConfigError` and a message naming `LABEL_COLOUR` in `default/hours`. The ConfigMap exists, but that required key is absent. If the warning names an image pull failure, fix access to the image first.

</details>

<details>
<summary>Repair the input</summary>

```bash
kubectl patch configmap hours --type=merge -p '{"data":{"LABEL_COLOUR":"blue"}}'
```

The kubelet retries container setup. This container never got as far as starting with the wrong value, so there is no running process to replace.

</details>

```bash
kubectl wait pod/printer --for=jsonpath='{.status.phase}'=Succeeded --timeout=2m
kubectl logs printer
```

Check for **`west 18:00 blue`**. This program prints one line and exits successfully. A wait for a long-lived Ready Pod would be the wrong test. If the wait times out, inspect the Pod again and compare the exact key spelling and namespace.

Would adding `optional: true` beside `key: LABEL_COLOUR` under `configMapKeyRef` have fixed the printer? It could have let the program start without the variable. In this example it would have printed an incomplete label. Make an input optional only when the program has a useful default.

A missing required file is a different clue. If `items` lists a key that is absent, the kubelet cannot prepare that volume. Look for a `FailedMount` warning in the Pod events. Check the ConfigMap name, the namespace and each requested key before investigating application code.

### Make a release you can roll back

Imagine that the desk must reopen with yesterday's exact hours if a release fails. You edited `hours` in place. Would undoing the Deployment rollout restore 17:00?

<details>
<summary>Check your reasoning</summary>

The old and new Pod templates both refer to the name `hours`. Rolling back the template does not roll back a separate object's contents. A replacement Pod would still find 18:00 there.

</details>

Give each release its own ConfigMap name. Create the first one with the original hours, then protect its contents from accidental changes.

```bash
kubectl create configmap hours-v1 --from-literal=DESK=west --from-literal=CLOSE=17:00
kubectl patch configmap hours-v1 --type=merge -p '{"immutable":true}'
kubectl get configmap hours-v1 -o yaml
```

Check for `immutable: true` and `CLOSE` set to 17:00. Once locked, you cannot edit the data or turn immutability off on this object. You can still change labels or delete the object. For clusters with many mounts, the kubelet can stop watching immutable ConfigMaps, which reduces work for the API server.

Try to change the locked value. **This patch should fail.**

```bash
kubectl patch configmap hours-v1 --type=merge -p '{"data":{"CLOSE":"19:00"}}'
```

Look for `data: Forbidden: field is immutable` in the API response. A permissions error alone would tell you nothing about the lock. You can check the original time again alongside the next release.

**Your turn.** The next release needs 19:00. Create a second immutable ConfigMap called `hours-v2` and keep `hours-v1` intact. Then identify **both** references you would change in the desk Deployment. Leave the live desk alone.

<details>
<summary>Hint</summary>

Start with a new object. In the Deployment, trace one route to the environment and one to the volume.

</details>

<details>
<summary>One solution and the release decision</summary>

```bash
kubectl apply -f - <<'YAML'
apiVersion: v1
kind: ConfigMap
metadata:
  name: hours-v2
immutable: true
data:
  DESK: west
  CLOSE: "19:00"
YAML
```

Change `env[].valueFrom.configMapKeyRef.name` and `volumes[].configMap.name` in the same Pod template edit. Both mounts use that one volume. Changing the template starts a rollout on an unpaused Deployment. To go back from v2 to v1, the earlier template must already name v1 and the v1 object must still exist. Our practice Deployment still names `hours`.

</details>

```bash
kubectl get configmap hours-v1 hours-v2 -o 'custom-columns=NAME:.metadata.name,CLOSE:.data.CLOSE,LOCKED:.immutable'
```

Expect 17:00 and 19:00, both locked. If both rows show the same time, inspect which settings you used to create each object. An immutable mistake needs a new object.

### Clean up

Use the same terminal. If you lost it, discard the dedicated practice machine instead. Never delete a cluster on the strength of its name alone.

<details>
<summary>Check the target and remove the practice cluster</summary>

Compare the printed values with the name and directory from setup.

```bash
echo "${cluster:?}" "${lab:?}" "${KUBECONFIG:?}"
kubectl config current-context
kind get clusters
```

Delete only the cluster you created. The context must be `kind-` followed by your cluster name, and the kubeconfig must be the `config` file in your run directory. The check below refuses deletion if Docker now points to a different engine or the original node has been replaced.

```bash
if [[ $(docker info --format '{{.ID}}') != "${daemon}" || -z ${daemon:-} ||
      -z ${node:-} || -z ${cluster:-} || -z ${lab:-} || ${KUBECONFIG:-} != "$lab/config" ||
      $(docker inspect --format '{{.Id}}' "$cluster-control-plane") != "$node" ]]; then
  echo "Stop. Check the original Docker connection and node."
else
  kind delete cluster --name "${cluster:?}" --kubeconfig "${KUBECONFIG:?}"
  kind get clusters
fi
```

If this prints `Stop` or the cluster still appears, leave the files alone and discard the practice machine. Otherwise remove the run files. This keeps a changed `hours.env` and leaves any nonempty directory in place. Close the practice terminal afterwards.

```bash
rm -- "${lab:?}/config"
printf 'DESK=west\nCLOSE=17:00\n' | cmp -s - "${lab:?}/hours.env" && rm -- "$lab/hours.env"
rmdir -- "${lab:?}"
```

</details>

## Choose how the next change should arrive

| Application requirement | A reasonable choice | What to check |
| --- | --- | --- |
| The program reads a few settings once at startup. | Select keys with `env` and replace the Pods when the values change. | Check the variables inside a **new** container. |
| A process reopens its configuration on each request. | Mount a directory. Use `items` to select the files. | Check both the file and what the next request returns. |
| Several ConfigMaps must appear under one directory. | Use a [projected volume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) with one entry per ConfigMap in `projected.sources`. | Give each file a distinct path. On Linux the default file mode is `0644`. For owner and group read access only, set `defaultMode: 0440` under `projected` in YAML and check the process can read it. |
| One file must sit beside files supplied by the image. | Use `subPath` if you can replace Pods on changes. | Check that the neighbouring files are visible and the replacement has the new value. |
| Settings must travel with a release. | Give each version an immutable name and update the Pod template. | Keep every version you may need for rollback. |

## Try these without a cluster

<details>
<summary>A colleague saves a file containing DESK, CLOSE and LABEL_COLOUR with --from-file. Why does the printer fail?</summary>

The object has one key named after the file. The three lines are its value. The printer needs `LABEL_COLOUR` as a key in its own right. Use `--from-env-file` to get all three keys.

</details>

<details>
<summary>A Pod stays in ContainerCreating. What evidence would point to a missing ConfigMap key?</summary>

Look for a `FailedMount` event naming the missing key and compare it with the volume's `items`. Waiting alone tells you little. For a required environment key you would instead look for `CreateContainerConfigError` and the message naming the key.

</details>

<details>
<summary>Both references point to hours-v1. You switch only the environment to hours-v2. What time will a new Pod show?</summary>

The environment will say 19:00. The web page will still serve 17:00 from `hours-v1`. Change both references together. Keep the previous ConfigMap for as long as you may need the earlier template.

</details>

<details>
<summary>A service reads a directory only at startup. The file has changed but the service still shows the old time. Can switching to subPath avoid a restart?</summary>

No. You already proved that the new file reached the container. The next step is to make the application read it. Use a supported reload mechanism if it has one, or replace the Pods. Switching to `subPath` would also lose future file refreshes at that mount.

</details>

## Sources

- [Kubernetes ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) covers data, update timing and immutability.
- [Configure a Pod to use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) shows input formats, key selection and optional references. For refresh timing use the ConfigMaps concept guide. The task page's warning about skipping invalid environment names describes older behaviour. For this exam version see the kubelet code below.
- [kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) and the [env file reader](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go#L33-L80) explain how input becomes keys and values.
- [Kubelet environment assembly](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L795-L919) and the [ConfigMap volume plugin](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go#L262-L305) show what happens when inputs are missing. See also the [read-only mount](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go#L160-L166) and [projected file modes](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L2219-L2237).
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [updating configuration through a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/) explain the effect of replacing Pods.

## Next Module

[Secrets](../module-4.2-secrets/) covers credentials and the controls needed to protect them.
