/**
 * Daily Dojo pack for Kubernetes Basics Module 1.2 (kubectl Basics), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Kubernetes Basics 1.2 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.2-kubectl-basics/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_WHY = {
  anchor: 'why-this-module-matters',
  title: 'Why this module matters',
};
const SECTION_DIAGNOSIS = {
  anchor: 'worked-diagnosis-an-image-never-starts',
  title: 'Worked diagnosis. An image never starts',
};
const SECTION_FORMAT = {
  anchor: 'choose-a-format',
  title: 'Choose a format',
};
const SECTION_PATTERNS = {
  anchor: 'patterns--anti-patterns',
  title: 'Patterns & Anti-Patterns',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const KUBECONFIG = {
  title: 'Kubernetes documentation: Organizing Cluster Access Using kubeconfig Files',
  url: 'https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/',
};
const CONTROLLING_ACCESS = {
  title: 'Kubernetes documentation: Controlling Access to the Kubernetes API',
  url: 'https://kubernetes.io/docs/concepts/security/controlling-access/',
};
const KUBECTL = { title: 'Kubernetes documentation: kubectl', url: 'https://kubernetes.io/docs/reference/kubectl/' };
const KUBECTL_QUICK_REFERENCE = {
  title: 'Kubernetes documentation: kubectl Quick Reference',
  url: 'https://kubernetes.io/docs/reference/kubectl/quick-reference/',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const KUBECTL_DESCRIBE = {
  title: 'kubectl reference: kubectl describe',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/',
};
const KUBECTL_LOGS = {
  title: 'kubectl reference: kubectl logs',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/',
};
const KUBECTL_EXPLAIN = {
  title: 'kubectl reference: kubectl explain',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/',
};
const KUBECTL_APPLY = {
  title: 'kubectl reference: kubectl apply',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/',
};
const KUBECTL_DIFF = {
  title: 'kubectl reference: kubectl diff',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/',
};
const KUBECTL_CREATE_DEPLOYMENT = {
  title: 'kubectl reference: kubectl create deployment',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/',
};
const KUBECTL_SET_IMAGE = {
  title: 'kubectl reference: kubectl set image',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/',
};
const ROLLOUT_STATUS = {
  title: 'kubectl reference: kubectl rollout status',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/',
};
const JSONPATH = {
  title: 'Kubernetes documentation: JSONPath Support',
  url: 'https://kubernetes.io/docs/reference/kubectl/jsonpath/',
};
const FIELD_SELECTORS = {
  title: 'Kubernetes documentation: Field Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/',
};
const LABELS = {
  title: 'Kubernetes documentation: Labels and Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
};
const API_CONCEPTS = {
  title: 'Kubernetes documentation: Kubernetes API Concepts',
  url: 'https://kubernetes.io/docs/reference/using-api/api-concepts/',
};
const SERVER_SIDE_APPLY = {
  title: 'Kubernetes documentation: Server-Side Apply',
  url: 'https://kubernetes.io/docs/reference/using-api/server-side-apply/',
};
const DECLARATIVE_CONFIG = {
  title: 'Kubernetes documentation: Declarative Management of Kubernetes Objects Using Configuration Files',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const PROBES = {
  title: 'Kubernetes documentation: Liveness, Readiness, and Startup Probes',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
};
const IMAGES = { title: 'Kubernetes documentation: Images', url: 'https://kubernetes.io/docs/concepts/containers/images/' };
const DEBUG_RUNNING_POD = {
  title: 'Kubernetes documentation: Debug Running Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
};
const CLIENTCMD_TYPES = {
  title: 'client-go v0.37.0 source: kubeconfig types',
  url: 'https://raw.githubusercontent.com/kubernetes/client-go/v0.37.0/tools/clientcmd/api/types.go',
};
const CLIENTCMD_CLIENT_CONFIG = {
  title: 'client-go v0.37.0 source: client configuration',
  url: 'https://raw.githubusercontent.com/kubernetes/client-go/v0.37.0/tools/clientcmd/client_config.go',
};
const IMAGE_MANAGER = {
  title: 'Kubernetes v1.37.0 source: kubelet image manager',
  url: `${K8S_SOURCE}/pkg/kubelet/images/image_manager.go`,
};
const KUBELET_PODS = {
  title: 'Kubernetes v1.37.0 source: kubelet Pods',
  url: `${K8S_SOURCE}/pkg/kubelet/kubelet_pods.go`,
};
const PRINTERS = {
  title: 'Kubernetes v1.37.0 source: table printers',
  url: `${K8S_SOURCE}/pkg/printers/internalversion/printers.go`,
};
const META_TYPES = {
  title: 'apimachinery v0.37.0 source: object metadata types',
  url: 'https://raw.githubusercontent.com/kubernetes/apimachinery/v0.37.0/pkg/apis/meta/v1/types.go',
};
const APPS_TYPES = {
  title: 'Kubernetes API v0.37.0 source: apps/v1 types',
  url: 'https://raw.githubusercontent.com/kubernetes/api/v0.37.0/apps/v1/types.go',
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-2-r1-where-the-command-goes',
    number: 1,
    title: 'Check Where the Command Goes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'kubectl is a client of the Kubernetes API server, and your kubeconfig context decides where its requests go. A context names a cluster, a user and, optionally, a default namespace. When you list Pods without a namespace flag, kubectl uses the context\'s namespace, or default if the context supplies none. So an empty listing describes one namespace, not the whole cluster. On an unfamiliar cluster, check the selected context and the cluster it identifies before a change, and name the context and namespace in the command: --context selects a context for one invocation, and -n sets its namespace.',
    workedExample: {
      title: 'Four listings, four scopes',
      language: 'text',
      code:
        'kubectl get pods                             the context\'s namespace, or default\n' +
        'kubectl get pods -n shop                     namespace shop, this command only\n' +
        'kubectl --context staging get pods -n shop   context staging, namespace shop\n' +
        'kubectl get pods -A                          Pods across all namespaces',
      takeaway:
        'Each line reads a different scope, so the same Pods can appear in one listing and not in another. An empty result describes the scope you asked for, not the cluster.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-where-the-command-goes-q1',
        prompt:
          'A teammate says the checkout Pods run in shop. You run kubectl get pods with no flags, and the listing is empty. What is the most likely explanation?',
        options: [
          {
            id: 'a',
            label: 'No checkout Pods are running in shop right now.',
            correct: false,
            explanation:
              'An empty default listing does not show that shop is empty. Check which namespace your request read, or use -A to list Pods across all namespaces.',
          },
          {
            id: 'b',
            label: 'Your credential expired, so the server sent back no Pods.',
            correct: false,
            explanation:
              'A rejected credential stops the request at authentication, before kubectl can list any Pods, and you get an error about that credential rather than an empty listing.',
          },
          {
            id: 'c',
            label: "The request read the context's namespace instead of shop.",
            correct: true,
            explanation:
              "Without a namespace flag, kubectl lists the context's namespace, or default if the context supplies none. Run the listing again with -n shop.",
          },
        ],
      },
      {
        id: 'k8s-basics-1-2-r1-where-the-command-goes-q2',
        prompt:
          'Your current context points at another cluster. The shared context staging points at the right one, but its saved namespace is no longer shop. You want to check the Pod checkout-abc in shop without changing any saved setting. Which command fits?',
        options: [
          {
            id: 'a',
            label: 'kubectl --context staging get pod checkout-abc -n shop',
            correct: true,
            explanation:
              'It names the verified context and the namespace for this one invocation. The -n option scopes this request and leaves the saved default as it is.',
          },
          {
            id: 'b',
            label: 'kubectl get pod checkout-abc -n shop',
            correct: false,
            explanation:
              'This sets the namespace but sends the request through your current context, which points at another cluster. Name the context in the command too.',
          },
          {
            id: 'c',
            label: 'kubectl --context staging get pod checkout-abc',
            correct: false,
            explanation:
              "This selects the right context, but with no namespace flag it looks for the Pod in the context's saved namespace, which is no longer shop.",
          },
        ],
      },
    ],
    parentAnchor: SECTION_WHY.anchor,
    parentSectionTitle: SECTION_WHY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      CLIENTCMD_TYPES,
      KUBECTL_QUICK_REFERENCE,
      KUBECTL_GET,
      CLIENTCMD_CLIENT_CONFIG,
      KUBECONFIG,
      DEPLOYMENT,
      CONTROLLING_ACCESS,
      KUBECTL,
    ],
  },
  {
    id: 'k8s-basics-1-2-r1-events-before-logs',
    number: 2,
    title: 'Read the Events When an Image Never Starts',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Work from the inventory to one Pod. kubectl get pods lists what is in the namespace, and kubectl describe pod shows one Pod\'s node placement, container state and Events. Suppose the listing shows ImagePullBackOff. The description names a node and shows a failed pull for the requested image: the kubelet could not pull that image and is retrying with a delay. A container that never started for that image produced no application output, so there are no application logs to read. Check the image reference named in the Events against the image you intended. Once you have verified the intended image and may change the Deployment, correct it, watch the rollout and confirm that the new Pods are ready.',
    workedExample: {
      title: 'An image pull that keeps failing',
      language: 'text',
      code:
        '$ kubectl get pods -n shop -l app=checkout\n' +
        'NAME                 READY   STATUS             RESTARTS   AGE\n' +
        'checkout-abc         0/1     ImagePullBackOff   0          2m\n' +
        '\n' +
        '$ kubectl describe pod checkout-abc -n shop\n' +
        '...\n' +
        'Events:\n' +
        '  Warning  Failed   ...  Failed to pull image "registry.example/checkout:bad"\n' +
        '  Normal   BackOff  ...  Back-off pulling image "registry.example/checkout:bad"',
      takeaway:
        'The Events name the exact image the kubelet failed to pull and is retrying, so the next step is to compare that reference with the image you intended.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-events-before-logs-q1',
        prompt:
          'A checkout Pod shows ImagePullBackOff, and a teammate plans to read its application logs to find the bug. What do you tell them?',
        options: [
          {
            id: 'a',
            label: 'Read the previous logs; the last instance shows the bug.',
            correct: false,
            explanation:
              'Previous logs help when a container started and then restarted. Here the container never started with that image, so there is no earlier application output to read.',
          },
          {
            id: 'b',
            label: "The container never started, so read the Pod's Events.",
            correct: true,
            explanation:
              'The kubelet could not pull the image, so no application ran. The Pod description shows the failed pull and the image reference to check against the one you intended.',
          },
          {
            id: 'c',
            label: "The Pod has no node yet, so read the scheduler's reason.",
            correct: false,
            explanation:
              "For an image pull failure, the Pod description names a node. The scheduler's reason is the first check when a Pod has no node assignment and a scheduling event.",
          },
        ],
      },
    ],
    parentAnchor: SECTION_DIAGNOSIS.anchor,
    parentSectionTitle: SECTION_DIAGNOSIS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KUBECTL_GET,
      KUBECTL_DESCRIBE,
      DEBUG_RUNNING_POD,
      IMAGE_MANAGER,
      KUBELET_PODS,
      IMAGES,
      ROLLOUT_STATUS,
      KUBECTL_SET_IMAGE,
      DEPLOYMENT,
      KUBECTL_LOGS,
      POD_LIFECYCLE,
    ],
  },
  {
    id: 'k8s-basics-1-2-r1-next-check-by-symptom',
    number: 3,
    title: 'Pick the Next Check From What You See',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Different observations point to different first checks. If a Pod has no node assignment and a scheduling event, read the scheduler\'s reason before changing the image. If a Pod sits on a node and its container waits on an image pull, read its Events and check the image the container requested. If the container runs but its readiness condition stays false, read the results of the readiness probe, the configured test of whether the container can accept traffic. If a container started and then restarted, inspect its last termination state and try kubectl logs with --previous for the preceding instance. The Pod phase alone cannot separate these cases: a Pod without a node and a Pod whose image will not pull may both be Pending.',
    workedExample: {
      title: 'Three Pods, three first checks',
      language: 'text',
      code:
        'checkout-a  Pending, no node, scheduling event   -> the scheduler\'s reason\n' +
        'checkout-b  Pending, on a node, ErrImagePull     -> its Events and requested image\n' +
        'checkout-c  container started, then restarted   -> last termination state, --previous logs',
      takeaway:
        'The first two Pods share the Pending phase but fail at different handoffs, so node assignment and container state, not the phase, decide the next check.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-next-check-by-symptom-q1',
        prompt:
          'A checkout container restarted, and what it prints now covers only startup. You know it ran for a while before. What do you read next?',
        options: [
          {
            id: 'a',
            label: 'The readiness probe results for that container',
            correct: false,
            explanation:
              'Readiness probe results tell you whether the container can accept traffic. For a container that started and then restarted, read its last termination state and the previous instance\'s logs.',
          },
          {
            id: 'b',
            label: "The scheduler's reason for that container's Pod",
            correct: false,
            explanation:
              "The scheduler's reason is the first check for a Pod with no node assignment and a scheduling event. For a container that started and then restarted, the first checks are its last termination state and previous logs.",
          },
          {
            id: 'c',
            label: 'Logs from the previous container instance',
            correct: true,
            explanation:
              'kubectl logs with --previous shows the preceding instance\'s output. The Pod description adds its last termination state and events if you need more evidence.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-2-r1-next-check-by-symptom-q2',
        prompt:
          'Two checkout Pods are Pending. One has no node assignment. The other is on a node and reports ErrImagePull. What do you read first for the Pod without a node?',
        options: [
          {
            id: 'a',
            label: "The scheduler's reason in its events",
            correct: true,
            explanation:
              "For a Pod with no node assignment, read the scheduler's reason before changing anything else, such as the image.",
          },
          {
            id: 'b',
            label: 'The image its waiting container requested',
            correct: false,
            explanation:
              'That is the check for the other Pod, which reached a node and reports ErrImagePull. Its Events and requested image explain the pull failure.',
          },
          {
            id: 'c',
            label: "Its phase, compared with the other Pod's",
            correct: false,
            explanation:
              'Both Pods may be Pending, so the phase alone cannot tell the two failures apart. Node assignment points you to the scheduler events.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DIAGNOSIS.anchor,
    parentSectionTitle: SECTION_DIAGNOSIS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_LIFECYCLE, DEBUG_RUNNING_POD, PROBES, KUBECTL_LOGS, KUBECTL_DESCRIBE, IMAGE_MANAGER],
  },
  {
    id: 'k8s-basics-1-2-r1-filter-then-format',
    number: 4,
    title: 'Let the Server Filter, Then Pick the Fields',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Kubernetes returns objects with named fields, and each output format answers a different question about them. -o wide adds columns to the ordinary listing. -o yaml shows the object and its nesting, and -o json gives a program JSON to read. -o jsonpath extracts fields, for example one name per line. Choosing objects and shaping output happen in different places. The API server filters a list by label or supported field before it returns results, as with --field-selector=status.phase=Pending. JSONPath then picks fields from the returned objects, and --sort-by asks kubectl to order them. For a script, select the objects you need and extract explicit fields; keep the default table for a quick look.',
    workedExample: {
      title: 'One name per line for Pending Pods',
      language: 'bash',
      code:
        "kubectl get pods -A --field-selector=status.phase=Pending \\\n" +
        "  -o jsonpath='{range .items[*]}{.metadata.name}{\"\\n\"}{end}'",
      takeaway:
        'The field selector has the API server filter the list by phase across every namespace, and the JSONPath range turns each returned Pod into one name per line.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-filter-then-format-q1',
        prompt:
          'A script needs the Pods in one phase from every namespace. Which command has the API server send back just those Pods?',
        options: [
          {
            id: 'a',
            label: 'kubectl get pods -A --sort-by=.status.phase',
            correct: false,
            explanation:
              '--sort-by asks kubectl to order the results by a field. Filtering by phase is the job of a field selector, which the API server applies before returning the list.',
          },
          {
            id: 'b',
            label: 'kubectl get pods -A --field-selector=status.phase=Pending',
            correct: true,
            explanation:
              'A field selector is applied by the API server, which filters the list by phase before returning it.',
          },
          {
            id: 'c',
            label: "kubectl get pods -A -o jsonpath='{.items[*].status.phase}'",
            correct: false,
            explanation:
              'JSONPath picks fields from the objects the server already returned. Filtering by phase is done by a field selector on the API server.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_FORMAT.anchor,
    parentSectionTitle: SECTION_FORMAT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KUBECTL,
      API_CONCEPTS,
      PRINTERS,
      JSONPATH,
      LABELS,
      KUBECTL_GET,
      KUBECTL_QUICK_REFERENCE,
      META_TYPES,
      FIELD_SELECTORS,
    ],
  },
  {
    id: 'k8s-basics-1-2-r1-preview-before-write',
    number: 5,
    title: 'Preview a Change Before It Lands',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You can see what a change would do before Kubernetes stores it, at two layers. --dry-run=client -o yaml shows the object kubectl generates. --dry-run=server on apply sends the request to the API server for validation, defaulting and applicable admission checks, without persisting the result; if that preview fails, start with the reason the API server returned. kubectl diff shows the difference between the live objects and their form after your file is applied. Its exit codes carry meaning: 0 means no difference, 1 means differences, and greater than 1 means an error. A nonzero diff exit is not a failed validation.',
    workedExample: {
      title: 'Reading a diff exit code',
      language: 'text',
      code:
        'kubectl diff -f web-declared.yaml\n' +
        'exit 0     the live objects already match the file\n' +
        'exit 1     applying the file would change the live objects\n' +
        'exit 2+    kubectl diff ran into an error',
      takeaway:
        'Exit 1 reports a difference to review, not a failure; an error shows up as a code greater than 1.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-preview-before-write-q1',
        prompt:
          'You run kubectl diff on a reviewed manifest, and the command exits with 1. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The manifest failed validation on the API server.',
            correct: false,
            explanation:
              'A nonzero diff exit does not mean failed validation. Read the output: exit 1 reports differences, and a code greater than 1 reports an error.',
          },
          {
            id: 'b',
            label: 'Applying the file would change the live objects.',
            correct: true,
            explanation:
              'Exit 1 means kubectl diff found differences between the live objects and their applied form. Read the output to see what would change.',
          },
          {
            id: 'c',
            label: 'kubectl hit an error while comparing the objects.',
            correct: false,
            explanation:
              'An error gives an exit code greater than 1. Exit 1 reports differences between the live objects and their applied form.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-2-r1-preview-before-write-q2',
        prompt:
          'You want Kubernetes to run its validation and admission checks on your Deployment file in web.yaml without storing anything. Which command fits?',
        options: [
          {
            id: 'a',
            label: 'kubectl apply --dry-run=client -f web.yaml',
            correct: false,
            explanation:
              'A client dry run shows the object kubectl would send. Asking the API server to evaluate it takes --dry-run=server on apply.',
          },
          {
            id: 'b',
            label: 'kubectl explain deployment.spec.template',
            correct: false,
            explanation:
              "kubectl explain reads field descriptions from the cluster's OpenAPI schema. To have the API server evaluate your file without persisting it, use --dry-run=server on apply.",
          },
          {
            id: 'c',
            label: 'kubectl apply --dry-run=server -f web.yaml',
            correct: true,
            explanation:
              'A server dry run sends the request to the API server for validation, defaulting and applicable admission checks, and the result is not persisted.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBECTL_APPLY, KUBECTL_DIFF, API_CONCEPTS, KUBECTL_CREATE_DEPLOYMENT, KUBECTL_EXPLAIN],
  },
  {
    id: 'k8s-basics-1-2-r1-who-owns-the-field',
    number: 6,
    title: 'Settle Who Owns a Field Before You Change It',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Two workflows can try to set the same field. Server-Side Apply (apply with --server-side) records which field manager owns which fields, and an apply that would change a field another manager owns can report a conflict. Suppose your scaling automation owns spec.replicas and your proposed manifest tries to change it. The conflict tells you that two workflows want to set the replica count. Check who owns the field and agree on who should manage it before changing ownership.',
    workedExample: {
      title: 'A conflict on the replica count',
      language: 'text',
      code:
        'spec.replicas           owned by the scaling automation\n' +
        'your manifest           sets a different replica count\n' +
        'apply --server-side     can report a conflict on spec.replicas',
      takeaway:
        'The conflict names a field that two workflows want to set, so the decision to make is which workflow should set the replica count.',
    },
    checks: [
      {
        id: 'k8s-basics-1-2-r1-who-owns-the-field-q1',
        prompt:
          'A Server-Side Apply preview of a shared Deployment reports a conflict on spec.replicas, which your scaling automation manages. What do you do next?',
        options: [
          {
            id: 'a',
            label: 'Agree which workflow should set the replica count.',
            correct: true,
            explanation:
              'The conflict shows that another manager owns the field. Agree which workflow should set it before anyone changes ownership.',
          },
          {
            id: 'b',
            label: 'Apply anyway, and the newer manifest takes over.',
            correct: false,
            explanation:
              'An apply that would change a field another manager owns can report a conflict, as this one did. Agree which workflow should set the replica count first.',
          },
          {
            id: 'c',
            label: "Change the field's owner so your count is used.",
            correct: false,
            explanation:
              'Changing ownership first skips the decision the conflict is asking for. Check who owns the field and agree on who should manage it before ownership changes.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBECTL_APPLY, SERVER_SIDE_APPLY, APPS_TYPES, DECLARATIVE_CONFIG],
  },
];

export const KUBERNETES_BASICS_MODULE_1_2_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.2',
  title: 'kubectl Basics',
  subtitle: 'Check where a command goes, read the evidence for a failing Pod, and preview a change before it lands.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.2: kubectl Basics',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
