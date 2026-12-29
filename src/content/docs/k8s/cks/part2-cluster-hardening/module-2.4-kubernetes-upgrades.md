---
revision_pending: false
title: "Module 2.4: Kubernetes Security Upgrades"
slug: k8s/cks/part2-cluster-hardening/module-2.4-kubernetes-upgrades
sidebar:
  order: 4
lab:
  id: cks-2.4-kubernetes-upgrades
  url: https://killercoda.com/kubedojo/scenario/cks-2.4-kubernetes-upgrades
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->
> The CKS exam environment runs Kubernetes {{exam-version cks}}.

> **Complexity**: `[MEDIUM]` - CKA refresher with security focus
>
> **Time to Complete**: 35-40 minutes
>
> **Prerequisites**: CKA upgrade knowledge, kubeadm experience

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Evaluate** Kubernetes CVE advisories and release support windows to choose a secure upgrade target.
2. **Audit** cluster, node, control-plane, and workload evidence before approving a Kubernetes upgrade.
3. **Implement** a kubeadm upgrade workflow that preserves backups, version skew, and security controls.
4. **Diagnose** post-upgrade RBAC, admission, policy, and benchmark failures before returning traffic to normal.
5. **Design** managed and self-managed upgrade strategies that minimize security exposure windows.

---

## Why This Module Matters

Hypothetical scenario: a vulnerability advisory lands on a Monday morning, and it says the fix is available only in newer Kubernetes patch releases than the one your production cluster is running. The cluster still schedules pods, the dashboards are green, and the business would prefer to wait for the next monthly maintenance window. From a security perspective, that calm surface is misleading, because the advisory has converted an unknown weakness into a documented upgrade requirement that attackers, auditors, and defenders can all read.

The CKS curriculum lists "Upgrade Kubernetes to avoid vulnerabilities" under Cluster Hardening, so it treats upgrades as security work rather than housekeeping. The published objective does not say which upgrade tasks appear in the exam. This module therefore practices the relationships that objective depends on: supported releases, CVE fixes, component versions, version skew, backups, admission behavior, and post-upgrade validation. The mechanical kubeadm commands matter, but they are only one part of the decision: a secure upgrade also proves that the chosen version contains the fix, that every component can legally run with its peers, and that workloads still face the same or stronger security controls after the change.

This module rewrites the CKA upgrade reflex into a CKS upgrade discipline. You will start by evaluating whether a version is still inside the supported patch window, then gather version and configuration evidence, then apply a kubeadm-driven upgrade plan with security checks on both sides of the maintenance. By the end, you should be able to explain not only which command to run, but also why that command belongs at that moment in the security response.

## Security Implications of Versions

Kubernetes security upgrades begin with the release support model because the support model tells you whether a patch can exist for your current minor version. The upstream project maintains release branches for the most recent three minor releases, and applicable fixes, including security fixes, may be backported to those three branches depending on severity and feasibility. Each minor from 1.19 onward receives approximately one year of patch support; after its end-of-life date it receives no new patch releases at all. The three-minor rule is the durable part. Which three minors are inside the window changes every few months, so the dated snapshot below is the part you re-check. <!-- exam-version-literal: historical 1.19 -->

```text
+-------------------------------------------------------------+
|              VERSION SECURITY LIFECYCLE                     |
+-------------------------------------------------------------+
|                                                             |
|  Kubernetes Support Model:                                  |
|  ---------------------------------------------------------  |
|  - Release branches kept for the newest 3 minor versions    |
|  - Fixes, including security fixes, may be backported to    |
|    those branches, depending on severity and feasibility    |
|  - End-of-life minors receive no new patches                |
|                                                             |
|  Window in the release snapshot below:                      |
|  +-- 1.37 Supported, receives patch releases                |
|  +-- 1.36 Supported, receives patch releases                |
|  +-- 1.35 Supported, receives patch releases                |
|  +-- 1.34 End of life, no new patches                       |
|  +-- 1.33 and older: unsupported, known issues remain       |
|                                                             |
|  Risk of running unsupported versions:                      |
|  - Known CVEs remain unpatched                              |
|  - Security advisories may not provide a fixed build        |
|  - Compliance evidence becomes difficult to defend          |
|                                                             |
+-------------------------------------------------------------+
```

