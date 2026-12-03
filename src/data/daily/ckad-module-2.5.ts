/**
 * Daily Dojo pack: six units derived from CKAD Module 2.5 (Choose and Use the Right Workload Resource),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'Local kind lab';
const LAB_URL = '/k8s/ckad/part2-deployment/module-2.5-workload-resources/#hands-on-exercise';

const WORKLOAD_CONTROLLERS = {
  title: 'Kubernetes Docs: Workload Management',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/',
};
const DEPLOYMENTS = {
  title: 'Kubernetes Docs: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASET = {
  title: 'Kubernetes Docs: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const STATEFULSET = {
  title: 'Kubernetes Docs: StatefulSets',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/',
};
const DAEMONSET = {
  title: 'Kubernetes Docs: DaemonSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/',
};
const JOBS = {
  title: 'Kubernetes Docs: Jobs',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/job/',
};
const CRONJOBS = {
  title: 'Kubernetes Docs: CronJob',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/',
};
const DNS_SERVICE_POD = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const KUBECTL_CREATE = {
  title: 'Kubernetes Docs: kubectl create',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/',
};
const KUBECTL_EXPOSE = {
  title: 'Kubernetes Docs: kubectl expose',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ckad-2-5-six-controllers-contract',
    number: 1,
    title: 'Pick the Controller by Lifecycle and Identity',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Choose a workload controller along three axes before writing YAML: run continuously (apps/v1, restartPolicy: Always) versus run to completion (batch/v1 Job or CronJob with OnFailure or Never); N replicas versus one Pod per matching node (DaemonSet, which has no spec.replicas); and interchangeable Pods (Deployment or ReplicaSet) versus sticky ordinal identity and per-Pod PVCs (StatefulSet). Putting a one-off migration script in a Deployment causes repeated restarts and CrashLoopBackOff after exit 0.',
    workedExample: {
      title: 'Map workload requirements to the matching controller',
      language: 'text',
      code: [
        'Run to completion (once / on schedule) -> Job / CronJob (batch/v1)',
        'Continuous, one per eligible node      -> DaemonSet (apps/v1, no replicas)',
        'Continuous, N interchangeable Pods     -> Deployment (apps/v1 -> ReplicaSet)',
        'Continuous, sticky DNS & per-Pod PVCs  -> StatefulSet (apps/v1 + Headless Service)',
      ].join('\n'),
      takeaway:
        'A Deployment expects containers to stay alive forever; finite tasks belong in a Job or CronJob so exit code 0 marks Completed.',
    },
    checks: [
      {
        id: 'ckad-2-5-six-controllers-contract-q1',
        prompt: 'You run a one-off database migration script inside a Deployment (replicas: 1). The script succeeds and exits 0. What happens next?',
        options: [
          {
            id: 'a',
            label: 'Kubelet restarts the container repeatedly (CrashLoopBackOff) because Deployments enforce restartPolicy: Always.',
            correct: true,
            explanation: 'Correct. Use a batch/v1 Job with restartPolicy: Never or OnFailure so exit code 0 finishes as Completed.',
          },
          {
            id: 'b',
            label: 'The Deployment scales itself to 0 replicas and marks the rollout Completed.',
            correct: false,
            explanation: 'Deployments treat container exit as failure and keep reconciling toward spec.replicas running Pods.',
          },
        ],
      },
    ],
    parentAnchor: 'the-six-built-in-workload-controllers-and-their-guarantees',
    parentSectionTitle: 'The Six Built-In Workload Controllers and Their Guarantees',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WORKLOAD_CONTROLLERS, JOBS, CRONJOBS],
  },
  {
    id: 'ckad-2-5-deployment-vs-replicaset',
    number: 2,
    title: 'Deployment vs. Standalone ReplicaSet',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A ReplicaSet only reconciles Pod count against spec.replicas and adopts unowned matching Pods in the same namespace. Editing the container image in a standalone ReplicaSet does not replace running Pods—the new template applies only when a Pod is deleted or scaled up. A Deployment wraps ReplicaSets with revision history, creating a new ReplicaSet with a new pod-template-hash on template changes for rolling updates and rollbacks. Note also that kubectl expose rs/<name> fails if the ReplicaSet selector uses matchExpressions.',
    workedExample: {
      title: 'Verify why a standalone ReplicaSet does not roll pods',
      language: 'bash',
      code: [
        '# Updating a bare ReplicaSet template leaves existing Pods on the old image:',
        'kubectl set image rs/frontend-rs nginx=nginx:1.27',
        '# Use a Deployment instead for declarative rolling updates and rollbacks:',
        'kubectl rollout status deploy/frontend',
      ].join('\n'),
      takeaway:
        'Prefer a Deployment unless a task explicitly asks for a bare ReplicaSet without automated rollouts.',
    },
    checks: [
      {
        id: 'ckad-2-5-deployment-vs-replicaset-q1',
        prompt: 'You update spec.template.spec.containers[0].image on a standalone ReplicaSet from nginx:1.26 to nginx:1.27, yet all 3 Pods stay on nginx:1.26. Why?',
        options: [
          {
            id: 'a',
            label: 'A ReplicaSet only maintains Pod count; existing Pods keep their image until deleted or replaced.',
            correct: true,
            explanation: 'Correct. ReplicaSets do not perform rolling updates—wrap the workload in a Deployment for declarative rollouts.',
          },
          {
            id: 'b',
            label: 'ReplicaSets require kubectl rollout resume before applying template edits.',
            correct: false,
            explanation: 'kubectl rollout does not support ReplicaSets at all; rollouts are a Deployment, StatefulSet, and DaemonSet feature.',
          },
        ],
      },
    ],
    parentAnchor: 'deployment-and-replicaset-stateless-replicas-and-ownership',
    parentSectionTitle: 'Deployment and ReplicaSet: Stateless Replicas and Ownership',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEPLOYMENTS, REPLICASET],
  },
  {
    id: 'ckad-2-5-statefulset-identity-headless',
    number: 3,
    title: 'StatefulSet Ordinals, Headless Service, and PVCs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A StatefulSet gives each Pod a sticky ordinal name (<name>-0, <name>-1, configurable via spec.ordinals.start), an apps.kubernetes.io/pod-index label, and a distinct PVC (<template>-<sts>-<ordinal>) via spec.volumeClaimTemplates. To publish per-Pod DNS (<pod>.<service>.<ns>.svc.<cluster-domain>), you must create the governing Headless Service (clusterIP: None) matching spec.serviceName and Pod labels—the API server accepts a StatefulSet even if that Service is missing. Set publishNotReadyAddresses: true when clustered peers must resolve DNS before passing readiness probes.',
    workedExample: {
      title: 'Pair a Headless Service with a StatefulSet',
      language: 'yaml',
      code: [
        'apiVersion: v1',
        'kind: Service',
        'metadata: { name: cache-headless }',
        'spec:',
        '  clusterIP: None',
        '  selector: { app: cache }',
        '  ports: [{ name: http, port: 80, targetPort: 80 }]',
      ].join('\n'),
      takeaway:
        'A normal ClusterIP Service load-balances across all ready Pods; only a Headless Service publishes stable per-ordinal DNS records.',
    },
    checks: [
      {
        id: 'ckad-2-5-statefulset-identity-headless-q1',
        prompt: 'A StatefulSet named cache (serviceName: cache-headless) starts all Pods cleanly, but cache-0 cannot resolve cache-1.cache-headless.store.svc.cluster.local. What is the first check?',
        options: [
          {
            id: 'a',
            label: 'Confirm the governing Headless Service (clusterIP: None) named cache-headless exists and its selector matches the Pods.',
            correct: true,
            explanation: 'Correct. Kubernetes does not auto-create the governing Headless Service, and without it per-Pod DNS records are not published.',
          },
          {
            id: 'b',
            label: 'Change the StatefulSet into a Deployment sharing a single ReadWriteOnce PVC.',
            correct: false,
            explanation: 'Deployments lack per-ordinal DNS and cannot share one RWO PVC across multiple nodes.',
          },
        ],
      },
    ],
    parentAnchor: 'the-governing-headless-service',
    parentSectionTitle: 'The Governing Headless Service',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [STATEFULSET, DNS_SERVICE_POD, ENDPOINT_SLICES],
  },
  {
    id: 'ckad-2-5-statefulset-updates-pvc',
    number: 4,
    title: 'StatefulSet Ordering, Partitions, and PVC Retention',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Under default OrderedReady + RollingUpdate, Pods start 0..N-1 and update or scale down in reverse (N-1..0). Setting updateStrategy.rollingUpdate.partition: N updates only ordinals >= spec.ordinals.start + N, enabling canary checks before promoting partition back to 0. MaxUnavailableStatefulSet is Beta and enabled by default in Kubernetes 1.37 (allowing batch deletions with maxUnavailable > 1, though OrderedReady still recreates Pods sequentially). persistentVolumeClaimRetentionPolicy (Stable since 1.32) defaults to Retain for both whenDeleted and whenScaled.',
    workedExample: {
      title: 'Stage a canary update with partition before promoting',
      language: 'bash',
      code: [
        'kubectl patch statefulset state-app -p \'{"spec":{"updateStrategy":{"type":"RollingUpdate","rollingUpdate":{"partition":1}}}}\'',
        'kubectl set image statefulset/state-app nginx=nginx:1.27-alpine',
        'kubectl rollout status statefulset/state-app',
      ].join('\n'),
      takeaway:
        'Deleting a StatefulSet does not delete its PVCs by default and does not guarantee ordered shutdown—scale to 0 first when graceful reverse teardown matters.',
    },
    checks: [
      {
        id: 'ckad-2-5-statefulset-updates-pvc-q1',
        prompt: 'A 4-replica StatefulSet (web-0..web-3, default start: 0) has RollingUpdate with partition: 3. You change the image from v1 to v2. Which Pods update?',
        options: [
          {
            id: 'a',
            label: 'Only web-3 updates; web-0, web-1, and web-2 remain on v1 until partition is lowered.',
            correct: true,
            explanation: 'Correct. Partitioned rolling updates apply only to ordinals >= spec.ordinals.start + partition (0 + 3 = 3).',
          },
          {
            id: 'b',
            label: 'web-0, web-1, and web-2 update first while web-3 stays on v1.',
            correct: false,
            explanation: 'Partition protects ordinals below the threshold and rolls from the highest ordinal down to the partition value.',
          },
        ],
      },
    ],
    parentAnchor: 'ordering-updates-and-pvc-retention-details',
    parentSectionTitle: 'Ordering, Updates, and PVC Retention Details',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [STATEFULSET],
  },
  {
    id: 'ckad-2-5-daemonset-placement-updates',
    number: 5,
    title: 'DaemonSet Node Eligibility, Taints, and hostPort',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A DaemonSet places one Pod per eligible node (no spec.replicas, not scalable with kubectl scale) via nodeAffinity, which the default scheduler then binds. Distinguish DESIRED (eligible nodes), CURRENT (nodes with a mapped Pod, even if Pending), and READY (running and ready). Built-in node-condition taints are auto-tolerated, but control-plane nodes require an explicit node-role.kubernetes.io/control-plane:NoSchedule toleration. Use nodeSelector or nodeAffinity for subsets, and keep maxSurge: 0 when Pods bind an exclusive hostPort so updates do not stall.',
    workedExample: {
      title: 'Tolerate control-plane taint and avoid hostPort surge deadlock',
      language: 'yaml',
      code: [
        'updateStrategy:',
        '  type: RollingUpdate',
        '  rollingUpdate: { maxUnavailable: 1, maxSurge: 0 }',
        'tolerations:',
        '- key: node-role.kubernetes.io/control-plane',
        '  operator: Exists',
        '  effect: NoSchedule',
      ].join('\n'),
      takeaway:
        'A DaemonSet showing DESIRED: 0 usually means nodeSelector matches no nodes or an untolerated taint blocks eligibility.',
    },
    checks: [
      {
        id: 'ckad-2-5-daemonset-placement-updates-q1',
        prompt: 'A DaemonSet whose Pods bind hostPort: 9100 sets maxSurge: 1 and stalls during a rolling update. Why?',
        options: [
          {
            id: 'a',
            label: 'maxSurge: 1 starts the replacement Pod before stopping the old one, so both contend for hostPort 9100 on the same node.',
            correct: true,
            explanation: 'Correct. Keep maxSurge: 0 and use maxUnavailable >= 1 for DaemonSets claiming an exclusive hostPort.',
          },
          {
            id: 'b',
            label: 'DaemonSets do not support RollingUpdate and require updateStrategy.type: OnDelete.',
            correct: false,
            explanation: 'RollingUpdate is the default DaemonSet update strategy; only maxSurge > 0 conflicts with hostPort.',
          },
        ],
      },
    ],
    parentAnchor: 'targeting-a-subset-of-nodes-and-handling-taints',
    parentSectionTitle: 'Targeting a Subset of Nodes and Handling Taints',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DAEMONSET],
  },
  {
    id: 'ckad-2-5-exam-cli-scaffolding',
    number: 6,
    title: 'Exam-Speed Scaffolding and kubectl expose Limits',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'kubectl create supports deployment, job, and cronjob—not daemonset, statefulset, or replicaset. Under exam time pressure, scaffold a Deployment with --dry-run=client -o yaml, change kind, remove strategy (and replicas for DaemonSet), and add serviceName or volumeClaimTemplates for StatefulSet. Likewise, kubectl expose supports only pod, service, replicationcontroller, deployment, and replicaset (matchLabels only)—never statefulset or daemonset. Create Headless Services with kubectl create service clusterip <name> --clusterip=None and fix spec.selector to match the Pods.',
    workedExample: {
      title: 'Scaffold a DaemonSet and Headless Service without hand-typing boilerplate',
      language: 'bash',
      code: [
        'kubectl create deployment log-agent --image=busybox:1.37 --dry-run=client -o yaml \\',
        '  -- sh -c "while true; do date; sleep 30; done" > ds.yaml',
        '# Change kind -> DaemonSet; remove spec.replicas and spec.strategy',
        'kubectl create service clusterip db-headless --clusterip=None --tcp=80:80 --dry-run=client -o yaml > svc.yaml',
      ].join('\n'),
      takeaway:
        'kubectl create service clusterip defaults spec.selector to app=<service-name>—always verify it matches your StatefulSet or DaemonSet labels before applying.',
    },
    checks: [
      {
        id: 'ckad-2-5-exam-cli-scaffolding-q1',
        prompt: 'You run kubectl create statefulset db --image=nginx:1.27 and kubectl expose sts db --port=80, and both fail. What is the fastest valid workflow?',
        options: [
          {
            id: 'a',
            label: 'Generate Deployment YAML with --dry-run=client -o yaml to adapt into StatefulSet, and generate the Headless Service with kubectl create service clusterip --clusterip=None.',
            correct: true,
            explanation: 'Correct. Neither create statefulset nor expose statefulset exists in kubectl; dry-run scaffolding avoids syntax typos.',
          },
          {
            id: 'b',
            label: 'Pass --type=Headless to kubectl expose deployment db and convert the Deployment in place with kubectl edit.',
            correct: false,
            explanation: 'An object\'s kind is immutable after creation, and kubectl expose has no --type=Headless flag.',
          },
        ],
      },
    ],
    parentAnchor: 'generating-daemonset-and-statefulset-manifests-quickly',
    parentSectionTitle: 'Generating DaemonSet and StatefulSet Manifests Quickly',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBECTL_CREATE, KUBECTL_EXPOSE, ENDPOINT_SLICES],
  },
];

export const CKAD_MODULE_2_5_PACK: DailyPack = {
  id: 'ckad-module-2.5',
  title: 'CKAD Workload Resources',
  subtitle: 'Six 3–5 minute units on choosing the right controller, ReplicaSets, StatefulSets, DaemonSets, and exam-speed kubectl scaffolding.',
  parentModulePath: '/k8s/ckad/part2-deployment/module-2.5-workload-resources/',
  parentModuleTitle: 'Module 2.5: Choose and Use the Right Workload Resource',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
