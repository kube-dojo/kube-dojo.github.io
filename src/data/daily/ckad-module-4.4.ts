/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.4 (SecurityContexts), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_4_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.4-securitycontext/';
export const CKAD_MODULE_4_4_PARENT_TITLE = 'Module 4.4: SecurityContexts';
export const CKAD_MODULE_4_4_LAB_ID = 'ckad-4.4-securitycontext';
export const CKAD_MODULE_4_4_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.4-securitycontext';

const SECURITY_CONTEXT_TASK = {
  title: 'Kubernetes Docs: Configure a Security Context for a Pod or Container',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
};
const POD_API_REFERENCE = {
  title: 'Kubernetes API Reference: Pod v1 (PodSecurityContext and SecurityContext)',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/',
};
const KERNEL_CONSTRAINTS = {
  title: 'Kubernetes Docs: Linux kernel security constraints for Pods and containers',
  url: 'https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/',
};
const VOLUMES = {
  title: 'Kubernetes Docs: Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/volumes/',
};
const SYSCTLS = {
  title: 'Kubernetes Docs: Using sysctls in a Kubernetes Cluster',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/',
};
const POD_SECURITY_STANDARDS = {
  title: 'Kubernetes Docs: Pod Security Standards',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
};
const POD_SECURITY_ADMISSION = {
  title: 'Kubernetes Docs: Pod Security Admission',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-admission/',
};
const KUBECTL_EXEC = {
  title: 'Kubernetes Docs: kubectl exec',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/',
};