> **Release snapshot, as of 2026-11-28, read from [kubernetes.io/releases](https://kubernetes.io/releases/). This changes every month; verify before relying on specifics.**
>
> | Minor | Status | End of life |
> |---|---|---|
> | 1.37 <!-- exam-version-literal: historical 1.37 --> | Supported | 2027-10-28 |
> | 1.36 <!-- exam-version-literal: historical 1.36 --> | Supported | 2027-06-28 |
> | 1.35 <!-- exam-version-literal: historical 1.35 --> | Supported | 2027-02-28 |
> | 1.34 <!-- exam-version-literal: historical 1.34 --> | End of life (final patch 1.34.13) <!-- exam-version-literal: historical 1.34 --> | 2026-10-27 |
>
> Take the newest patch of your target minor from the package repository (`apt-cache madison kubeadm`) or the [patch releases page](https://kubernetes.io/releases/patch-releases/), not from this table.

The important detail is that "working" and "supported" are different states. A 1.34 cluster can continue accepting API requests after 1.34 reached end of life and the project stopped shipping patched 1.34 binaries, just as an expired passport can still look like a passport in your drawer. The operational risk is not that the cluster stops immediately; the risk is that a disclosed vulnerability can remain permanently present unless you cross a minor-version boundary. <!-- exam-version-literal: example 1.34 -->

Pause and predict: your cluster is running Kubernetes 1.34, and the supported window is 1.35, 1.36, and 1.37. A critical CVE is announced, and its fixed versions are new patch releases of 1.35, 1.36, and 1.37 only. What options remain available, and which one reduces the exposure window fastest without pretending an unsupported patch will arrive? Remember that kubeadm upgrades move one minor at a time. <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 -->

Version auditing should collect more than the single server version shown by a default `kubectl version` call. The API server, controller-manager, scheduler, kubelets, static pod images, etcd image, and client tooling can move at different times during an upgrade. When you investigate a security advisory, you need enough evidence to prove which component is affected and whether any node or control-plane pod was missed during the last maintenance.

The inventory should also include how the cluster is built, because the same Kubernetes version number can hide very different operational responsibilities. A kubeadm cluster puts etcd, static pod manifests, host packages, kubelet configuration, and node operating-system updates under your direct control. A managed cluster moves the hosted API server into the provider's hands, but node images, add-ons, admission webhooks, workload manifests, and namespace policies can still remain your responsibility.

For security planning, treat version data as scoped evidence rather than a single pass or fail. If the API server is fixed but a worker node still runs an affected kubelet, workloads scheduled there may remain exposed to the node-side issue. If every kubelet is patched but the CNI or admission webhook is incompatible with the new API behavior, the cluster can become less reliable exactly when you need a clean response. Good upgrade work keeps those scopes visible.

```bash
# Client version, and the version of the one API server instance that answered
kubectl version

# Node view: kubelet version, OS image, kernel and container runtime per node
kubectl get nodes -o wide

# Control plane component images. In HA this lists every instance, which is how
# you see a mixed 1.36/1.37 API server fleet that kubectl version cannot show
kubectl get pods -n kube-system -o jsonpath='{range .items[*]}{.metadata.name}: {.spec.containers[0].image}{"\n"}{end}' | grep -E "kube-apiserver|kube-controller|kube-scheduler|etcd"

# Check kubelet versions on nodes
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}: {.status.nodeInfo.kubeletVersion}{"\n"}{end}'
```

A mature audit also distinguishes cluster facts from package-manager facts. `kubectl get nodes` tells you which kubelet version each node reports to the API server. It does not tell you which version the API server runs, and it does not prove that the host package repository has no newer security patch waiting. Static pod images reveal what the control plane is actually running, but they do not replace release notes, package changelogs, or provider advisories. Treat the cluster as a crime scene: collect evidence from the API, the node, and the vendor source before you decide the response.

## CVE Triage and Upgrade Target Selection

A Kubernetes CVE advisory normally gives you three pieces of information that matter for action: affected versions, fixed versions, and conditions required for exploitation. Severity tells you how worried to be, but the fixed-version line tells you what to do. If the advisory says that 1.36.4 and 1.37.0 contain the fix, then "upgrade to a newer Kubernetes" is too vague; the plan must name a patch release that is both fixed and reachable from your current cluster. <!-- exam-version-literal: example 1.36 1.37 -->

```text
+-------------------------------------------------------------+
|           KUBERNETES CVE EXAMPLE (HYPOTHETICAL)             |
+-------------------------------------------------------------+
|                                                             |
|  CVE-YYYY-NNNN: Container Escape via Symlink Attack         |
|                                                             |
|  Severity: HIGH (CVSS 8.8)                                  |
|  Affected: v1.35.0 - v1.35.8, v1.36.0 - v1.36.3             |
|  Fixed: v1.35.9, v1.36.4, v1.37.0                           |
|                                                             |
|  Impact:                                                    |
|  A malicious container can write to the host filesystem     |
|  using a specially crafted symlink                          |
|                                                             |
|  Action:                                                    |
|  Upgrade to a fixed version immediately                     |
|                                                             |
|  Where to find Kubernetes CVEs:                             |
|  - Official CVE feed on kubernetes.io (JSON and RSS)        |
|  - github.com/kubernetes/kubernetes/security/advisories     |
|  - kubernetes-security-announce mailing group               |
|                                                             |
+-------------------------------------------------------------+
```

The safest target is usually the smallest fixed version that fits your support and version-skew constraints. If production is already on 1.36.1 and the advisory is fixed in 1.36.4, a patch upgrade to 1.36.4 is often less disruptive than a minor upgrade to 1.37.0. If the current minor is unsupported, however, you cannot wait for a patch that will never be built, so the response becomes a minor-version upgrade path with careful staging. <!-- exam-version-literal: example 1.36 1.37 -->

You should also read the exploit conditions before you decide whether mitigations can buy time. A CVE that requires privileged pods, hostPath volumes, or a disabled admission policy may be mitigated temporarily by tightening Pod Security Admission, seccomp, AppArmor, RBAC, or runtime policy. Those mitigations do not erase the need to upgrade, but they can reduce reachable attack paths while change approvals, node drains, and workload owners are coordinated.

Exercise scenario: an advisory says that a kube-apiserver authorization bypass affects 1.35.0 through 1.35.8 and 1.36.0 through 1.36.3, with fixes in 1.35.9, 1.36.4, and 1.37.0. Your staging cluster is 1.36.1, production is 1.36.2, and development is 1.35.7. The first decision is not whether to upgrade everything to the newest visible release; the first decision is which fixed target matches each current minor while preserving a safe order. <!-- exam-version-literal: example 1.35 1.36 1.37 -->

For staging and production in that scenario, a move to 1.36.4 is the narrowest secure change because both clusters are already on 1.36 and the fixed patch exists in that minor. Development can move to 1.35.9 if 1.35 is still supported in the working window, or it can be promoted to 1.36.4 if the organization wants to rehearse the same target before production. If 1.35 has already left support, development should not be patched inside that minor because no supported fixed patch is available. <!-- exam-version-literal: example 1.35 1.36 -->

The second decision is whether exploitability requires interim controls. If the bypass is reachable by authenticated users with broad namespace access, tighten RBAC and admission policy while the maintenance is scheduled. If the bypass requires a disabled feature or a configuration you do not use, document that fact, but do not use it as an excuse to leave the version unpatched indefinitely. A good triage note separates "not currently reachable" from "not affected," because those are different claims.

The third decision is sequencing. Development should run the commands first if it is connected enough to reveal real compatibility issues but isolated enough that failure has low business impact. Staging should then prove workload behavior, admission, and observability with production-like objects. Production should receive the smallest fixed target only after the rehearsal has produced exact commands, validation output, and rollback triggers. That sequence is a security acceleration, not a delay, because it reduces unknowns before the most sensitive change.

Before running this, what output do you expect from a healthy pre-upgrade assessment? You should expect version data that is consistent, a target release that appears in the release notes, no surprise deprecated API use for critical workloads, no hits from the removal scan, every static Pod manifest reviewed by hand, and a readable backup artifact that exists before any control-plane component changes.

The checklist runs in three places, so it comes as three blocks. Paste each one on the host it names.

```bash
# On the admin host (kubectl with cluster-admin credentials)
# 1. Check current version vulnerabilities. kubectl version shows the one API
#    server that answered; in HA, also list every kube-apiserver Pod image
kubectl version
kubectl get pods -n kube-system -l component=kube-apiserver -o jsonpath='{range .items[*]}{.spec.nodeName}: {.spec.containers[0].image}{"\n"}{end}'
# Research CVEs for your version (official CVE feed, then the release notes)

# 2. Review release notes for security fixes and the "Urgent Upgrade Notes"
#    of every minor you will cross
# https://github.com/kubernetes/kubernetes/tree/master/CHANGELOG

# 3a. Workload state for a before/after comparison (not a disaster-recovery backup)
backup=$(mktemp) && kubectl get all -A -o yaml > "$backup" && echo "$backup"

# 4. Check deprecated APIs in use. Each kube-apiserver process keeps its own
#    gauge, and kubectl reaches one instance, so in HA read every instance.
#    Match sample lines only; the HELP and TYPE lines are metadata.
kubectl get --raw /metrics | grep '^apiserver_requested_deprecated_apis{'
# The metric names the API (group, version, resource), never the caller.
# Callers: audit events for those requests carry "k8s.io/deprecated":"true"
# (needs audit logging; read the log path from --audit-log-path).
# Optional manifest spot-check for critical workloads:
kubectl get pod -n "$namespace" "$name" -o yaml | grep apiVersion

# 5. Scan for features that the upgrade path disables, prohibits or deprecates
#    (see the upgrade-notes snapshot later in this module)
# gitRepo volumes: disabled with no opt-out from 1.36
kubectl get pods,deployments,statefulsets,daemonsets,jobs,cronjobs -A -o yaml | grep -n "gitRepo:"
# Services that still set the deprecated .spec.externalIPs field
kubectl get svc -A -o jsonpath='{range .items[?(@.spec.externalIPs)]}{.metadata.namespace}/{.metadata.name}{"\n"}{end}'
# Static Pod API references start here: for every node, read that kubelet's
# effective manifest source from .kubeletconfig (staticPodPath and staticPodURL).
# Parse as JSON (not grep) so escapes such as \u0026 are decoded and an empty,
# null, or malformed kubeletconfig fails loudly as INCOMPLETE (requires jq).
if CONFIGZ=$(kubectl get --raw "/api/v1/nodes/<node-name>/proxy/configz"); then
  jq -rs '
    if (length == 1) and ((.[0] | type) == "object") and ((.[0].kubeletconfig | type) == "object")
       and (.[0].kubeletconfig | ((has("staticPodPath") | not) or ((.staticPodPath | type) == "string")))
       and (.[0].kubeletconfig | ((has("staticPodURL") | not) or ((.staticPodURL | type) == "string")))
    then
      "staticPodPath=\(.[0].kubeletconfig.staticPodPath // "")",
      "staticPodURL=\(.[0].kubeletconfig.staticPodURL // "")"
    else
      error("invalid or missing kubeletconfig")
    end
  ' <<<"$CONFIGZ" || echo "INCOMPLETE: could not parse .kubeletconfig from configz (requires jq)"
else
  echo "INCOMPLETE: could not read kubelet configz"
fi
```

```bash
# 3b. As root on a control-plane node with etcdctl and etcdutl installed: etcd
# snapshot for stacked etcd (the kubeadm default). etcd/healthcheck-client is the
# client pair kubeadm generates for etcdctl; the --cert-file and --key-file flags
# in etcd.yaml name etcd's own server pair, so do not copy those.
# Proceed only after the OK line: no readable snapshot means no upgrade.
etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  snapshot save <backup-file-location> &&
  etcdutl --write-out=table snapshot status <backup-file-location> &&
  echo "OK: snapshot saved and readable; copy it off the node" ||
  echo "STOP: no readable etcd snapshot; do not change the control plane"
# External etcd: kubeadm does not generate the healthcheck-client pair for it.
# Use your etcd cluster's client endpoint, its CA and a client certificate it
# trusts, then run the same save, status and OK/STOP check.
```

```bash
# 5, continued: in a shell on EVERY node (not on your workstation)
# Static Pod references: a screen, then a review by hand. Set SP_PATH to the
# staticPodPath the admin-host block printed for this node. A directly configured
# regular file (or symlink to one) is read directly, even if its name starts with
# a dot. For a directory, the kubelet reads one level of non-dot entries that
# stat to regular files (following symlinks, without recursing into subdirectories
# or filtering by extension). A staticPodURL source is not on disk: fetch that
# manifest and review it too, or record the node as not scanned.
# Hits are leads, and no hits is not proof, because a text search cannot parse YAML or JSON.
SP_PATH='<staticPodPath>'
PATTERN="(^|[[:space:]{,\"'])(serviceAccountName|serviceAccount|imagePullSecrets|resourceClaims|secretRef|secretKeyRef|secretName|nodePublishSecretRef|secret|configMapRef|configMapKeyRef|configMap|persistentVolumeClaim|ephemeral|csi|glusterfs|azureFile|serviceAccountToken|clusterTrustBundle|podCertificate)[\"']?[[:space:]]*:"
if [ -z "$SP_PATH" ] || [ "$SP_PATH" = '<staticPodPath>' ]; then
  echo "INCOMPLETE: set SP_PATH to this node's staticPodPath from the admin-host block"
else
  sudo bash -s -- "" "$SP_PATH" "$PATTERN" <<'EOF' || echo "INCOMPLETE: static Pod scan failed"
PREFIX=$1
RAW_SP_PATH=$2
PATTERN=$3
INCOMPLETE=0
FILES=()

# Match kubelet NewSourceFile: strings.TrimRight(path, "/")
SP_PATH=$RAW_SP_PATH
while [[ "$SP_PATH" == */ ]]; do
  SP_PATH=${SP_PATH%/}
done

if [ -z "$SP_PATH" ] || ! stat -L -- "$SP_PATH" >/dev/null 2>&1; then
  echo "${PREFIX}INCOMPLETE: cannot stat $RAW_SP_PATH"
  exit 0
fi

if [ -f "$SP_PATH" ]; then
  if [ -r "$SP_PATH" ]; then
    FILES=("$SP_PATH")
  else
    echo "${PREFIX}INCOMPLETE: cannot read $SP_PATH"
    INCOMPLETE=1
  fi
elif [ -d "$SP_PATH" ]; then
  if [[ "/$SP_PATH/" == *"/../"* ]] ||
     [[ "$SP_PATH" == *'*'* || "$SP_PATH" == *'?'* || "$SP_PATH" == *'['* || "$SP_PATH" == *"\\"* ]]; then
    echo "${PREFIX}INCOMPLETE: $RAW_SP_PATH contains '..' or glob metacharacters (* ? [ \\); kubelet cleans paths and runs filepath.Glob, so verify the effective manifest source manually"
    exit 0
  fi
  if [ ! -r "$SP_PATH" ] || [ ! -x "$SP_PATH" ] || ! ls -A -- "${SP_PATH}/" >/dev/null 2>&1; then
    echo "${PREFIX}INCOMPLETE: cannot read directory $SP_PATH"
    exit 0
  fi
  shopt -s nullglob
  shopt -u dotglob
  for entry in "$SP_PATH"/[!.]*; do
    if ! stat -L -- "$entry" >/dev/null 2>&1; then
      echo "${PREFIX}INCOMPLETE: cannot stat $entry (broken link or unreadable target)"
      INCOMPLETE=1
    elif [ -f "$entry" ]; then
      if [ -r "$entry" ]; then
        FILES+=("$entry")
      else
        echo "${PREFIX}INCOMPLETE: cannot read $entry"
        INCOMPLETE=1
      fi
    fi
  done
else
  echo "${PREFIX}INCOMPLETE: $SP_PATH is neither a regular file nor a directory"
  exit 0
fi

if [ "${#FILES[@]}" -eq 0 ]; then
  if [ "$INCOMPLETE" -eq 0 ]; then
    echo "${PREFIX}no static Pod manifest files in $SP_PATH"
  fi
else
  rc=0
  HITS=$(grep -nHE -e "$PATTERN" -- "${FILES[@]}") || rc=$?
  case $rc in
    0) printf '%s\n' "$HITS" ;;
    1) echo "${PREFIX}no screen hits in $SP_PATH (a screen, not proof)" ;;
    *)
      [ -n "$HITS" ] && printf '%s\n' "$HITS"
      echo "${PREFIX}INCOMPLETE: grep could not read one or more files in $SP_PATH"
      ;;
  esac
  printf '%sREVIEW by hand against the field list:\n' "$PREFIX"
  printf '%s\n' "${FILES[@]}"
fi
EOF
fi
# cgroup version, where cgroup2fs means v2 and tmpfs means v1
stat -fc %T /sys/fs/cgroup/
```

That checklist is intentionally conservative. The all-namespaces YAML export is not a complete disaster-recovery backup, but it captures enough workload intent to compare before and after state. The etcd snapshot is the high-value control-plane artifact in a self-managed cluster, because kubeadm cannot simply unwind every control-plane state change if the API server or datastore becomes unhealthy. On a kubeadm cluster etcd serves clients over TLS, so `etcdctl` needs the etcd CA and a client certificate that etcd trusts. The Kubernetes PKI reference lists `etcd/healthcheck-client.crt` and its key as the `etcdctl` pair, while `--cert-file` and `--key-file` in the etcd manifest belong to etcd's server certificate. The snapshot only counts once `etcdutl snapshot status`, the etcd page's "Verify the snapshot" step, has read back its hash, revision, key count, and size. That proves the file is readable, not that it restores: only the restore rehearsal described under rollback later in this module proves that. The `apiserver_requested_deprecated_apis` gauge records which deprecated group, version, and resource each API server process has served since it started. It is not a kubectl client warning, and it never names the caller: the audit events for those requests carry the `k8s.io/deprecated` annotation and the requesting user, so they are where you find the caller. Deprecated-API work belongs in a security upgrade because the upgrade can fail for reasons that are not themselves security vulnerabilities. The removal scan covers the same failure class from the other side: objects and node settings that the upgrade path disables (`gitRepo`), prohibits (static Pod API references), refuses by default (cgroup v1 nodes), or deprecates with warnings (`externalIPs`). The `gitRepo` check reads only the workload kinds it lists, so a template held in another object, for example a bare ReplicaSet, needs its own check.

The static Pod check is a screen followed by a review, because the kubelet does not search text. The 1.37 kubelet decodes each manifest into a Pod and rejects it if the Pod spec sets any of these fields: <!-- exam-version-literal: example 1.37 -->

- `serviceAccountName`, or its older alias `serviceAccount`
- `imagePullSecrets` or `resourceClaims`
- in any container, an `envFrom` entry with `secretRef` or `configMapRef`, or an `env` entry whose `valueFrom` uses `secretKeyRef` or `configMapKeyRef`
- a `secret`, `configMap`, `persistentVolumeClaim`, `ephemeral`, `csi`, `glusterfs`, or `azureFile` volume, or a `secretRef` inside another volume type
- a projected volume source other than `downwardAPI`, that is `secret`, `configMap`, `serviceAccountToken`, `clusterTrustBundle`, or `podCertificate`

It also rejects a volume type it does not recognize. The grep pattern looks for those field names, quoted or not, with or without spaces before the colon. It still cannot parse YAML or JSON: it can miss a field written in a form it does not expect, such as through a YAML merge key, and it also matches comments and unrelated keys. Treat its hits as leads, and read every file the `REVIEW` list printed against the list above—with no `INCOMPLETE` lines—before you call a node clean.

When choosing between fixed releases, evaluate both exposure and blast radius. A same-minor patch usually has the smallest behavioral surface, while a minor upgrade may include API removals, feature-gate changes, default changes, and new benchmark expectations. The security answer is not always "latest immediately"; the security answer is "fixed, supported, compatible, and verifiable within the shortest responsible window."

This is where CKS judgment differs from pure command recall. A candidate who memorizes `kubeadm upgrade apply` can still make a poor security decision by selecting a target that does not contain the fix, by patching only the control plane, or by leaving unsupported development clusters connected to the same delivery pipeline. A candidate who can explain the target selection can defend the change even when the exact advisory details vary.

| Decision question | Prefer a patch upgrade when | Prefer a minor upgrade when |
|---|---|---|
| Is the current minor supported? | Yes, and the fix exists in the same minor. | No, or the fix is not backported to your minor. |
| Are API removals likely? | You need a low-risk emergency fix. | You already cleared deprecation scans in staging. |
| Are nodes heterogeneous? | You can patch one pool at a time. | You need to standardize an aging fleet. |
| Is a provider involved? | Provider has shipped the fixed patch. | Provider support policy requires moving to a newer minor. |

## Secure Kubeadm Upgrade Workflow

Kubeadm upgrades are ordered because the Kubernetes API server is the compatibility anchor for the rest of the cluster. The API server must be upgraded before components that depend on its API behavior, and kubelets must not run newer than the API server they report to. This order is not ceremony; it prevents a partially upgraded cluster from entering a version relationship that the project does not test or support.

The pre-upgrade stage should produce an explicit change record. That record names the current version, target version, affected CVE or maintenance reason, backup location, deprecation findings, expected version skew during the maintenance, rollback trigger, and validation checks. In a CKS context, you may not be asked to write a change record, but thinking in those terms makes the exam commands easier because every command has a reason.

The commands below follow the upstream kubeadm upgrade guide for a 1.36.x to 1.37.x upgrade on Debian or Ubuntu hosts; the guide carries the equivalent `dnf` commands for RHEL-family hosts. Replace `x` with the patch you selected from the advisory. Kubeadm upgrades move one minor at a time: the guide states that skipping MINOR versions when upgrading is unsupported, and the version-skew policy requires kube-apiserver not to skip minor versions even in single-instance clusters. A cluster still on 1.35 therefore runs this whole procedure twice: first 1.35 to 1.36 (repository `v1.36`, `kubeadm upgrade apply v1.36.x`, then every node), and then 1.36 to 1.37. <!-- exam-version-literal: example 1.35 1.36 1.37 -->

### Switch the package repository first

The community-owned package repositories at `pkgs.k8s.io` have a dedicated repository for each Kubernetes minor version, so the repository line that installed 1.36 packages cannot offer 1.37 packages. Before installing the new kubeadm on each node, change the minor in the repository URL. A patch upgrade inside the same minor (for example 1.37.1 to 1.37.2) needs no repository change. The legacy `apt.kubernetes.io` and `yum.kubernetes.io` repositories were frozen on 2023-09-13 and cannot install current releases, so a node that still uses them must migrate to `pkgs.k8s.io` before any upgrade. <!-- exam-version-literal: example 1.36 1.37 -->

```bash
# On every node: confirm the node uses pkgs.k8s.io and note its current minor
cat /etc/apt/sources.list.d/kubernetes.list
# deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.36/deb/ /

# Change v1.36 to v1.37 in that line (the upstream page edits the file in a
# text editor; this sed makes the same one-word change)
sudo sed -i 's|/v1.36/|/v1.37/|' /etc/apt/sources.list.d/kubernetes.list

# List the 1.37 packages now available; pick the fixed patch your advisory names
sudo apt update
sudo apt-cache madison kubeadm
```

### Upgrade the control plane, then the kubelets

The procedure runs in two places, and every block below says which one. **On the node** means a shell on the machine being upgraded. **On the admin host** means wherever `kubectl` has cluster-admin credentials; the upstream worker guide runs these commands on a control-plane node. Each block is one stage on one host, and each ends in an `OK` or `STOP` line. Paste one block, read its last line, and start the next block only after `OK`. A `STOP` line says what state the failed stage left behind, for example a node that stays cordoned or a package that is no longer held; fix that before you retry the stage. Never paste two blocks together: a `STOP` line is only a message, so a shell keeps running whatever follows it.

The procedure has two phases, because a kubelet must not be newer than any API server it can reach. kubeadm points a control-plane node's `kubelet.conf` at the cluster's control-plane endpoint, not at the local API server, so in an HA cluster that kubelet can reach any instance. The version skew policy says that while API servers run 1.37 and 1.36, the kubelet "is supported at 1.36, 1.35, and 1.34 (1.37 is not supported because that would be newer than the kube-apiserver instance at version 1.36)". <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 -->

1. **Every API server first.** Control-plane nodes go one at a time. The first one runs Stages 1, 2a and 2b. Each additional one runs Stage 1 and then the `kubeadm upgrade node` block. Then Stage 2c on the admin host checks that every control-plane node runs the target kube-apiserver.
2. **Then the kubelets, only after Stage 2c printed OK.** Each control-plane node, one at a time, runs Stages 3 to 5. The workers follow, as described after Stage 5.

```bash
# Stage 1, on the control-plane node (the first one must have /etc/kubernetes/admin.conf)
sudo apt-mark unhold kubeadm && \
sudo apt-get update && sudo apt-get install -y kubeadm='1.37.x-*' && \
sudo apt-mark hold kubeadm && \
kubeadm version && \
echo "OK: check that kubeadm version prints v1.37.x, then continue" || \
echo "STOP: kubeadm not installed and held; if it is unheld, fix the install and hold it again"
```

```bash
# Stage 2a, on the FIRST control-plane node: plan, then preview the static Pod
# manifest changes (diff is optional upstream; it is kept so you read both before
# applying). Continue to Stage 2b only if the plan lists the fixed version you selected.
sudo kubeadm upgrade plan && \
sudo kubeadm upgrade diff v1.37.x && \
echo "OK: read the plan; apply only if it lists v1.37.x" || \
echo "STOP: the plan or diff failed; change nothing until you know why"
```

```bash
# Stage 2b, on the FIRST control-plane node, only after reading the Stage 2a plan
sudo kubeadm upgrade apply v1.37.x && \
echo "OK: control plane on this node upgraded; upgrade the CNI plugin if its provider documents extra steps" || \
echo "STOP: apply failed; see Recovering from a failure state before any other node"
```

```bash
# Each ADDITIONAL control-plane node, after its own Stage 1: this instead of Stage 2a and 2b
sudo kubeadm upgrade node && \
echo "OK: static Pod manifests and kubelet configuration upgraded on this node" || \
echo "STOP: kubeadm upgrade node failed on this node"
```

```bash
# Stage 2c, on the admin host, after EVERY control-plane node ran its kubeadm
# step (2b on the first, kubeadm upgrade node on each other one). This is the
# gate before any node gets a 1.37 kubelet: every kube-apiserver Pod image must
# have the TARGET tag, and the nodes that run one must be the control-plane nodes.
TARGET=v1.37.x   # the exact patch you applied
CP=$(kubectl get nodes -l node-role.kubernetes.io/control-plane \
  -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' | sort)
API=$(kubectl get pods -n kube-system -l component=kube-apiserver \
  -o jsonpath='{range .items[*]}{.spec.nodeName}{" "}{.spec.containers[0].image}{"\n"}{end}')
printf '%s\n' "$API"
ALL=$(awk '{print $1}' <<<"$API" | sort)
AT=$(awk -v t="$TARGET" '{n = split($2, p, ":"); if (p[n] == t) print $1}' <<<"$API" | sort)
if [ -n "$CP" ] && [ "$CP" = "$ALL" ] && [ "$ALL" = "$AT" ]; then
  echo "OK: kube-apiserver $TARGET on every control-plane node; start the kubelet phase"
else
  echo "STOP: the kube-apiserver Pods above are not all at $TARGET on exactly the control-plane nodes; no node gets a 1.37 kubelet yet"
fi
```

```bash
# Stage 3, on the admin host: drain one node. kubectl drain has no time limit by
# default, so an eviction that a PodDisruptionBudget keeps refusing would block here.
NODE=<node-to-drain>
kubectl drain "$NODE" --ignore-daemonsets --timeout=10m && \
echo "OK: $NODE drained; continue on the node" || \
echo "STOP: drain did not finish; $NODE stays cordoned and its packages stay untouched"
```

```bash
# Stage 4 for a control-plane node, on that node, only after Stage 2c printed OK
# (every API server at the target) and Stage 3 printed OK for this node. A 1.37
# kubelet while any API server still runs 1.36 is outside the skew policy.
# kubelet and kubectl together
sudo apt-mark unhold kubelet kubectl && \
sudo apt-get update && sudo apt-get install -y kubelet='1.37.x-*' kubectl='1.37.x-*' && \
sudo apt-mark hold kubelet kubectl && \
sudo systemctl daemon-reload && \
sudo systemctl restart kubelet && \
echo "OK: kubelet restarted; go back to the admin host" || \
echo "STOP: install or restart failed; the node stays cordoned. Check systemctl status kubelet and journalctl -xeu kubelet"
```

```bash
# Stage 5, on the admin host: uncordon only a node that is Ready AND reports the
# target kubelet version. Ready alone can still be the old status: the node
# controller marks it Unknown only after node-monitor-grace-period (default 50s).
# The version only changes once the new kubelet has reported in.
TARGET=v1.37.x   # the exact patch you installed
if [ "$(kubectl get node "$NODE" -o jsonpath='{.status.nodeInfo.kubeletVersion}')" = "$TARGET" ] &&
   kubectl wait --for=condition=Ready "node/$NODE" --timeout=5m; then
  kubectl uncordon "$NODE" && echo "OK: $NODE back in service" ||
    echo "STOP: uncordon failed; $NODE is still cordoned"
else
  echo "STOP: $NODE is not Ready at $TARGET; it stays cordoned (rerun after a minute if the version has not updated yet)"
fi
```

Workers come after the whole control plane, one or a few at a time, so Stage 2c has already printed OK. Each worker runs Stage W1, then Stage 3 on the admin host, then Stage W4, then Stage 5 on the admin host.

```bash
# Stage W1, on the worker, before any drain: kubeadm and kubectl together, then
# the worker's kubelet configuration
sudo apt-mark unhold kubeadm kubectl && \
sudo apt-get update && sudo apt-get install -y kubeadm='1.37.x-*' kubectl='1.37.x-*' && \
sudo apt-mark hold kubeadm kubectl && \
sudo kubeadm upgrade node && \
echo "OK: kubelet configuration upgraded; drain from the admin host (Stage 3)" || \
echo "STOP: kubeadm step failed on this worker; nothing drained yet"
```

```bash
# Stage W4, on the worker, only after Stage 3 printed OK for it: kubelet only,
# because Stage W1 already upgraded kubectl
sudo apt-mark unhold kubelet && \
sudo apt-get update && sudo apt-get install -y kubelet='1.37.x-*' && \
sudo apt-mark hold kubelet && \
sudo systemctl daemon-reload && \
sudo systemctl restart kubelet && \
echo "OK: kubelet restarted; run Stage 5 on the admin host" || \
echo "STOP: install or restart failed; the worker stays cordoned"
```

```bash
# When every node is done, on the admin host: every node Ready, at the new version
kubectl get nodes
```

The kubeadm sequence separates planning from applying because planning queries the current cluster and shows which versions kubeadm considers valid. If the plan output does not show the fixed version you expected, stop and investigate repository configuration, supported upgrade paths, and package availability before changing the control plane. Pressing ahead with a different version can leave you with a cluster that is newer but still not patched for the advisory that triggered the work.

Two side effects of `kubeadm upgrade apply` and `kubeadm upgrade node` matter for security. Both renew the kubeadm-managed certificates on that node unless you pass `--certificate-renewal=false`, so certificate expiry dates move during the upgrade. During the upgrade kubeadm also writes backups of the local etcd member data and the static Pod manifests under `/etc/kubernetes/tmp`. Those folders help recover a failed step on that node, but they are not an off-node backup, they stay on disk until you clear them, and they do not replace the etcd snapshot you took first.

On a multi-control-plane cluster, security pressure does not remove the need for quorum and availability discipline. Upgrade one control-plane node at a time, verify static pod health and etcd membership after each step, then proceed to the next member. Upgrade no kubelet to the new minor until Stage 2c shows every API server at the target. For workers, upgrade kubeadm, run `kubeadm upgrade node`, drain, upgrade kubelet and the runtime as required, restart services, uncordon only once the node is Ready at the target kubelet version, and confirm that workloads return with the same security posture they had before the change. A minor-version kubelet upgrade always starts with a drain, because in-place minor kubelet upgrades are not supported.

The CKS angle is that every operational step has a security side effect. Draining a node exercises PodDisruptionBudgets and can reveal workloads that were running as single points of failure. Restarting kubelet applies new defaults and may change how admission results surface on the node. Updating kubectl reduces the chance that the operator misreads server behavior through an older client, and it keeps the node-local kubectl inside its own skew rule: within one minor version of the API server, older or newer.

Backups deserve special care because a backup that has never been restored is only an optimistic file. In a self-managed cluster, the etcd snapshot should be written to a known location, copied off the node when appropriate, and paired with the restore command and certificate assumptions needed to use it. The YAML export is useful for comparison, but the etcd snapshot is the object that protects the control plane from a failed upgrade or data corruption event.

Package management should be explicit as well. The upstream commands unhold a package, install the exact target version, and hold it again; that hold is what keeps an unattended package job from moving kubelet or kubeadm outside the maintenance plan. A host-level automation tool that upgrades kubelet early can create skew before the operator reaches that node. Conversely, forgetting to upgrade kubelet after the control plane can leave the cluster in a technically running but incomplete security state.

Node drains are another place where security and availability overlap. A drain that fails because of a strict PodDisruptionBudget may reveal a workload that cannot tolerate maintenance. The Eviction API answers `429 Too Many Requests` while a PodDisruptionBudget does not allow the eviction, and `kubectl drain` has no time limit by default, so Stage 3 sets `--timeout` to turn that wait into a failure you can see. A drain that bypasses eviction, such as `--disable-eviction`, skips PodDisruptionBudget checks altogether and may evict a critical pod without enough replicas. In a security emergency, you may accept more disruption than usual, but you should make that decision consciously and record which workloads were protected, delayed, or manually handled.

After each phase, take a small verification pause instead of waiting until the end. Confirm the upgraded control-plane pod image, confirm the node Ready state, confirm the kubelet version, and confirm that workloads rescheduled. These checkpoints make it easier to identify which step introduced a fault. They also help you avoid the common failure mode where the team completes every package command and only then discovers that the first control-plane node was unhealthy.

Which approach would you choose here and why: an emergency patch directly in production after a green `kubeadm upgrade plan`, or a short staging rehearsal that captures the exact commands, validation output, and rollback trigger first? The answer depends on exploitability and exposure, but a rehearsal often shortens production risk because it turns the maintenance into execution rather than discovery.

## Compatibility, Deprecations, and Version Skew

Security upgrades frequently fail because the cluster is carrying old API shapes into a newer API server. The vulnerability may be in kubelet or the API server, but the maintenance can still be blocked by an Ingress manifest using an API version removed long ago. That is why a security upgrade plan must include compatibility work, not merely package installation.

```yaml
# Old API (may be removed in new version)
apiVersion: extensions/v1beta1
kind: Ingress

# New API
apiVersion: networking.k8s.io/v1
kind: Ingress
```

The old and new Ingress snippets are deliberately simple, but the real migration is usually more than changing one string. Newer API versions can require different fields, defaulting behavior, validation rules, or controller expectations. When a deprecated API warning appears, fix the object model before the upgrade if the workload is important; otherwise you risk discovering the required schema changes during the maintenance window.

CustomResourceDefinitions add another layer because the Kubernetes API server can be healthy while an operator still depends on an old CRD schema or client library. Before a minor upgrade, check whether controllers, admission webhooks, and operators publish compatibility guidance for the target release. A security patch that breaks the policy controller can accidentally reduce enforcement, so add-ons that participate in security decisions should be part of the upgrade evidence.

Admission changes deserve the same attention because security controls often move from deprecated extensions into newer built-in mechanisms. PodSecurityPolicy was removed in earlier Kubernetes releases, and Pod Security Admission is the replacement baseline for namespace-level pod security enforcement. A cluster that upgrades without mapping old policy intent to new admission controls can accidentally weaken enforcement even though the binaries are newer.

```bash
# Check if PodSecurityPolicy is being removed
# (Removed in 1.25, use Pod Security Admission instead)
kubectl get psp 2>&1 | grep -q "the server doesn't have" && echo "PSP already removed"
```

Feature gates create another compatibility edge. A gate goes through stages: once a feature is GA its gate is still recognized but can no longer change behavior, and some releases later the gate is removed, at which point it is no longer recognized as a valid feature gate at all. Leaving stale feature-gate flags in static pod manifests is therefore more than clutter: a flag that names a removed gate is a flag the new binary does not accept as valid, so clear such flags before you upgrade rather than discovering them in the middle of the maintenance window.

Admission webhooks are especially sensitive during upgrades because they sit directly in the API request path. A webhook using an old certificate, unsupported API, or unavailable service can block workload creation at the exact moment nodes are being drained and pods need to reschedule. For a security upgrade, review failure policies, webhook health, certificate expiry, and compatibility with the target API server before the maintenance begins.

```yaml
# Stale gate in a kube-apiserver static Pod manifest
# PodSecurity was stable in 1.25 to 1.27 and is now a removed gate:
# 1.37 no longer recognizes it. Delete this flag before upgrading.
- --feature-gates=PodSecurity=true
```

```bash
# On each control-plane node: feature-gate flags in the control-plane manifests
# that kubeadm writes to /etc/kubernetes/manifests (grep -r reads every file
# there, not only *.yaml, because the kubelet does not filter by extension)
sudo grep -rn -- '--feature-gates' /etc/kubernetes/manifests/
# The kubelet's own gates live in its configuration, not in a manifest
kubectl get --raw "/api/v1/nodes/<node-name>/proxy/configz" | grep -o '"featureGates":{[^}]*}'
# Compare each name with the "Feature Gates (removed)" reference page:
# https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/
```

:::caution[Kubernetes 1.38 difference]
The CKS exam environment runs Kubernetes {{exam-version cks}}. Before you upgrade a cluster from 1.37 to 1.38, check the audit output above for these twelve gates, which the [1.38 release blog](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/#feature-gates-removed-for-long-stable-features) lists as removed: `DynamicResourceAllocation`, `NodeSwap`, `SeparateTaintEvictionController`, `PodSchedulingReadiness`, `MatchLabelKeysInPodAffinity`, `RelaxedEnvironmentVariableValidation`, `CustomResourceFieldSelectors`, `CRDValidationRatcheting`, `ExecProbeTimeout`, `SystemdWatchdog`, `KubeletTracing` and `SupplementalGroupsPolicy`. The features stay on; only the switches are gone. Remove these names from every `--feature-gates` flag and component configuration file before the upgrade. On a kubeadm cluster, also remove them from the `kubeadm-config`, `kubelet-config` and `kube-proxy` ConfigMaps in `kube-system`. The audit above does not read those, and `kubeadm upgrade` writes the control-plane manifests and the kubelet configuration [from the first two](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-reconfigure/). A 1.38 component rejects a removed gate with [`unrecognized feature gate`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/component-base/featuregate/feature_gate.go#L419-L422). The blog list is not complete, and the "Feature Gates (removed)" page did not list these twelve gates on 2026-12-22, so compare every gate you set with the 1.38 changelog, whose urgent upgrade notes name [`PodSchedulingReadiness`](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L229) and [`SeparateTaintEvictionController`](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L230). <!-- exam-version-literal: historical 1.37 1.38 -->
:::

### Upgrade-notes snapshot

Each release's CHANGELOG opens with "Urgent Upgrade Notes" that the project marks "you MUST read this before you upgrade". Because a cluster crosses every minor on the way, a move from 1.35 to 1.37 inherits the notes of both 1.36 and 1.37. The table below is a curated, security-relevant subset of those notes, plus the cgroup v1 default that the 1.37 upgrade guide repeats. It is a snapshot, not a replacement for reading the notes yourself. <!-- exam-version-literal: example 1.35 1.36 1.37 -->

> **Upgrade-notes snapshot, 1.36 and 1.37, as of 2026-11-28. Read from the 1.36 and 1.37 CHANGELOGs, release blogs, and kubernetes.io reference pages listed in Sources; verify against the current notes before an upgrade.** <!-- exam-version-literal: historical 1.36 1.37 -->
>
> | Release | Change | What to do before upgrading |
> |---|---|---|
> | 1.36 <!-- exam-version-literal: historical 1.36 --> | `gitRepo` volume plugin disabled, with no option to turn it back on | Pods that mount `gitRepo` volumes stop working. Clone the repository with an init container into an `emptyDir` instead. The 1.36 release post explains that `gitRepo` could let an attacker run code as root on the node. <!-- exam-version-literal: historical 1.36 --> |
> | 1.36 <!-- exam-version-literal: historical 1.36 --> | Service `.spec.externalIPs` deprecated; using it returns warnings | It still works. The [deprecation post](https://kubernetes.io/blog/2026/05/14/kubernetes-v1-36-deprecation-and-removal-of-service-externalips/) gives a rough timeline: kube-proxy disables support in v1.40 at the earliest, with a way to opt back in, and support is disabled completely, with no opt-in, in v1.43 at the earliest. The field enables the man-in-the-middle attack described in CVE-2020-8554; plan a move to LoadBalancer, NodePort, or Gateway API. <!-- exam-version-literal: example 1.40 1.43 --> |
> | 1.36 <!-- exam-version-literal: historical 1.36 --> | kubeadm removed its integrated flex-volume support for kube-controller-manager | Before upgrading to 1.36, a kubeadm cluster that keeps flex-volumes needs all three: a custom kube-controller-manager image that is not distroless, the `--flex-volume-plugin-dir` flag on kube-controller-manager, and a kubeadm `extraVolumes` mount of `/usr/libexec/kubernetes/kubelet-plugins/volume/exec` into its static Pod. FlexVolume itself is deprecated, and a CSI driver is the recommended replacement. <!-- exam-version-literal: historical 1.36 --> |
> | 1.35, still in force in 1.37 <!-- exam-version-literal: historical 1.35 1.37 --> | kubelet `failCgroupV1` defaults to `true` | By default the kubelet will not start on a cgroup v1 node. Move nodes to cgroup v2; `failCgroupV1: false` in the kubelet configuration is only a temporary override. |
> | 1.37 <!-- exam-version-literal: historical 1.37 --> | `PreventStaticPodAPIReferences` feature gate removed | Static Pods can no longer reference API objects such as Secrets or ConfigMaps, and there is no opt-out. Move those values into files on the node first. |
> | 1.37 <!-- exam-version-literal: historical 1.37 --> | kubeadm `v1beta3` configuration API removed | A kubeadm `--config` file still on `kubeadm.k8s.io/v1beta3` is rejected. Convert it with `kubeadm config migrate --old-config <old> --new-config <new>` using a kubeadm from 1.31 to 1.36 (the 1.37 release note names the 1.35 binary). <!-- exam-version-literal: example 1.31 1.35 1.36 1.37 --> |
> | 1.37 <!-- exam-version-literal: historical 1.37 --> | `SELinuxMount` is GA and enabled by default | On nodes with SELinux enabled, some workloads that share volumes can break, for example one volume shared by privileged and unprivileged Pods on the same node. Audit and fix or opt out on 1.36, as the [SELinux volume-labeling post](https://kubernetes.io/blog/2026/04/22/breaking-changes-in-selinux-volume-labeling/) explains. <!-- exam-version-literal: example 1.36 --> |
> | 1.37 <!-- exam-version-literal: historical 1.37 --> | kubelet logs its effective configuration at startup | Those logs can expose configuration details, so restrict who can read `nodes/logs` to trusted users. |

Notice how many rows are security fixes delivered as breaking changes. Disabling `gitRepo` and closing the static Pod reference path each shut a path the project judged unsafe or unintended, and the `externalIPs` deprecation starts the same process for a field tied to CVE-2020-8554. Each can block or complicate an upgrade if you did not scan for it first. That is why the pre-upgrade checklist earlier in this module includes a removal scan.

Version skew is the formal boundary around this compatibility work. The API server should be the newest Kubernetes component in the cluster; controller-manager and scheduler follow tightly; kubelets may lag within the documented policy, but they must not lead the API server. Skew rules are not a performance recommendation, because they define the combinations that upstream tests and supports.

```text
+-------------------------------------------------------------+
|              VERSION SKEW RULES                             |
+-------------------------------------------------------------+
|                                                             |
|  kube-apiserver:                                            |
|  +-- HA instances within one minor of each other            |
|  +-- Upgraded first, one minor at a time                    |
|                                                             |
|  kube-controller-manager, kube-scheduler,                   |
|  cloud-controller-manager:                                  |
|  +-- Never newer than the API server they talk to           |
|  +-- Same minor, or one minor older during an upgrade       |
|                                                             |
|  kubelet and kube-proxy:                                    |
|  +-- Never newer than the API server                        |
|  +-- Up to three minors older (two before 1.25)             |
|  +-- kube-proxy: also within three minors of the kubelet    |
|      on its own node, older or newer (two before 1.25)      |
|                                                             |
|  kubectl:                                                   |
|  +-- Within one minor of the API server, older or newer     |
|                                                             |
|  Why this matters for security:                             |
|  - Unsupported combinations are untested behavior           |
|  - Skew-legal does not mean patched or supported            |
|  - Upgrade API server first, then the remaining components  |
|                                                             |
+-------------------------------------------------------------+
```

The [Kubernetes version skew policy](https://kubernetes.io/releases/version-skew-policy/) spells this out for a 1.37 API server: kube-controller-manager, kube-scheduler, and cloud-controller-manager "are supported at 1.37 and 1.36"; the kubelet "is supported at 1.37, 1.36, 1.35, and 1.34"; and kubectl "is supported at 1.38, 1.37, and 1.36". For kubelets older than 1.25, the limit was two minor versions. In an HA control plane that is mid-upgrade (API servers at 1.37 and 1.36), the allowed kubelet range narrows to 1.36, 1.35, and 1.34, because a kubelet must not be newer than any API server it can reach. kube-proxy follows the same API server ranges and adds a node-local rule: it "may be up to three minor versions older or newer than the kubelet instance it runs alongside". `kubectl version` cannot tell a fully upgraded API server fleet from a mixed one, because it reports only the instance that answered; read the image of every kube-apiserver Pod, as the audit commands earlier do. <!-- exam-version-literal: historical 1.25 --> <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 1.38 -->

Notice the security trap in the kubelet line. A 1.34 kubelet is skew-legal under a 1.37 API server, yet 1.34 reached end of life on 2026-10-27 (see the release snapshot above), so that kubelet receives no more security patches. The policy also warns that kubelets persistently three minor versions behind "must be upgraded before the control plane can be upgraded". Skew-legal tells you the combination is tested; it does not tell you every component is patched. <!-- exam-version-literal: example 1.34 1.37 -->

Pause and predict: in a cluster with a single API server, you upgrade it from 1.36 to 1.37, and an automation job upgrades one worker's kubelet to 1.37 before anyone touches the controller-manager, which still runs 1.36. Is the cluster inside policy? Would your answer change in an HA cluster where a second API server instance is still at 1.36? Now suppose a colleague instead tries to take a 1.35 cluster straight to 1.37. Which component would fall outside policy first, and why does kubeadm refuse to skip the 1.36 step? <!-- exam-version-literal: example 1.35 1.36 1.37 -->

The practical lesson is to maintain a version-skew map during the upgrade, especially when multiple administrators or automation jobs touch the same cluster. Record the intended order, the temporary states that are legal, and the states that require an immediate stop. If an accidental package upgrade puts a node or component outside policy, your next action is not to keep going blindly; it is to restore a supported relationship by moving the correct control-plane component or node next.

A useful skew map is small enough to read during the change. It can be a table in the ticket that lists each control-plane component, each node pool, the current version, the target version, and the allowed temporary state. The point is not paperwork; the point is shared situational awareness. When two engineers work in parallel, the map prevents one person from upgrading a node pool while another is still proving the API server phase.

## Verification, Rollback, and Managed Cluster Paths

Post-upgrade verification proves that the cluster is safer, not just newer. The first checks are liveness checks: API server pods are running, nodes are Ready, and system pods are stable. The second checks are security checks: RBAC still denies what it should deny, admission still rejects unsafe workloads, NetworkPolicy still exists and is enforced by the CNI, and benchmark output is understood rather than ignored.

Add event and log review to that verification pass. Kubernetes events can show admission denials, image pull failures, scheduling problems, and CNI errors that a simple Ready check misses. Control-plane logs can show authentication errors, webhook timeouts, or repeated authorization denials after the API server changes. The purpose is not to read every log line manually; the purpose is to sample the paths most likely to reveal a security-control regression before users discover it indirectly.

Observability checks should be tied to the upgrade objective. If the upgrade was driven by a kube-apiserver CVE, inspect API server health, authentication, authorization, admission, and audit behavior first. If the advisory affected kubelet or the container runtime boundary, prioritize node versions, kubelet logs, runtime status, pod security contexts, and privileged workload inventory. This focus prevents validation from becoming a generic dashboard tour that looks thorough but misses the component that was actually vulnerable.

Audit logging deserves particular attention in security upgrades because a broken audit path can hide later evidence. Confirm that audit policy configuration still loads, audit log destinations still receive records, and high-value events such as denied pod creation or privileged workload attempts remain visible. A cluster can be technically patched while becoming harder to investigate, and that is not a good security outcome. Verification should preserve detection as well as prevention.

Finally, decide who signs off on the upgraded security posture. Platform engineers can prove component health, but workload owners may need to confirm application behavior, and security engineers may need to accept benchmark exceptions or temporary mitigations. A clear sign-off boundary prevents the upgrade from ending in a vague "looks good" message. The result you want is a dated record that says which version is running, which security checks passed, which exceptions remain, and who owns each follow-up. That artifact is also what lets the next upgrade begin from evidence instead of memory.

```bash
# Check Kubernetes security announcements
# https://kubernetes.io/docs/reference/issues-security/security/

# Check specific component for CVEs (use the exact tag your control plane runs,
# from the image listing earlier in this module)
trivy image registry.k8s.io/kube-apiserver:v1.37.2

# On each node: check the node OS for security updates
apt list --upgradable 2>/dev/null | grep -i security

# On a control-plane node: use kube-bench to verify security settings after
# upgrade. Record the kube-bench release, and use --json so the report records
# the Kubernetes version it detected and the benchmark it ran
./kube-bench version
./kube-bench run --targets=master --json
```

Benchmark tools such as kube-bench are useful after an upgrade because the benchmark version, Kubernetes version, and control-plane defaults all interact. A new failure does not automatically mean the upgrade broke the cluster; it may mean the benchmark now checks a control that was not checked before, or that the target Kubernetes version has a different recommended setting. kube-bench also picks the benchmark from its own version table, which can lag the newest Kubernetes minor, so record which benchmark actually ran (the probe below shows how). Treat benchmark changes as evidence requiring triage, not as automatic proof that rollback is necessary.

Rollback decisions should be written before the maintenance begins because stress makes vague criteria dangerous. Roll back when the API server cannot start, authentication or authorization is broken, etcd health is compromised, or admission rejects valid critical workloads in a way you cannot fix quickly. Do not roll back merely because a deprecated API warning appears after the upgrade; warnings are a signal to fix manifests, not a reason to reintroduce an unpatched version.

```text
+-------------------------------------------------------------+
|              ROLLBACK TRIGGERS                              |
+-------------------------------------------------------------+
|                                                             |
|  Roll back if upgrade causes:                               |
|  ---------------------------------------------------------  |
|  - API server not starting                                  |
|  - Authentication failures                                  |
|  - RBAC not working                                         |
|  - Networking issues such as CNI incompatibility            |
|  - Admission controller rejecting valid workloads           |
|                                                             |
|  Do not roll back for:                                      |
|  ---------------------------------------------------------  |
|  - Deprecated API warnings that require manifest fixes      |
|  - Feature changes that have documented migration paths     |
|  - Known issues with tested workarounds                     |
|                                                             |
+-------------------------------------------------------------+
```

The rollback mechanism differs between layers, and each layer has its own recovery step. Kubeadm has no control-plane downgrade command. The upgrade guide's first answer to a failed `kubeadm upgrade` is to run it again, because "This command is idempotent", and it adds that `sudo kubeadm upgrade apply --force` can recover from a bad state "without changing the version that your cluster is running". When kubeadm's automatic rollback did not work, recovery is per layer:

| Layer | Restored from | Topology note |
|---|---|---|
| Static Pod manifests (component images and flags) of one control-plane node | `/etc/kubernetes/tmp/kubeadm-backup-manifests-<date>-<time>`, copied back into `/etc/kubernetes/manifests` | Written on each control-plane node during its own upgrade; a component whose manifest did not change has no backup file. Leave no extra copies in the manifest directory, because the kubelet runs every file there whose name does not start with a dot. |
| Local etcd member data of that node | `/etc/kubernetes/tmp/kubeadm-backup-etcd-<date>-<time>`, restored into `/var/lib/etcd` | Stacked etcd only; with external etcd this folder is empty |
| Cluster datastore | The etcd snapshot you took first: stop all API servers, restore every etcd member, restart the API servers, then restart kube-scheduler, kube-controller-manager, and kubelet | External etcd: use that etcd cluster's own restore procedure |
| Packages (kubeadm, kubelet, kubectl) | An interactive, exact-version install of the previous version from that minor's repository, held again after it succeeds | Per node; a previous minor is only in the previous minor's `pkgs.k8s.io` repository, so point the node's repository line back at it first |

An etcd restore puts back the datastore only. It does not restore the old static Pod manifests, the component images they name, or the host packages. This page cannot give you a tested recovery procedure, because the right steps depend on your topology: stacked or external etcd, one control-plane node or several. Write the runbook for your topology from the upgrade guide's [Recovering from a failure state](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/#recovering-from-a-failure-state) and the etcd page's [Restoring an etcd cluster](https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/#restoring-an-etcd-cluster), then rehearse it, including a failed step, on a lab cluster with the same topology before the production window. That rehearsal, and the verified snapshot behind it, are why the backup step is a security requirement rather than an administrative nicety.

```bash
# Kubelet downgrade on one node. First run Stage 3 (drain) on the admin host.
# On the node: take the previous version from the change record you wrote before
# the upgrade. For a previous minor, change the repository line back to that
# minor (for example v1.37 to v1.36), then list the exact versions it offers.
sudo apt-get update && apt-cache madison kubelet
```

```bash
# Then, in a separate paste on the same node: an interactive install of the exact
# version. No -y, so APT lists the downgrade and waits for your answer. Nothing
# changes until VERSION holds a real version, and the hold comes back only after
# a successful install.
VERSION='<exact-version-from-madison>'
if [ -z "$VERSION" ] || [ "$VERSION" = '<exact-version-from-madison>' ]; then
  echo "STOP: set VERSION to the exact version madison listed; nothing changed"
else
  sudo apt-mark unhold kubelet && \
  sudo apt-get install "kubelet=$VERSION" && \
  sudo apt-mark hold kubelet && \
  sudo systemctl daemon-reload && \
  sudo systemctl restart kubelet && \
  echo "OK: older kubelet restarted; run Stage 5 with TARGET set to that version" || \
  echo "STOP: downgrade not completed; if kubelet is unheld, hold it again (sudo apt-mark hold kubelet) before you leave the node"
fi
```

The published curriculum names the objective, not the form of the tasks, so practice on small scenarios like the ones in this module and read the intent behind each command. If the task says to verify readiness, collect version consistency and deprecated API evidence. If it says to verify post-upgrade security, test RBAC, admission, benchmark output, and system pod health. If it says to find the version that fixes a CVE, do not guess from the highest available package; connect the advisory's fixed-version line to the target.

```bash
# Check current versions match
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}: {.status.nodeInfo.kubeletVersion}{"\n"}{end}'

# All should show same version
# Inconsistent versions = security risk

# Check for deprecated APIs in use (sample lines only; repeat per API server in HA)
kubectl get --raw /metrics | grep '^apiserver_requested_deprecated_apis{'
```

The `apiserver_requested_deprecated_apis` metric is a useful clue because it shows requests to deprecated APIs that may not be obvious from static manifests alone. Controllers, operators, and CI tools can continue using older APIs even after application YAML has been cleaned up. The metric tells you which API, by group, version, resource, and `removed_release`, and it covers only what the API server process you read has served since it started. It does not tell you who sent the request. During an upgrade rehearsal, find the caller in the audit log: when audit logging is on and the policy logs the request, the audit event for a deprecated API request carries the `"k8s.io/deprecated":"true"` annotation, and at the `Metadata` level or above it records the requesting user. Fix the caller before a removed API turns from a warning into an outage.

```bash
# After upgrade, verify security settings. The probe runs as one function so it
# can stop safely. Each namespace it uses is created by this run with a name the
# API server generates (generateName), so it can never reuse a namespace left
# over from another run, and it deletes only those exact namespaces.
new_namespace() {
  # $1 = name prefix, $2 = Pod Security enforce level; prints the generated name
  kubectl create -o jsonpath='{.metadata.name}' -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  generateName: $1-
  labels:
    pod-security.kubernetes.io/enforce: $2
EOF
}

access_review() {
  # $1 = verb on pods, $2 = namespace. Asks as probe-sa with a SelfSubjectAccessReview,
  # the API that kubectl auth can-i calls, and prints the review's status fields
  kubectl create --as="system:serviceaccount:$2:probe-sa" -f - \
    -o jsonpath='allowed={.status.allowed} evaluationError={.status.evaluationError}' <<EOF
apiVersion: authorization.k8s.io/v1
kind: SelfSubjectAccessReview
spec:
  resourceAttributes:
    namespace: $2
    verb: $1
    resource: pods
EOF
}

upgrade_probe() {
  FAILED=0
  # 1. Inventory, not a test: the kube-apiserver Pods (kubeadm labels its static
  #    Pods component=<name>). Stage 2c is the version gate; keep this list on record
  kubectl get pods -n kube-system -l component=kube-apiserver

  # 2. Create this run's probe namespace; it enforces Restricted for step 5
  PROBE_NS=$(new_namespace upgrade-probe restricted) ||
    { echo "STOP: could not create a probe namespace; nothing was changed"; return 1; }
  echo "Probe namespace for this run: $PROBE_NS"

  # 3. RBAC allow + deny with a lab ServiceAccount, Role and RoleBinding. The check
  #    reads the review's status fields, not can-i's printed text: can-i prints "no"
  #    followed by any evaluation error, so an answer starting "no" is not a denial
  if kubectl create serviceaccount probe-sa -n "$PROBE_NS" &&
     kubectl apply -f - <<EOF
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-lister
  namespace: $PROBE_NS
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["list", "get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-lister-binding
  namespace: $PROBE_NS
subjects:
- kind: ServiceAccount
  name: probe-sa
  namespace: $PROBE_NS
roleRef:
  kind: Role
  name: pod-lister
  apiGroup: rbac.authorization.k8s.io
EOF
  then
    LIST=$(access_review list "$PROBE_NS")
    CREATE=$(access_review create "$PROBE_NS")
    if [ "$LIST" = 'allowed=true evaluationError=' ] &&
       [ "$CREATE" = 'allowed=false evaluationError=' ]; then
      echo "PASS: RBAC allows list and denies create for probe-sa, with no evaluation error"
    else
      echo "FAIL: list answered '$LIST' and create '$CREATE'; expected allowed=true and allowed=false, both with an empty evaluationError (an empty answer means the review request failed)"
      FAILED=$((FAILED + 1))
    fi
  else
    echo "FAIL: the RBAC setup failed, so RBAC was not tested"
    FAILED=$((FAILED + 1))
  fi

  # 4. Inventory, not a test: the webhook configurations registered now. A listing
  #    cannot show that a webhook was called; compare it with your pre-upgrade list
  kubectl get validatingwebhookconfiguration,mutatingwebhookconfiguration

  # 5. Negative Pod Security Admission test in the Restricted namespace. The Pod
  #    goes in as a server-side dry run: it passes through admission, Pod Security
  #    included, but is never stored, so it cannot run even if Restricted is not
  #    enforced. Only stderr is kept, and its Warning: lines never count as a pass
  PSA_ERR=$(kubectl create --dry-run=server -f - 2>&1 >/dev/null <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: psa-probe
  namespace: $PROBE_NS
spec:
  containers:
  - name: probe
    image: busybox
    command: ["sleep", "60"]
    securityContext:
      privileged: true
EOF
  )
  PSA_RC=$?
  PSA_REJECT=$(grep -v '^Warning: ' <<<"$PSA_ERR")
  PSA_EXPECTED='Error from server (Forbidden): error when creating "STDIN": pods "psa-probe" is forbidden: violates PodSecurity "restricted:'
  if [ "$PSA_RC" -eq 0 ]; then
    echo "FAIL: the request was admitted without a Restricted PSA rejection (dry run: nothing was stored)"
    FAILED=$((FAILED + 1))
  elif [ "$(grep -c . <<<"$PSA_REJECT")" -eq 1 ] && [[ "$PSA_REJECT" == "$PSA_EXPECTED"* ]]; then
    echo "PASS: Pod Security Admission enforcement rejected the privileged Pod"
  else
    echo "FAIL: the request failed for another reason, so Pod Security enforcement was not tested: $PSA_ERR"
    FAILED=$((FAILED + 1))
  fi

  # 6. kube-bench, pinned to release v0.16.0, whose job.yaml pins the image
  #    docker.io/aquasec/kube-bench:v0.16.0. The Job uses hostPID and hostPath
  #    volumes, which the Baseline and Restricted levels reject, so it gets its
  #    own namespace at the Privileged level. --json makes the report record the
  #    Kubernetes version kube-bench detected, the benchmark and the targets it ran.
  #    The Job's Pods use restartPolicy Never, so a failed attempt leaves its Pod
  #    and the Job starts a new one, maybe on another node: the report and the node
  #    name both come from the one Pod that Succeeded.
  if BENCH_NS=$(new_namespace upgrade-bench privileged); then
    if kubectl patch --local -f https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/job.yaml \
         --type=json -p '[{"op":"add","path":"/spec/template/spec/containers/0/args","value":["--json"]}]' -o yaml |
         kubectl create -n "$BENCH_NS" -f - &&
       kubectl wait -n "$BENCH_NS" --for=condition=Complete job/kube-bench --timeout=300s &&
       BENCH_POD=$(kubectl get pods -n "$BENCH_NS" -l batch.kubernetes.io/job-name=kube-bench \
         --field-selector=status.phase=Succeeded -o jsonpath='{.items[0].metadata.name}') &&
       BENCH_NODE=$(kubectl get pod -n "$BENCH_NS" "$BENCH_POD" -o jsonpath='{.spec.nodeName}') &&
       (set -C; kubectl logs -n "$BENCH_NS" "$BENCH_POD" > "kube-bench-$BENCH_NODE-$BENCH_NS.json"); then
      echo "kube-bench report from Pod $BENCH_POD on node $BENCH_NODE: kube-bench-$BENCH_NODE-$BENCH_NS.json"
      # The detected version, the benchmark and the targets (node_type) it ran
      grep -oE '"(detected_version|version|node_type)":"[^"]*"' "kube-bench-$BENCH_NODE-$BENCH_NS.json" | sort | uniq -c
      kubectl delete namespace "$BENCH_NS"
    else
      echo "INCOMPLETE: kube-bench did not complete; namespace $BENCH_NS kept for diagnosis: kubectl describe job kube-bench -n $BENCH_NS"
    fi
  else
    echo "INCOMPLETE: kube-bench skipped, because its namespace could not be created"
  fi

  # 7. Delete the probe namespace that step 2 created, by its exact generated name
  kubectl delete namespace "$PROBE_NS"
  if [ "$FAILED" -eq 0 ]; then
    echo "OK: the RBAC and Pod Security checks passed; review the kube-bench report next"
  else
    echo "FAIL: $FAILED probe check(s) failed; read the FAIL lines above"
  fi
}
upgrade_probe
```

The kube-bench step records the benchmark it ran on purpose, because kube-bench chooses its benchmark from a version table. As of 2026-11, its latest release, v0.16.0, ships a default `version_mapping` in its bundled `cfg/config.yaml` that maps Kubernetes versions only up to 1.34, and when a version is missing it walks back one minor at a time until it finds an entry. With that bundled configuration, a detected 1.36 or 1.37 runs `cis-1.12`, the benchmark mapped to 1.32 through 1.34 (a custom or edited `config.yaml` or controls directory can change both the mapping and the checks). Before you attribute any finding to the upgrade, write down the node the report came from and the report's `detected_version`, `version`, and `node_type` values. kube-bench picks its targets from the components it detects on that node, so two reports from different nodes can run different checks. For each new failure, also record its check ID (`test_number`), `actual_value`, and `reason`: when kube-bench cannot run a scored check it reports FAIL and records the error in `reason`, except that it can suppress a missing-config-file error when alternate audit output exists, leaving `reason` empty. Check the [release list](https://github.com/aquasecurity/kube-bench/releases) for a newer kube-bench before relying on that mapping. <!-- exam-version-literal: example 1.32 1.34 1.36 1.37 -->

The RBAC check should include both allowed and denied expectations. A single `can-i` result can be misleading if you ask only for a permission the user is supposed to have. For security validation, test a representative normal action and a representative forbidden action with a ServiceAccount you created in the lab, because an upgrade that accidentally broadens permissions can be more dangerous than one that blocks too much. The probe asks with a SelfSubjectAccessReview, the API that `kubectl auth can-i` calls, and reads the review's status fields instead of the printed answer: `can-i` prints `no` followed by any reason and any `evaluationError` the authorization check returned, so an answer that starts with `no` is not a verified denial. The RBAC step passes only when list returns `allowed=true` and create returns `allowed=false`, both with an empty `evaluationError`. It reports a failed setup, an evaluation error, or an empty answer, which means the review request failed, as a failure, never as a pass.

Admission validation should also include a negative test. Listing webhook configurations is an inventory: it shows what is registered, not that the API server called any webhook. The Pod Security Admission probe in a restricted namespace is the actual test. It sends the privileged Pod as a server-side dry run, which takes the request through the admission chain but never stores the Pod, so the probe cannot leave a privileged Pod running on a cluster where Restricted is not enforced. It passes only when, apart from `Warning:` lines, the one error the API server returns is Pod Security's enforcement rejection, `pods "psa-probe" is forbidden: violates PodSecurity "restricted:...`. It reports an admitted dry run (which does not by itself prove Restricted is disabled, because a mutating admission webhook runs before validating admission and could make the Pod compliant), or an error for any other reason, as a failure, because then Restricted enforcement against a privileged Pod was not observed. That includes the error the API server returns instead of calling a matching webhook that does not declare it is safe to call in dry run. Do not run destructive probes against production workloads, but do prove that the policy path still exists. A successful upgrade should preserve both the ability to run valid workloads and the ability to block invalid ones.

```bash
# Practice prompt (illustrative, not a published exam task):
# "Upgrade cluster to version that fixes CVE-2024-XXXX"

# 1. Research CVE (the task may provide the advisory)
# 2. Find fixed version, and the version every control-plane instance runs now
kubectl version
kubectl get pods -n kube-system -l component=kube-apiserver -o jsonpath='{range .items[*]}{.spec.nodeName}: {.spec.containers[0].image}{"\n"}{end}'

# 3. Plan upgrade
sudo kubeadm upgrade plan | grep -E "v1\.[0-9]+\.[0-9]+"

# 4. Execute upgrade to fixed version
```

Pause and predict: after upgrading from 1.36 to 1.37, you run kube-bench and see three new failed checks that did not appear before the upgrade. Before anything else, compare the two reports: the node each came from, `version`, `node_type`, the check IDs (`test_number`) and the `reason` of each new failure. With kube-bench v0.16.0's bundled default `version_mapping`, both 1.36 and 1.37 resolve to `cis-1.12`, but kube-bench loads its mapping and check definitions from the effective configuration files—editing `config.yaml` or the controls files at the same path can change the benchmark or check logic even when the binary release and flags (`--benchmark`, `--version`, `--config-dir`) stayed the same. A different node or target set can also explain new failures, and so can a check that kube-bench could not run, which a scored check reports as FAIL with the error in `reason`. Even when node, targets, and check IDs match and `reason` is empty, that does not isolate the cause: kube-bench can suppress a missing-config-file error when alternate audit output exists, leaving `reason` blank. Treat a node or control-plane change (such as a default or a flag that moved in 1.37) as a hypothesis, then compare the effective benchmark configuration (effective `version_mapping`, controls files, and flags) and the observed values (`actual_value` and live node settings) between runs, and map each finding to the benchmark guidance before deciding whether it is a real regression. <!-- exam-version-literal: example 1.36 1.37 -->

Managed Kubernetes changes the mechanics, not the security reasoning. EKS, GKE, and manual AKS upgrades can separate control-plane upgrades from node upgrades (AKS cluster autoupgrade upgrades both together and disallows control-plane-only upgrades), and each provider controls which versions are available at a given moment. You still need to identify the fixed version, understand provider maintenance windows, upgrade nodes or node images, validate policy behavior, and watch for add-on compatibility such as CNI, CSI, DNS, ingress, and admission webhooks.

```text
+-------------------------------------------------------------+
|              MANAGED K8S UPGRADE CONSIDERATIONS             |
+-------------------------------------------------------------+
|                                                             |
|  EKS (AWS):                                                 |
|  - Control plane upgraded separately from nodes             |
|  - Prep guide advises matching managed/Fargate minors first |
|    (recommended for self-managed/hybrid); up to 3 minors    |
|    of managed/Fargate kubelet skew is supported             |
|  - Managed node group update runs when you start it         |
|  - eksctl upgrade cluster                                   |
|                                                             |
|  GKE (GCP):                                                 |
|  - Auto-upgrades by default; release channels pick versions |
|  - Maintenance windows and exclusions set the timing        |
|  - gcloud container clusters upgrade                        |
|                                                             |
|  AKS (Azure):                                               |
|  - Cluster autoupgrade upgrades control plane and node      |
|    pools together (disallows control-plane-only upgrades)   |
|  - Node image upgrades separate from control plane upgrade  |
|  - az aks upgrade                                           |
|                                                             |
|  Security note:                                             |
|  A provider can offer an upstream release later than        |
|  upstream ships it, so check its version calendar           |
|                                                             |
+-------------------------------------------------------------+
```

In managed clusters, the common security mistake is assuming the provider upgraded everything that matters. The provider usually owns the hosted control plane, but you still own workloads, policy configuration, add-ons, node pools, admission webhooks, and many identity bindings. A secure managed upgrade plan therefore includes both provider commands and cluster-level verification, because the shared-responsibility line does not disappear during a CVE response.

Managed upgrade timing should be compared with the advisory's exposure window. A provider can make a new upstream release or patch available later than upstream ships it; AKS, for example, publishes a calendar with separate upstream-release, preview and GA dates for each minor. Your job is to know the provider's published version calendar, apply compensating controls if the fixed control-plane build is not yet available, and avoid promising that an upstream fixed version is installed before the provider actually offers it.

Node image upgrades in managed services are easy to overlook because they may use a separate command, pool operation, or auto-upgrade channel. A control-plane version banner can look reassuring while old nodes still carry vulnerable kubelets, container runtimes, or operating-system packages. Post-upgrade validation should therefore include node image versions, kubelet versions, daemonset health, CNI status, DNS behavior, and workload admission, not merely the provider console's control-plane status.

## Patterns & Anti-Patterns

Good upgrade practice is repeatable because a security response should not depend on whoever happens to be on call. The patterns below are written as operating habits rather than slogans. Each one creates evidence that another engineer can inspect, and each anti-pattern names the tempting shortcut that usually causes the failure.

| Pattern | When to use it | Why it works | Scaling consideration |
|---|---|---|---|
| Advisory-to-target mapping | Any CVE-driven upgrade | It connects affected and fixed versions to an exact release. | Keep the mapping in the change record for audit review. |
| Rehearsed kubeadm runbook | Self-managed clusters | It turns production maintenance into a known sequence. | Refresh it for each minor version because removals accumulate. |
| Version-skew board | Multi-node or multi-admin upgrades | It shows which temporary states are legal. | Update after each control-plane and node pool step. |
| Post-upgrade security probe set | Every upgrade | It verifies RBAC, admission, policy, and benchmark behavior. | Automate probes, but keep human review for surprising deltas. |

| Anti-pattern | What goes wrong | Better alternative |
|---|---|---|
| Upgrading to the newest visible package | The package may not be the fixed or supported target you intended. | Choose the target from advisories, release notes, and skew policy. |
| Treating node upgrades as optional | Kubelets and node images can retain vulnerable behavior. | Plan node pool upgrades and verify every kubelet version. |
| Ignoring deprecated API traffic | Removed APIs can break controllers during or after the upgrade. | Check manifests and API server metrics before the maintenance. |
| Trusting one green dashboard | Health checks can miss weakened authorization or admission behavior. | Run explicit security probes after the upgrade. |

These patterns add a small amount of ceremony, but the ceremony pays for itself when a patch is urgent. A short runbook, a version-skew board, and a validation checklist are much cheaper than improvising under a public advisory. The anti-patterns are attractive because they save minutes at the beginning; they often cost hours when the cluster enters an unsupported state or returns with a weaker security posture.

## Decision Framework

Use the following framework when a Kubernetes upgrade is security-driven. Start with the advisory, not with the package manager. Identify the affected component, affected versions, fixed versions, exploit conditions, and whether your current minor is still supported. Then decide whether a same-minor patch, one-step minor upgrade, or provider-controlled upgrade path is the smallest responsible change that lands on a fixed version.

```text
+-------------------------------------------------------------+
|              SECURITY UPGRADE DECISION FLOW                 |
+-------------------------------------------------------------+
|  1. Does the advisory affect a component you run?           |
|     +-- No: document why, then monitor.                     |
|     +-- Yes: continue.                                      |
|                                                             |
|  2. Is your current minor still supported?                  |
|     +-- Yes: prefer the fixed patch in the same minor.      |
|     +-- No: plan a supported minor upgrade path.            |
|                                                             |
|  3. Is exploitation reachable in your environment?          |
|     +-- Yes: shorten approval and maintenance windows.      |
|     +-- No: apply mitigations, but still schedule patching. |
|                                                             |
|  4. Are deprecations, add-ons, and skew clean?              |
|     +-- Yes: execute runbook and validate.                  |
|     +-- No: fix blockers or create a staged upgrade.        |
+-------------------------------------------------------------+
```

The framework deliberately separates urgency from recklessness. A reachable critical vulnerability can justify emergency change approval, but it does not justify skipping backup, version-skew checks, or post-upgrade security validation. Conversely, a low-exploitability advisory may allow a normal maintenance window, but it still requires a target version and an owner because unsupported clusters do not become safer by waiting.

For self-managed kubeadm clusters, the decision often turns on whether you can safely move control-plane components and nodes within the required window. For managed clusters, the decision turns on provider version availability, maintenance windows, node pool behavior, and add-on compatibility. In both cases, the final decision should be written as an operational sentence: "upgrade cluster X from version A to fixed version B by date C, using mitigations D until completion, and validate with checks E."

## Did You Know?

- **Kubernetes patch support follows recent minor releases.** The project keeps release branches for the newest three minors, and each minor from 1.19 onward gets approximately one year of patch support. The exact dates move with the release calendar, so security planning should reference the official releases and patch-release pages rather than a copied wiki table. <!-- exam-version-literal: historical 1.19 -->

- **A same-minor patch can be a security upgrade.** Moving from 1.36.1 to 1.36.4 may close a CVE with less behavioral change than jumping directly to a new minor release. <!-- exam-version-literal: example 1.36 -->

- **The old package repositories are frozen.** `apt.kubernetes.io` and `yum.kubernetes.io` were frozen on 2023-09-13. `pkgs.k8s.io` serves one repository per minor, starting with v1.24.0, so every minor upgrade on a package-managed node starts with a repository change. <!-- exam-version-literal: historical 1.24 -->

- **Version skew policy is a security control.** Unsupported component combinations make it harder to know whether a fix is actually protecting the path you care about.

- **Managed clusters still need node and add-on work.** A hosted control-plane patch does not automatically update every kubelet, node image, CNI, CSI driver, or admission webhook.

## Common Mistakes

Security upgrade failures usually come from missing evidence rather than missing commands. The command sequence is easy to memorize, but the decision around it requires proof that the cluster is affected, the target is fixed, and the resulting system still enforces the same controls.

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Skipping versions without checking support policy | Teams confuse urgency with permission to ignore tested upgrade paths. | Upgrade one minor at a time; kubeadm does not support skipping a minor. |
| Leaving the package repository on the old minor | `pkgs.k8s.io` has one repository per minor, so `apt` simply shows no target packages. | Change the minor in the repository line on every node before installing kubeadm. |
| Carrying removed features into the upgrade | Removals such as `gitRepo` volumes, static Pod Secret references, or removed feature gates look harmless on the old version. | Read the Urgent Upgrade Notes of every minor you cross and run a removal scan first. |
| Upgrading workers before the control plane | Node automation runs independently from the control-plane maintenance. | Upgrade the API server first, then controllers, then kubelets within skew policy. |
| Not checking deprecations before the change | Operators focus on the CVE and forget workload API compatibility. | Review release notes, scan manifests, and inspect deprecated API metrics. |
| Taking no etcd backup before kubeadm apply | The cluster looks healthy, so the backup feels like delay. | Capture and test an etcd snapshot before changing self-managed control planes. |
| Running unsupported versions in non-production | Development clusters are treated as disposable even when they hold credentials. | Keep all connected environments inside the supported patch window. |
| Trusting benchmark failures without triage | New benchmark versions can add or reinterpret checks, and two runs can check different nodes, targets, or effective configs. | Compare the benchmark, effective configuration, node, targets, check IDs, observed values, and execution errors of both reports, then classify each finding. |
| Assuming managed service upgrades finish the job | Provider-owned and customer-owned responsibilities blur during incidents. | Verify node pools, add-ons, workloads, policies, and identity bindings separately. |

## Learner check

> Version skew is the formal boundary around this compatibility work. The API server should be the newest Kubernetes component in the cluster; controller-manager and scheduler follow tightly; kubelets may lag within the documented policy, but they must not lead the API server.

Before you continue, explain why a kubelet at 1.34 can remain legal on an API server at 1.37 while a controller-manager at 1.35 cannot, and why that legal 1.34 kubelet is still a security finding. A strong answer names the separate skew rules for kubelets versus control-plane components, cites the three-minor kubelet allowance for kubelet 1.25+, and notes that 1.34 is past its end of life. <!-- exam-version-literal: example 1.25 1.34 1.35 1.37 -->

## Quiz

<details><summary>Question 1: Your security team receives a CVE advisory for a container escape vulnerability affecting Kubernetes 1.35 through 1.36.3. Production runs 1.36.1, and the advisory says the fix is in 1.36.4 and 1.37.0. What do you recommend during a short change freeze?</summary> <!-- exam-version-literal: example 1.35 1.36 1.37 -->
Recommend an emergency same-minor patch to 1.36.4 if the organization can approve it, because it reaches a fixed version with less behavioral change than a minor upgrade. The change freeze should not be treated as absolute when the advisory describes a reachable container escape. Interim mitigations such as restricted Pod Security Admission, seccomp, AppArmor, tighter RBAC, and disabling privileged workloads can reduce exposure, but they do not replace the patched binary. A move to 1.37 may be reasonable later, after the 1.37 removal scan and a rehearsal, but the smallest secure target is the fixed 1.36 patch. <!-- exam-version-literal: example 1.36 1.37 -->
</details>

<details><summary>Question 2: After an upgrade, every kube-apiserver Pod image is at 1.37 (so <code>kubectl version</code> reports a 1.37 server whichever instance answers), and <code>kubectl get nodes</code> shows one worker kubelet still at 1.34. The cluster appears healthy. What do you check before calling the upgrade complete?</summary> <!-- exam-version-literal: example 1.34 1.37 -->

First check the Kubernetes version-skew policy: for a 1.37 API server the kubelet is supported at 1.37, 1.36, 1.35, and 1.34, so this kubelet is skew-legal. That holds because every API server instance is at 1.37; if one HA instance were still at 1.36, the range would narrow to 1.36, 1.35, and 1.34, which still includes this kubelet. `kubectl get nodes` gives you the kubelet versions only, so the API server versions have to come from the kube-apiserver Pod images, because `kubectl version` shows only the instance that answered. That is not the end of the analysis. 1.34 reached end of life on 2026-10-27, so the kubelet receives no further security patches, and it may also lack fixes included in the target upgrade. A kubelet three minors behind must also be upgraded before the control plane can move again. Verify the node pool package state, node image, runtime updates, and workload placement on that node. The upgrade is not complete until every intended kubelet version is accounted for and the security objective is satisfied. <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 -->

</details>

<details><summary>Question 3: A colleague wants to run <code>kubeadm upgrade apply v1.37.x</code> immediately because <code>kubeadm upgrade plan</code> shows it as available. Which security-critical steps are missing?</summary> <!-- exam-version-literal: example 1.37 -->

They are missing the evidence that makes the upgrade defensible: advisory-to-target mapping, etcd backup, deprecated API review, a removal scan for the 1.36 and 1.37 Urgent Upgrade Notes, version-skew plan, and post-upgrade validation. `kubeadm upgrade plan` proves that kubeadm can see an upgrade path, but it does not prove that the target fixes the CVE that triggered the change. The team also needs to plan the `pkgs.k8s.io` repository change and the kubelet and kubectl package updates on every node, because a control-plane upgrade alone can leave vulnerable nodes behind. After the apply step, RBAC, admission, NetworkPolicy, and benchmark checks should prove that the cluster is still enforcing security controls. <!-- exam-version-literal: example 1.36 1.37 -->

</details>

<details><summary>Question 4: Development runs 1.34 while staging and production run 1.36. The organization targets 1.37 next, and the developers argue that an unsupported development cluster is acceptable. How do you evaluate that risk?</summary> <!-- exam-version-literal: example 1.34 1.36 1.37 -->
An unsupported development cluster is still a security problem if it connects to registries, CI systems, cloud accounts, identity providers, or production-like data. Attackers often benefit from weaker adjacent environments because those environments hold credentials and deployment paths. 1.34 is past its end of life, so no fixed patch will ever be built for it, and kubeadm cannot jump it straight to 1.37: it needs 1.34 to 1.35, 1.35 to 1.36, and 1.36 to 1.37, one minor at a time. The better strategy is to start that path now, use development as the rehearsal environment, then move staging and production with the lessons learned. Treating development as disposable is only safe when it is truly isolated, and most real development clusters are not. <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 -->
</details>

<details><summary>Question 5: After moving from 1.36 to 1.37, kube-bench reports three new failed checks, but no manifest changed. How do you diagnose the result?</summary> <!-- exam-version-literal: example 1.36 1.37 -->

Compare the benchmark version, benchmark target profile, and Kubernetes target version before assuming the upgrade introduced a regression. Read them from the reports: kube-bench's JSON output records `detected_version` and the benchmark `version` it ran. With kube-bench v0.16.0's bundled default `version_mapping`, both 1.36 and 1.37 resolve to `cis-1.12`, because that table ends at 1.34 and the lookup walks back to the nearest entry (custom or edited `config.yaml` or controls files can override that mapping or alter checks under the same benchmark version). Next, check that both reports come from the same node and ran the same targets (`node_type`) and check IDs (`test_number`), and read the `reason` of each new failure, because kube-bench reports a scored check it could not run as FAIL and puts the error there (though it can suppress a missing-config-file error when alternate audit output exists, leaving `reason` empty). Even if both reports show the same benchmark from the same kube-bench release and flags, on the same node and targets, with no recorded error, treat a node or control-plane change as a hypothesis rather than a proven cause: compare the effective benchmark configuration (effective `version_mapping` and controls files) and the observed values (`actual_value`) between runs, and inspect the actual control referenced by each finding, such as API server flags, kubelet configuration, or file permissions. If the release or the benchmark differs, a new failed check may reflect a new recommendation or a stricter interpretation rather than a changed control-plane flag. Fix true regressions, document accepted exceptions, and avoid rollback unless the finding maps to a serious operational or security failure. <!-- exam-version-literal: example 1.34 1.36 1.37 -->

</details>

<details><summary>Question 6: Your managed cluster provider patched the hosted control plane, but node pools remain on the previous minor version and the CNI add-on is behind. What is your completion decision?</summary>
Do not call the security upgrade complete just because the hosted control plane moved. Managed services split responsibility, so the provider may own the API server while you still own node pools, add-ons, workload policy, and validation. Check the provider version policy, schedule node pool upgrades, review add-on compatibility, and run the same RBAC, admission, NetworkPolicy, and workload checks you would run on a self-managed cluster. The completion decision should be based on the full attack surface, not one provider status line.
</details>

<details><summary>Question 7: On a 1.36 kubeadm node you run <code>sudo apt-get install -y kubeadm='1.37.x-*'</code> with the right patch number, and apt reports that the version is not found, although 1.37 was released months ago. What is the most likely cause, and how do you fix it?</summary> <!-- exam-version-literal: example 1.36 1.37 -->

The node's package repository still points at the 1.36 repository. `pkgs.k8s.io` has a dedicated repository for each minor version, so a `.../core:/stable:/v1.36/deb/` line can only offer 1.36 packages. Change the minor in `/etc/apt/sources.list.d/kubernetes.list` to `v1.37`, run `apt update`, and confirm the target with `apt-cache madison kubeadm` before you unhold, install, and hold kubeadm again. If the node still uses the legacy `apt.kubernetes.io` repository, it must migrate to `pkgs.k8s.io` first, because the legacy repositories were frozen on 2023-09-13. <!-- exam-version-literal: example 1.36 -->

</details>

<details><summary>Question 8: Your pre-upgrade scan for a 1.36 to 1.37 upgrade finds a static Pod manifest on a control-plane node that reads a password with <code>envFrom: - secretRef:</code>, and a Deployment that still mounts a <code>gitRepo</code> volume. What happens to each after the upgrade, and what do you change first?</summary> <!-- exam-version-literal: example 1.36 1.37 -->

The `gitRepo` volume already fails on 1.36, because 1.36 disabled the plugin with no option to turn it back on, so that Deployment needs fixing before any further work: clone the repository with an init container into an `emptyDir`. The static Pod reference is the 1.37 blocker. Static Pods can no longer reference API objects such as Secrets or ConfigMaps, and 1.37 removed the `PreventStaticPodAPIReferences` feature gate that allowed an opt-out. Move the value into a file on the node, readable only by the component that needs it, and reference that file from the manifest before you upgrade the kubelet. Both changes are security work delivered as breaking changes: the 1.36 release post says `gitRepo` could let an attacker run code as root on the node, and the 1.37 release post describes static Pod references as a bug that let static Pods read API objects they were never meant to read. <!-- exam-version-literal: example 1.36 1.37 -->

</details>

## Hands-On Exercise

Exercise scenario: you are preparing a security-focused Kubernetes upgrade rehearsal in a lab cluster. The goal is not to perform a real control-plane upgrade from this page, because lab environments vary. The goal is to practice the evidence collection, compatibility checks, and post-upgrade validation that make a real upgrade safe enough to execute under pressure.

Start by creating an isolated namespace so the rehearsal does not interfere with existing workloads. You will deploy a small workload with explicit security context settings, capture its state, inspect cluster and node versions, check for deprecated API clues, and then run the same security probes you would run after a real upgrade. Keep the outputs together, because the value of the exercise is the comparison between pre-change intent and post-change behavior.

- [ ] Evaluate a simulated CVE advisory and select a fixed patch target on the 1.36 to 1.37 path for the rehearsal notes. <!-- exam-version-literal: example 1.36 1.37 -->
- [ ] Audit cluster nodes, control-plane images, kubelet versions, workload API evidence, and 1.36/1.37 removal-scan results before the change. <!-- exam-version-literal: example 1.36 -->
- [ ] Implement a kubeadm-style preflight record with backup, target version, package repository change, and version-skew assumptions.
- [ ] Diagnose post-upgrade RBAC, admission, NetworkPolicy, and benchmark evidence for regressions.
- [ ] Design a short managed Kubernetes completion note that separates provider work from cluster-owner work.

<details><summary>Solution guide for task 1</summary>
Write one sentence that names the affected version, fixed version, and urgency. A good answer looks like this: "Cluster 1.36.1 is affected by the simulated advisory, 1.36.4 and 1.37.0 are fixed, and the rehearsal will target the smallest fixed version, 1.36.4, unless the support window requires moving to 1.37." The important part is that the target comes from the advisory, not from guessing the newest visible package. <!-- exam-version-literal: example 1.36 1.37 -->
</details>

First, create an isolated namespace for the rehearsal. The namespace gives every later command a small, reversible target, which makes the exercise safe to repeat. The API server generates its name (`generateName`), so this run can never pick up a namespace left over from another run, even one with the same label. The block also creates a private run directory for this rehearsal's evidence files and records the namespace name and UID there; the cleanup at the end deletes only a namespace that still has that name and UID.

```bash
RUN_DIR=$(mktemp -d) &&
NS=$(kubectl create -o jsonpath='{.metadata.name}' -f - <<'EOF'
apiVersion: v1
kind: Namespace
metadata:
  generateName: upgrade-test-
  labels:
    kubedojo.io/rehearsal: cks-2-4
EOF
) &&
NS_UID=$(kubectl get namespace "$NS" -o jsonpath='{.metadata.uid}') &&
printf 'NS=%s\nNS_UID=%s\nRUN_DIR=%s\n' "$NS" "$NS_UID" "$RUN_DIR" | tee "$RUN_DIR/run-record" ||
echo "STOP: the rehearsal namespace was not created and recorded; do not run the later steps"
```

Every later block uses `$NS` and `$RUN_DIR`, so run them in the same shell. If you open a new shell, restore the three values first with `source <run-dir>/run-record`, using the run directory the block printed. Write the values into your rehearsal notes too.

Next, deploy a test workload configured with strict security contexts. This pod meets the Pod Security Standards Restricted profile (non-root, no privilege escalation, all capabilities dropped, `RuntimeDefault` seccomp), so it also runs in a namespace that enforces `restricted`. It lets you verify that settings such as `runAsNonRoot` and `readOnlyRootFilesystem` remain present and visible after an upgrade or simulated validation pass.

```bash
cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: security-test
  namespace: $NS
  labels:
    app: security-test
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox
    command: ["sleep", "3600"]
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop: ["ALL"]
EOF
kubectl wait --for=condition=Ready pod/security-test -n "$NS" --timeout=120s
```

If the wait times out, stop and inspect the Pod with `kubectl describe pod security-test -n "$NS"` before you continue; every later check assumes this Pod is running.

Before initiating any upgrade, capture the current state of the workload. If a later validation step fails, this file gives you a concrete comparison point instead of relying on memory.

```bash
echo "=== Pre-Upgrade State Capture ==="
kubectl get all -n "$NS" -o yaml > "$RUN_DIR/pre-upgrade-backup.yaml" &&
  echo "Backup saved to $RUN_DIR/pre-upgrade-backup.yaml" ||
  echo "INCOMPLETE: state capture failed; no backup to compare against"
```

Audit the current versions of your cluster components. You need to know exactly what versions are running to determine whether they are vulnerable to known CVEs and whether the target upgrade path is legal.

```bash
echo "=== Current Versions ==="
# Client version, and the server version of the one API server that answered
kubectl version

echo "=== API Server Instances ==="
# Every kube-apiserver Pod and its image: this is what shows a mixed HA fleet
kubectl get pods -n kube-system -l component=kube-apiserver -o jsonpath='{range .items[*]}{.spec.nodeName}: {.spec.containers[0].image}{"\n"}{end}'

echo "=== Node Versions ==="
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}: {.status.nodeInfo.kubeletVersion}{"\n"}{end}'
```

Deprecated APIs are a major source of failed upgrades. Check two views: the API server's record of deprecated API requests, and the API version of the objects in this small rehearsal.

```bash
echo "=== Checking Deprecated APIs ==="
# Each kube-apiserver process keeps its own gauge, and this read reaches one of them.
APISERVERS=$(kubectl get pods -n kube-system -l component=kube-apiserver -o name | wc -l)
if METRICS=$(kubectl get --raw /metrics); then
  # Sample lines only; the HELP and TYPE lines are metadata
  grep '^apiserver_requested_deprecated_apis{' <<<"$METRICS" ||
    echo "No deprecated API requests recorded by this API server since it started"
  if [ "$APISERVERS" -ne 1 ]; then
    echo "INCOMPLETE: $APISERVERS kube-apiserver Pods found; this read covers one instance, so read every instance before reporting none"
  fi
else
  echo "INCOMPLETE: could not read /metrics, so this check proves nothing"
fi
# Object view: the API version of our own rehearsal object
kubectl get pod security-test -n "$NS" -o yaml | grep "apiVersion"
```

The metric only covers requests that reached the API server you read since it last started. A controller that calls a deprecated API once a day may not appear yet, which is why the earlier checklist also reads manifests and release notes. The metric also names the API, never the caller. If your lab cluster has audit logging enabled, find the caller in the audit events that carry the `"k8s.io/deprecated":"true"` annotation.

Pause and decide: if you find a deprecated API in use during a rehearsal, fix it before the production upgrade rather than treating the warning as a post-upgrade cleanup item. The warning means a future API server may reject the object, and production maintenance is the wrong time to learn the replacement schema.

Next, run the removal scan for the 1.36 and 1.37 releases. These commands only read state, so they are safe on any lab cluster. Each check prints a "none" line only after its read succeeded, and prints `INCOMPLETE` when the read failed or a source was not scanned. The static Pod check never prints "none": its grep is only a screen, so for each node it prints the hits, if any, and a `REVIEW` line naming the files you must read by hand. The scan is complete only when it prints no `INCOMPLETE` line and you have reviewed every file a `REVIEW` line names against the field list after the pre-upgrade checklist. You want the "none" lines for the `gitRepo` and `externalIPs` checks, reviewed static Pod files with no listed field, and `cgroup2fs` for every node in the last check. <!-- exam-version-literal: example 1.36 1.37 -->

```bash
echo "=== Checking 1.36/1.37 Upgrade Blockers ==="
# gitRepo volumes (disabled from 1.36) in the listed workload kinds
if WORKLOADS=$(kubectl get pods,deployments,statefulsets,daemonsets,jobs,cronjobs -A -o yaml); then
  grep -n "gitRepo:" <<<"$WORKLOADS" || echo "No gitRepo volumes found in these kinds"
else
  echo "INCOMPLETE: could not list workloads"
fi

# Services that set the deprecated .spec.externalIPs field
if EXTERNAL_IPS=$(kubectl get svc -A -o jsonpath='{range .items[?(@.spec.externalIPs)]}{.metadata.namespace}/{.metadata.name}{"\n"}{end}'); then
  if [ -n "$EXTERNAL_IPS" ]; then printf '%s\n' "$EXTERNAL_IPS"; else echo "No Service uses externalIPs"; fi
else
  echo "INCOMPLETE: could not list Services"
fi

# Static Pods that reference API objects (prohibited in 1.37), node by node.
# Read each kubelet's effective manifest source from the API (staticPodPath is a
# directory or one file; staticPodURL is a web source), then screen that path on
# the node and list its files for your review by hand. Matches kubelet's
# listConfig/extractFromDir behavior: a directly configured regular file (or link
# to one) is read directly even if dot-prefixed; a directory is enumerated one
# level deep for non-dot entries that stat to regular files (following symlinks,
# not recursing into subdirectories, not filtering by extension).
# kind lab: the node is a container with the node's name (use podman exec instead
# of docker exec if kind runs on podman). kubeadm lab: run the on-node block from
# the pre-upgrade checklist on each node.
PATTERN="(^|[[:space:]{,\"'])(serviceAccountName|serviceAccount|imagePullSecrets|resourceClaims|secretRef|secretKeyRef|secretName|nodePublishSecretRef|secret|configMapRef|configMapKeyRef|configMap|persistentVolumeClaim|ephemeral|csi|glusterfs|azureFile|serviceAccountToken|clusterTrustBundle|podCertificate)[\"']?[[:space:]]*:"
if NODES=$(kubectl get nodes -o jsonpath='{.items[*].metadata.name}'); then
  for node in $NODES; do
    if ! CONFIGZ=$(kubectl get --raw "/api/v1/nodes/$node/proxy/configz"); then
      echo "$node: INCOMPLETE: could not read the kubelet configuration"; continue
    fi
    if ! { IFS= read -r -d '' SP_URL && IFS= read -r -d '' SP_PATH; } < <(
      jq -js '
        if (length == 1) and ((.[0] | type) == "object") and ((.[0].kubeletconfig | type) == "object")
           and (.[0].kubeletconfig | ((has("staticPodPath") | not) or ((.staticPodPath | type) == "string" and (.staticPodPath | contains("\u0000") | not))))
           and (.[0].kubeletconfig | ((has("staticPodURL") | not) or ((.staticPodURL | type) == "string" and (.staticPodURL | contains("\u0000") | not))))
        then
          (.[0].kubeletconfig.staticPodURL // ""), "\u0000", (.[0].kubeletconfig.staticPodPath // ""), "\u0000"
        else
          error("invalid or missing kubeletconfig")
        end
      ' <<<"$CONFIGZ" 2>/dev/null
    ); then
      echo "$node: INCOMPLETE: could not parse .kubeletconfig.staticPodPath/.staticPodURL from configz (requires jq)"; continue
    fi
    if [ -n "$SP_URL" ]; then
      echo "$node: INCOMPLETE: staticPodURL $SP_URL is not scanned here; fetch and scan that manifest"
    fi
    if [ -z "$SP_PATH" ]; then
      echo "$node: no staticPodPath configured"; continue
    fi
    if ! docker exec -i "$node" bash -s -- "$node: " "$SP_PATH" "$PATTERN" <<'EOF'
PREFIX=$1
RAW_SP_PATH=$2
PATTERN=$3
INCOMPLETE=0
FILES=()

# Match kubelet NewSourceFile: strings.TrimRight(path, "/")
SP_PATH=$RAW_SP_PATH
while [[ "$SP_PATH" == */ ]]; do
  SP_PATH=${SP_PATH%/}
done

if [ -z "$SP_PATH" ] || ! stat -L -- "$SP_PATH" >/dev/null 2>&1; then
  echo "${PREFIX}INCOMPLETE: cannot stat $RAW_SP_PATH"
  exit 0
fi

if [ -f "$SP_PATH" ]; then
  if [ -r "$SP_PATH" ]; then
    FILES=("$SP_PATH")
  else
    echo "${PREFIX}INCOMPLETE: cannot read $SP_PATH"
    INCOMPLETE=1
  fi
elif [ -d "$SP_PATH" ]; then
  if [[ "/$SP_PATH/" == *"/../"* ]] ||
     [[ "$SP_PATH" == *'*'* || "$SP_PATH" == *'?'* || "$SP_PATH" == *'['* || "$SP_PATH" == *"\\"* ]]; then
    echo "${PREFIX}INCOMPLETE: $RAW_SP_PATH contains '..' or glob metacharacters (* ? [ \\); kubelet cleans paths and runs filepath.Glob, so verify the effective manifest source manually"
    exit 0
  fi
  if [ ! -r "$SP_PATH" ] || [ ! -x "$SP_PATH" ] || ! ls -A -- "${SP_PATH}/" >/dev/null 2>&1; then
    echo "${PREFIX}INCOMPLETE: cannot read directory $SP_PATH"
    exit 0
  fi
  shopt -s nullglob
  shopt -u dotglob
  for entry in "$SP_PATH"/[!.]*; do
    if ! stat -L -- "$entry" >/dev/null 2>&1; then
      echo "${PREFIX}INCOMPLETE: cannot stat $entry (broken link or unreadable target)"
      INCOMPLETE=1
    elif [ -f "$entry" ]; then
      if [ -r "$entry" ]; then
        FILES+=("$entry")
      else
        echo "${PREFIX}INCOMPLETE: cannot read $entry"
        INCOMPLETE=1
      fi
    fi
  done
else
  echo "${PREFIX}INCOMPLETE: $SP_PATH is neither a regular file nor a directory"
  exit 0
fi

if [ "${#FILES[@]}" -eq 0 ]; then
  if [ "$INCOMPLETE" -eq 0 ]; then
    echo "${PREFIX}no static Pod manifest files in $SP_PATH"
  fi
else
  rc=0
  HITS=$(grep -nHE -e "$PATTERN" -- "${FILES[@]}") || rc=$?
  case $rc in
    0) printf '%s\n' "$HITS" ;;
    1) echo "${PREFIX}no screen hits in $SP_PATH (a screen, not proof)" ;;
    *)
      [ -n "$HITS" ] && printf '%s\n' "$HITS"
      echo "${PREFIX}INCOMPLETE: grep could not read one or more files in $SP_PATH"
      ;;
  esac
  printf '%sREVIEW by hand against the field list:\n' "$PREFIX"
  printf '%s\n' "${FILES[@]}"
fi
EOF
    then
      echo "$node: INCOMPLETE: could not scan $SP_PATH on $node (not a kind node, or another provider)"
    fi
  done
else
  echo "INCOMPLETE: could not list nodes"
fi

# cgroup version of each node, read on that node (cgroup2fs means v2, tmpfs means v1).
# kind lab: kind names each node after its container, so take the node names from
# the cluster your kubectl context points at and run stat inside those containers
# (use podman exec instead of docker exec if kind runs on podman).
# kubeadm lab: run "stat -fc %T /sys/fs/cgroup/" in a shell on each node instead.
if NODES=$(kubectl get nodes -o jsonpath='{.items[*].metadata.name}'); then
  for node in $NODES; do
    printf '%s: ' "$node"
    docker exec "$node" stat -fc %T /sys/fs/cgroup/ ||
      echo "INCOMPLETE: no container named $node here (not a kind node, or another provider)"
  done
else
  echo "INCOMPLETE: could not list nodes"
fi
```

The static Pod pattern is the same screen as in the pre-upgrade checklist, built from the field list that follows it. It can miss a field that a text search cannot see, and it also matches comments and unrelated keys, so the `REVIEW` line, and your reading of each file it names, is the real check.

After the upgrade or simulated validation point, verify that Role-Based Access Control still behaves as expected. An upgrade should never silently widen permissions, and it should not unexpectedly remove permissions required by normal workloads.

```bash
echo "=== RBAC Verification ==="
# The check reads a SelfSubjectAccessReview's status fields, not can-i's printed
# text: can-i prints "no" followed by any evaluation error, so "no" is not a denial
access_review() {
  # $1 = verb on pods, $2 = namespace; asks as probe-sa and prints the status fields
  kubectl create --as="system:serviceaccount:$2:probe-sa" -f - \
    -o jsonpath='allowed={.status.allowed} evaluationError={.status.evaluationError}' <<EOF
apiVersion: authorization.k8s.io/v1
kind: SelfSubjectAccessReview
spec:
  resourceAttributes:
    namespace: $2
    verb: $1
    resource: pods
EOF
}
if kubectl create serviceaccount probe-sa -n "$NS" --dry-run=client -o yaml | kubectl apply -f - &&
   kubectl apply -f - <<EOF
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-lister
  namespace: $NS
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["list", "get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-lister-binding
  namespace: $NS
subjects:
- kind: ServiceAccount
  name: probe-sa
  namespace: $NS
roleRef:
  kind: Role
  name: pod-lister
  apiGroup: rbac.authorization.k8s.io
EOF
then
  LIST=$(access_review list "$NS")
  CREATE=$(access_review create "$NS")
  if [ "$LIST" = 'allowed=true evaluationError=' ] &&
     [ "$CREATE" = 'allowed=false evaluationError=' ]; then
    echo "PASS: RBAC allows list and denies create for probe-sa, with no evaluation error"
  else
    echo "FAIL: list answered '$LIST' and create '$CREATE'; expected allowed=true and allowed=false, both with an empty evaluationError (an empty answer means the review request failed)"
  fi
else
  echo "FAIL: the RBAC setup failed, so RBAC was not tested"
fi
```

Confirm that the security contexts applied to your workload are still present. This does not prove every runtime control is enforced, but it catches accidental manifest drift and gives you a starting point for admission and runtime policy checks.

```bash
echo "=== Security Context Verification ==="
kubectl get pod security-test -n "$NS" -o jsonpath='{.spec.securityContext}' && echo ""
kubectl get pod security-test -n "$NS" -o jsonpath='{.spec.containers[0].securityContext}' && echo ""
```

Ensure the pod remains in a running state and has not been blocked by a new admission controller, image policy, or node scheduling issue. If this simple pod cannot run, investigate before validating more complex workloads.

```bash
echo "=== Pod Status ==="
kubectl get pod security-test -n "$NS"
```

In a real scenario, you would run a security benchmarking tool such as kube-bench against your nodes to ensure the new components are configured securely. This lab keeps the command as an explicit reminder because benchmark execution depends on the lab environment. The post-upgrade probe earlier in this module shows a pinned kube-bench Job and how to record the node, detected version, benchmark, and targets of the one Pod that produced the report.

```bash
echo "=== Security Benchmark Check ==="
echo "On control plane, would run: ./kube-bench run --targets=master --json"
echo "On worker nodes, would run: ./kube-bench run --targets=node --json"
echo "Then record the kube-bench release, the node, and the detected_version, version and node_type fields of the report"
```

Verify that NetworkPolicy resources are still accepted by the API server and select the rehearsal pod. Remember that API acceptance is not the same as enforcement, so a real production validation should also test traffic behavior through the CNI.

```bash
echo "=== Testing NetworkPolicy Support ==="
EXPECTED_SELECTOR='{"matchLabels":{"app":"security-test"}}'
if kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: test-policy
  namespace: $NS
spec:
  podSelector:
    matchLabels:
      app: security-test
  policyTypes:
  - Ingress
  - Egress
EOF
then
  POD_SELECTOR=""
  MATCHED_POD=""
  if POD_SELECTOR=$(kubectl get networkpolicy test-policy -n "$NS" -o jsonpath='{.spec.podSelector}') &&
     MATCHED_POD=$(kubectl get pods -n "$NS" -l app=security-test --field-selector=metadata.name=security-test -o jsonpath='{.items[*].metadata.name}') &&
     [ "$POD_SELECTOR" = "$EXPECTED_SELECTOR" ] &&
     [ "$MATCHED_POD" = security-test ]; then
    echo "PASS: NetworkPolicy applied and its full stored podSelector matches pod/security-test (enforcement not tested)"
  else
    echo "FAIL: stored podSelector '$POD_SELECTOR' and matched pod '$MATCHED_POD'; expected '$EXPECTED_SELECTOR' matching pod/security-test"
  fi
else
  echo "FAIL: kubectl apply failed, so NetworkPolicy acceptance was not verified"
fi
```

Finally, clean up the testing environment. The cleanup removes the namespace this run created and the run directory, after you have copied what you need from it. It deletes the namespace only if the name recorded in the first step still belongs to the same object, matched by UID, so it never deletes a namespace this run did not create.

```bash
echo "=== Cleanup ==="
if [ -n "$NS" ] && [ -n "$NS_UID" ] &&
   [ "$(kubectl get namespace "$NS" -o jsonpath='{.metadata.uid}')" = "$NS_UID" ]; then
  kubectl delete namespace "$NS"
else
  echo "STOP: '$NS' is not the namespace this run created (missing, or a different UID); nothing deleted"
fi
# Remove this run's directory only if it is the one the first step recorded
[ -n "$RUN_DIR" ] && [ -f "$RUN_DIR/run-record" ] && rm -rf -- "$RUN_DIR"

echo ""
echo "=== Exercise Complete ==="
echo "Checks this rehearsal ran; compare each output above with its expected result:"
echo "1. Workload state capture"
echo "2. Version consistency, including every API server instance"
echo "3. Deprecated API requests and rehearsal object versions"
echo "4. 1.36/1.37 upgrade-blocker scan (gitRepo, externalIPs, static Pod screen and review, cgroup)"
echo "5. RBAC allow and deny (PASS or FAIL)"
echo "6. Security context fields present"
echo "7. NetworkPolicy accepted by the API server (PASS or FAIL; enforcement not tested)"
```

<details><summary>Solution guide for tasks 2 through 5</summary>

For the audit task, save the output of `kubectl version`, the kube-apiserver Pod images, node kubelet versions, control-plane image versions, the deprecated API check, and the removal scan, including every `INCOMPLETE` line as a source you did not scan and the result of your review of each static Pod file. For the preflight task, write the target version, the `pkgs.k8s.io` repository line each node needs for the target minor, backup location, expected temporary skew, and rollback trigger in one short note. For the diagnosis task, compare RBAC, security context, pod status, NetworkPolicy acceptance, and benchmark findings against the expected result. For the managed-cluster task, state which items the provider owns, which node and add-on work you own, and which checks prove the full cluster is actually patched.

</details>

Success criteria:

- [ ] The rehearsal namespace was created with a generated name, its name and UID were recorded in the run directory, and the pod became Ready.
- [ ] The pre-upgrade workload backup was written to `$RUN_DIR/pre-upgrade-backup.yaml`.
- [ ] Cluster, API server instance, and node versions were captured and reviewed against the simulated target.
- [ ] Deprecated API evidence was checked before the upgrade decision, for every API server instance, or recorded as incomplete.
- [ ] The 1.36/1.37 removal scan (gitRepo volumes, Service externalIPs, static Pod references from each kubelet's manifest source, node cgroup version) was run and its output recorded, with every `INCOMPLETE` line recorded as not scanned and every file a `REVIEW` line named read against the field list. <!-- exam-version-literal: example 1.36 -->
- [ ] The RBAC and NetworkPolicy checks printed PASS, and the security context, pod status, and benchmark placeholder checks were completed.
- [ ] The namespace this run created (same name and UID) and the run directory were cleaned up.

## Sources

- https://kubernetes.io/releases/
- https://kubernetes.io/releases/patch-releases/
- https://kubernetes.io/releases/version-skew-policy/
- https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
- https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/
- https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/change-package-repository/
- https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-upgrade/
- https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-config/
- https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-reconfigure/
- https://kubernetes.io/docs/reference/issues-security/security/
- https://kubernetes.io/docs/reference/issues-security/official-cve-feed/
- https://github.com/kubernetes/kubernetes/security/advisories
- https://github.com/kubernetes/kubernetes/tree/master/CHANGELOG
- https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md
- https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md
- https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md
- https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/
- https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/
- https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/
- https://kubernetes.io/blog/2026/04/22/breaking-changes-in-selinux-volume-labeling/
- https://kubernetes.io/docs/reference/storage/volume-types/
- https://kubernetes.io/docs/concepts/workloads/pods/static-pods/
- https://kubernetes.io/docs/concepts/architecture/cgroups/
- https://kubernetes.io/docs/concepts/services-networking/service/
- https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/
- https://kubernetes.io/docs/reference/using-api/deprecation-guide/
- https://kubernetes.io/docs/concepts/security/pod-security-admission/
- https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
- https://kubernetes.io/docs/setup/best-practices/certificates/
- https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/
- https://kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/
- https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/
- https://kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/
- https://kubernetes.io/docs/reference/node/node-status/
- https://kubernetes.io/docs/reference/node/kubelet-files/
- https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/
- https://kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/
- https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/
- https://kubernetes.io/docs/reference/deprecation-policy/
- https://kubernetes.io/docs/reference/instrumentation/metrics/
- https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/
- https://kubernetes.io/docs/reference/kubernetes-api/common-definitions/object-meta/
- https://kubernetes.io/docs/concepts/security/pod-security-standards/
- https://kubernetes.io/docs/concepts/workloads/controllers/job/
- https://manpages.debian.org/bookworm/apt/apt-get.8.en.html
- https://kubernetes.io/docs/reference/access-authn-authz/rbac/
- https://kubernetes.io/docs/concepts/services-networking/network-policies/
- https://kubernetes.io/docs/reference/kubernetes-api/networking/network-policy-v1/
- https://kubernetes.io/docs/reference/kubernetes-api/common-definitions/label-selector/
- https://github.com/aquasecurity/kube-bench
- https://github.com/aquasecurity/kube-bench/releases
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/job.yaml
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/cfg/config.yaml
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/cmd/common.go
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/check/controls.go
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/check/check.go
- https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.16.0/docs/flags-and-commands.md
- https://github.com/cncf/curriculum
- https://kubernetes.io/blog/2026/05/14/kubernetes-v1-36-deprecation-and-removal-of-service-externalips/
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubeconfig/kubeconfig.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-base/configz/configz.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/common.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/pod/util.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/cani.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go
- https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/
- https://kubernetes.io/docs/reference/access-authn-authz/authorization/
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/authorization/v1/types.go
- https://kubernetes.io/docs/reference/using-api/api-concepts/
- https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/
- https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/
- https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/response.go
- https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go
- https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/
- https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html
- https://docs.aws.amazon.com/eks/latest/userguide/update-cluster.html
- https://docs.aws.amazon.com/eks/latest/best-practices/cluster-upgrades.html
- https://docs.aws.amazon.com/eks/latest/userguide/update-managed-node-group.html
- https://cloud.google.com/kubernetes-engine/docs/concepts/release-channels
- https://cloud.google.com/kubernetes-engine/docs/concepts/maintenance-windows-and-exclusions
- https://cloud.google.com/kubernetes-engine/docs/how-to/upgrading-a-cluster
- https://learn.microsoft.com/en-us/azure/aks/supported-kubernetes-versions
- https://learn.microsoft.com/en-us/azure/aks/auto-upgrade-cluster
- https://learn.microsoft.com/en-us/azure/aks/upgrade-aks-cluster
- https://learn.microsoft.com/en-us/azure/aks/node-image-upgrade
- https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md

## Next Module

[Module 2.5: Restricting API Access](../module-2.5-restricting-api-access/) - Network and authentication restrictions for the API server.