export const CKAD_MODULE_4_4_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-4-levels',
    number: 1,
    title: 'Pod Level or Container Level',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A pod has two SecurityContext locations with different API types. spec.securityContext (PodSecurityContext) holds defaults for every container plus pod-only fields: fsGroup, fsGroupChangePolicy, supplementalGroups, supplementalGroupsPolicy, sysctls and seLinuxChangePolicy. containers[].securityContext (SecurityContext) holds per-process fields: allowPrivilegeEscalation, capabilities, privileged, readOnlyRootFilesystem and procMount. Some fields exist at both levels: runAsUser, runAsGroup, runAsNonRoot, seccompProfile, appArmorProfile and seLinuxOptions. When both levels set one, the container value wins for that container only; the other containers keep the pod default. A field at the wrong level does not exist in that type, so kubectl, with its default strict field validation, refuses it as an unknown field. hostUsers is a field of the pod spec itself, not of either SecurityContext. Almost none of these fields can change on an existing pod: fix a bare pod by re-creating it, or a Deployment by editing its template.',
    workedExample: {
      title: 'Pod default, one container override',
      language: 'yaml',
      code: [
        'spec:',
        '  securityContext:     # pod: defaults + pod-only fields',
        '    runAsUser: 1000',
        '    runAsGroup: 3000',
        '    fsGroup: 2000',
        '  containers:',
        '  - name: app          # runs as 1000 (inherits)',
        '  - name: sidecar      # runs as 2000 (overrides)',
        '    securityContext:',
        '      runAsUser: 2000',
      ].join('\n'),
      takeaway: 'Shared identity and volume group at pod level; privileges and exceptions at container level.',
    },
    checks: [
      {
        id: 'ckad-4-4-levels-q1',
        prompt: 'A manifest puts fsGroup: 2000 under containers[0].securityContext and is applied with kubectl. What happens?',
        options: [
          {
            id: 'a',
            label: 'The container gets group 2000 for its volumes.',
            correct: false,
            explanation: 'The container SecurityContext type has no fsGroup field, so nothing at that level can set it.',
          },
          {
            id: 'b',
            label: 'kubectl refuses it as an unknown field; fsGroup belongs under spec.securityContext.',
            correct: true,
            explanation: 'Correct. Strict field validation reports the unknown field instead of dropping it.',
          },
        ],
      },
    ],
    parentAnchor: 'securitycontext-levels',
    parentSectionTitle: 'SecurityContext Levels',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SECURITY_CONTEXT_TASK, POD_API_REFERENCE],
  },
  {
    id: 'ckad-4-4-run-as-non-root',
    number: 2,
    title: 'runAsNonRoot Is a Check, Not a UID',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'runAsNonRoot: true does not choose a user. It is an assertion the kubelet checks just before it creates each container. The kubelet first looks at the effective runAsUser: 0 fails with "container\'s runAsUser breaks non-root policy", and any other number passes without reading the image. Only when runAsUser is unset does it read the image user. An image with no user, or user 0, fails with "container has runAsNonRoot and image will run as root". An image whose user is a name, such as USER app, fails with "image has non-numeric user (app), cannot verify user is non-root". The API server admits all of these pods: the refusal shows on the container as state.waiting.reason CreateContainerConfigError, with the text in state.waiting.message and in a Warning event with reason Failed. The fix is a numeric non-zero runAsUser, usually with runAsGroup too: without it, containerd takes the group from the image\'s /etc/passwd entry for that UID, or 0 (root) when there is none.',
    workedExample: {
      title: 'Read the refusal from the status',
      language: 'bash',
      code: [
        'kubectl wait pod/root-refused --timeout=120s \\',
        "  --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError &&",
        "kubectl get pod root-refused -o jsonpath='{.status.containerStatuses[0].state.waiting.message}'",
        '# container has runAsNonRoot and image will run as root (pod: ..., container: app)',
      ].join('\n'),
      takeaway: 'Admission passed; the kubelet refused. Set a numeric non-zero runAsUser and re-create the pod.',
    },
    checks: [
      {
        id: 'ckad-4-4-run-as-non-root-q1',
        prompt: 'A pod sets runAsNonRoot: true and runAsUser: 1000, and its image declares USER root. Does the container start?',
        options: [
          {
            id: 'a',
            label: 'Yes. The explicit non-zero runAsUser passes the check, and the image user is never consulted.',
            correct: true,
            explanation: 'Correct. The kubelet reads the image user only when runAsUser is unset.',
          },
          {
            id: 'b',
            label: 'No. The kubelet refuses any image whose declared user is root.',
            correct: false,
            explanation: 'The effective runAsUser decides first; 1000 passes and the process runs as UID 1000.',
          },
        ],
      },
    ],
    parentAnchor: 'identity-groups-and-volume-ownership',
    parentSectionTitle: 'Identity, Groups, and Volume Ownership',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SECURITY_CONTEXT_TASK, POD_API_REFERENCE],
  },
  {
    id: 'ckad-4-4-fsgroup',
    number: 3,
    title: 'fsGroup and Volume Ownership',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'fsGroup is a pod-level group with two effects. Every container gets it as a supplementary group, and the kubelet changes supported volumes to match: the volume becomes group-owned by fsGroup, directories get the setgid bit so new files inherit that group, and the group gains read and write permission on writable volumes such as emptyDir, but only read permission on the always read-only configMap, secret, downwardAPI and projected volumes. hostPath and NFS volumes are never changed. For CSI volumes the kubelet applies it only when the driver\'s fsGroupPolicy allows, and a driver with the VOLUME_MOUNT_GROUP capability applies fsGroup itself at mount time. fsGroup never touches files baked into the image. fsGroupChangePolicy: OnRootMismatch skips the recursive change when the volume root already matches, which speeds up pods with large volumes; it does nothing for emptyDir, configMap or secret volumes. Supplementary groups can also come from the image: the default supplementalGroupsPolicy Merge adds /etc/group memberships for the UID, while Strict attaches only the groups the spec names.',
    workedExample: {
      title: 'What the container sees',
      language: 'bash',
      code: [
        '# pod: runAsUser 1000, runAsGroup 3000, fsGroup 2000, emptyDir at /data',
        'kubectl exec ids -- id &&',
        "  kubectl exec ids -- stat -c '%u %g %A %n' /data",
        '# uid=1000 gid=3000 groups=2000,3000',
        '# 0 2000 drwxrwsrwx /data',
      ].join('\n'),
      takeaway: 'The s in drwxrwsrwx is the setgid bit: new files in /data get group 2000, not the process group.',
    },
    checks: [
      {
        id: 'ckad-4-4-fsgroup-q1',
        prompt: 'A non-root process cannot write to a hostPath volume, and someone adds fsGroup to the pod. What changes?',
        options: [
          {
            id: 'a',
            label: 'The hostPath directory becomes group-owned by fsGroup and writable.',
            correct: false,
            explanation: 'The kubelet never changes ownership of hostPath volumes.',
          },
          {
            id: 'b',
            label: 'The process gains the group, but the hostPath ownership is unchanged, so the write still fails unless that group already has access.',
            correct: true,
            explanation: 'Correct. Fix the ownership on the node, or use a volume type that supports ownership management.',
          },
        ],
      },
    ],
    parentAnchor: 'identity-groups-and-volume-ownership',
    parentSectionTitle: 'Identity, Groups, and Volume Ownership',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SECURITY_CONTEXT_TASK, VOLUMES],
  },
  {
    id: 'ckad-4-4-read-only-root',
    number: 4,
    title: 'Read-Only Root, Named Writable Paths',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'readOnlyRootFilesystem: true makes the image filesystem immutable for the container process. Writes outside mounted volumes fail with Read-only file system, even for root, so an attacker or a bug cannot rewrite binaries, configuration or startup scripts. Applications still write temporary files, PID files, sockets and caches, so pair the setting with an emptyDir at each path the process really writes; emptyDir is created world-writable and lives as long as the pod. When one path fails, mount that path or send the output to stdout; do not turn the whole root writable again. Pick images built for this contract: an unprivileged NGINX image runs as UID 101, listens on 8080 and keeps its PID file and temporary paths under /tmp, so one emptyDir is enough, while the official image starts as root, listens on 80 and writes under /run and /var/cache/nginx. Prove the setting with a command in the container, not a log line.',
    workedExample: {
      title: 'One refused write, one accepted write',
      language: 'bash',
      code: [
        'if out=$(kubectl exec rofs -- touch /probe 2>&1); then',
        "  echo 'UNEXPECTED: root is writable' >&2; false",
        "elif ! grep -qF 'Read-only file system' <<<\"$out\"; then",
        '  echo "UNEXPECTED: other failure: $out" >&2; false',
        'else',
        '  echo "refused: $out" &&',
        "    kubectl exec rofs -- sh -c 'touch /tmp/probe && echo wrote /tmp/probe'",
        'fi',
        '# refused: touch: /probe: Read-only file system',
        '# wrote /tmp/probe',
      ].join('\n'),
      takeaway: 'Accept the failed write as proof only when its error says Read-only file system; keep the read-only root and add exactly the writable mounts the process needs.',
    },
    checks: [
      {
        id: 'ckad-4-4-read-only-root-q1',
        prompt: 'With readOnlyRootFilesystem: true, an app crashes writing /var/run/app.pid. What is the least-weakening fix?',
        options: [
          {
            id: 'a',
            label: 'Set readOnlyRootFilesystem: false for this container.',
            correct: false,
            explanation: 'That makes every path in the image writable to fix one directory.',
          },
          {
            id: 'b',
            label: 'Mount an emptyDir at the PID directory, or configure the app to write its PID file under an existing writable mount.',
            correct: true,
            explanation: 'Correct. The rest of the image stays immutable and the writable path is explicit.',
          },
        ],
      },
    ],
    parentAnchor: 'filesystems-writable-paths-and-read-only-roots',
    parentSectionTitle: 'Filesystems, Writable Paths, and Read-Only Roots',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SECURITY_CONTEXT_TASK, VOLUMES],
  },
  {
    id: 'ckad-4-4-capabilities',
    number: 5,
    title: 'Drop ALL, Add One, and Who Gets It',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Capabilities split root powers into named privileges such as NET_BIND_SERVICE and NET_ADMIN. A container that does not mention them gets the runtime default set; containerd gives fourteen, including CHOWN, SETUID and NET_RAW. drop: ["ALL"] then add the one you need makes the exception visible. The sharp edge: the configured sets apply to the container\'s first process before its command runs. A process running as UID 0 keeps them, so its effective set is exactly your list. A process running as a non-zero UID loses them when its command is executed, because Kubernetes sets no ambient capabilities; the added capability stays only in the bounding set, and allowPrivilegeEscalation: false also disables file capabilities. So for a non-root container, drop ALL still empties the bounding set, but add grants the process nothing. CapEff in /proc/1/status shows the effective set; all zeros means none.',
    workedExample: {
      title: 'Same capability list, different UID',
      language: 'text',
      code: [
        'container          uid   drop  add               CapEff            CapBnd',
        'root-default       0     -     -                 00000000a80425fb  00000000a80425fb',
        'root-net-bind      0     ALL   NET_BIND_SERVICE  0000000000000400  0000000000000400',
        'nonroot-net-bind   1000  ALL   NET_BIND_SERVICE  0000000000000000  0000000000000400',
      ].join('\n'),
      takeaway: 'An added capability is effective only for a UID 0 process; check CapEff, not the manifest.',
    },
    checks: [
      {
        id: 'ckad-4-4-capabilities-q1',
        prompt: 'A container runs as UID 1000 with drop ALL and add NET_ADMIN. Can its process change routes?',
        options: [
          {
            id: 'a',
            label: 'Yes, NET_ADMIN was added for the container.',
            correct: false,
            explanation: 'Without ambient capabilities, a non-root process loses the added capability when its command runs.',
          },
          {
            id: 'b',
            label: 'No. NET_ADMIN is only in the bounding set; the process effective set is empty.',
            correct: true,
            explanation: 'Correct. Run that process as UID 0 with drop ALL plus NET_ADMIN, or move the operation elsewhere.',
          },
        ],
      },
    ],
    parentAnchor: 'capabilities-and-privilege-boundaries',
    parentSectionTitle: 'Capabilities and Privilege Boundaries',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SECURITY_CONTEXT_TASK, KERNEL_CONSTRAINTS],
  },
  {
    id: 'ckad-4-4-low-ports',
    number: 6,
    title: 'Port 80 Without Root',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Binding a port below net.ipv4.ip_unprivileged_port_start (1024 by kernel default) needs CAP_NET_BIND_SERVICE. That sysctl lives in the pod network namespace, and containerd 2.x sets it to 0 in every pod without host networking unless the pod sets it itself, so on such nodes any process may bind port 80 with no capability. The kind v0.33.0 node image ships containerd v2.3.4 without overriding that default. Other runtimes may keep 1024, and the manifest should not depend on a runtime default nobody documented for your cluster. Least-privilege choices, best first: listen on a high port such as 8080 and let a Service expose port 80; set net.ipv4.ip_unprivileged_port_start in spec.securityContext.sysctls, which the kubelet treats as a safe sysctl; or run that process as UID 0 with drop ALL and add NET_BIND_SERVICE, which baseline allows but restricted refuses unless the pod sets hostUsers: false. privileged: true is never the answer for a port.',
    workedExample: {
      title: 'Read the sysctl the pod got',
      language: 'bash',
      code: [
        'kubectl exec caps -c nonroot-net-bind -- cat /proc/sys/net/ipv4/ip_unprivileged_port_start',
        '# 0   (containerd 2.x default: any process may bind any port)',
      ].join('\n'),
      takeaway: 'On kind with containerd 2.x, low ports work because of the sysctl, not because of NET_BIND_SERVICE.',
    },
    checks: [
      {
        id: 'ckad-4-4-low-ports-q1',
        prompt: 'A restricted namespace must run a web server reachable on port 80. Which design needs no capability and no exception?',
        options: [
          {
            id: 'a',
            label: 'Container listens on 8080; a Service maps port 80 to targetPort 8080.',
            correct: true,
            explanation: 'Correct. The kernel never sees a low-port bind, and the pod meets restricted as written.',
          },
          {
            id: 'b',
            label: 'Run as UID 0 with drop ALL and add NET_BIND_SERVICE.',
            correct: false,
            explanation: 'restricted refuses runAsUser 0 and requires runAsNonRoot unless the pod uses a user namespace.',
          },
        ],
      },
    ],
    parentAnchor: 'capabilities-and-privilege-boundaries',
    parentSectionTitle: 'Capabilities and Privilege Boundaries',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [SYSCTLS, KERNEL_CONSTRAINTS],
  },
  {
    id: 'ckad-4-4-restricted',
    number: 7,
    title: 'Passing the restricted Profile',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A namespace labelled pod-security.kubernetes.io/enforce=restricted refuses pods at admission unless every Linux container meets baseline plus these rules: allowPrivilegeEscalation: false on every container; capabilities.drop containing ALL, with only NET_BIND_SERVICE allowed in add; runAsNonRoot: true for every container, set on it or inherited from the pod, with an explicit false at either level refused; runAsUser unset or non-zero; seccompProfile.type RuntimeDefault or Localhost for every container, set on it or inherited from the pod, with Unconfined refused at either level; and only the configMap, csi, downwardAPI, emptyDir, ephemeral, image, persistentVolumeClaim, projected and secret volume types. seccompProfile is the rule people forget. The refusal lists each failed check with the container and the field to set, for example: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "app" must set securityContext.allowPrivilegeEscalation=false). latest is the policy version unless an enforce-version label pins one. A pod with hostUsers: false skips the runAsNonRoot and runAsUser rules, because UID 0 inside its user namespace is not root on the node.',
    workedExample: {
      title: 'A restricted-ready pod skeleton',
      language: 'yaml',
      code: [
        'spec:',
        '  securityContext:',
        '    runAsNonRoot: true',
        '    runAsUser: 1000',
        '    seccompProfile:',
        '      type: RuntimeDefault',
        '  containers:',
        '  - name: app',
        '    securityContext:',
        '      allowPrivilegeEscalation: false',
        '      capabilities:',
        '        drop: ["ALL"]',
      ].join('\n'),
      takeaway: 'Pod level: non-root and seccomp. Every container: no escalation and drop ALL.',
    },
    checks: [
      {
        id: 'ckad-4-4-restricted-q1',
        prompt: 'A pod sets runAsNonRoot, runAsUser 1000, allowPrivilegeEscalation false and drop ALL, and restricted still refuses it. What is missing?',
        options: [
          {
            id: 'a',
            label: 'readOnlyRootFilesystem: true.',
            correct: false,
            explanation: 'A read-only root is good practice, but restricted does not require it.',
          },
          {
            id: 'b',
            label: 'seccompProfile with type RuntimeDefault or Localhost.',
            correct: true,
            explanation: 'Correct. Set it at pod level so every container inherits it.',
          },
        ],
      },
    ],
    parentAnchor: 'policy-context-and-exam-triage',
    parentSectionTitle: 'Policy Context and Exam Triage',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [POD_SECURITY_STANDARDS, POD_SECURITY_ADMISSION],
  },
  {
    id: 'ckad-4-4-where-failures-show',
    number: 8,
    title: 'Where Each SecurityContext Failure Shows Up',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Ask which component refused before you edit YAML. Admission refusals (Pod Security Admission) mean the pod was never stored: kubectl prints Error from server (Forbidden) with violates PodSecurity, and for a Deployment the text sits in a FailedCreate event on its ReplicaSet while no pod exists. Kubelet refusals mean the pod exists but the container was never created: the container waits with reason CreateContainerConfigError, as when runAsNonRoot meets a root image. Runtime failures mean the process started and hit Linux: Read-only file system, Permission denied or a crash loop. For the last kind, prove the state from inside the container with commands that each succeed or fail: id for identity, stat for owner, group and mode, and grep on /proc/1/status for CapEff, NoNewPrivs (1 when allowPrivilegeEscalation is false) and Seccomp (2 when a filter is active). A log line or the STATUS column is a hint, never proof.',
    workedExample: {
      title: 'Prove the hardening took effect',
      language: 'bash',
      code: [
        "kubectl exec restricted-ok -- grep -E '^(CapEff|NoNewPrivs|Seccomp):' /proc/1/status",
        '# CapEff:      0000000000000000',
        '# NoNewPrivs:  1',
        '# Seccomp:     2',
      ].join('\n'),
      takeaway: 'Admission checks fields; /proc/1/status shows what the kernel actually applied.',
    },
    checks: [
      {
        id: 'ckad-4-4-where-failures-show-q1',
        prompt: 'A Deployment in a restricted namespace shows 0/2 ready and kubectl get pods returns nothing. Where is the reason?',
        options: [
          {
            id: 'a',
            label: 'In kubectl describe pod for the failing pod.',
            correct: false,
            explanation: 'Admission refused the pods, so there is no pod to describe.',
          },
          {
            id: 'b',
            label: 'In the FailedCreate events of the Deployment\'s ReplicaSet.',
            correct: true,
            explanation: 'Correct. The event quotes the violates PodSecurity text with the fields to fix.',
          },
        ],
      },
    ],
    parentAnchor: 'verification-and-debugging-workflow',
    parentSectionTitle: 'Verification and Debugging Workflow',
    labId: CKAD_MODULE_4_4_LAB_ID,
    labUrl: CKAD_MODULE_4_4_LAB_URL,
    sources: [KUBECTL_EXEC, POD_SECURITY_ADMISSION],
  },
];

export const CKAD_MODULE_4_4_PACK: DailyPack = {
  id: 'ckad-module-4.4',
  title: 'CKAD SecurityContexts',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.4 — pod and container levels, runAsNonRoot, fsGroup and volume ownership, read-only roots, capabilities for root and non-root processes, low ports, the restricted profile, and where each failure shows up.',
  parentModulePath: CKAD_MODULE_4_4_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_4_PARENT_TITLE,
  labId: CKAD_MODULE_4_4_LAB_ID,
  labUrl: CKAD_MODULE_4_4_LAB_URL,
  units: CKAD_MODULE_4_4_UNITS,
};
