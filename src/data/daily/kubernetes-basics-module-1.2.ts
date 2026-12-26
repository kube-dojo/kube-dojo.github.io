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
    id: 'k8s-basics-1-2-r2-where-the-command-goes',
    number: 1,
    title: 'Check Where the Command Goes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are about to work on an unfamiliar cluster and need to know where your kubectl commands go. Your kubeconfig context decides where its requests go. A context names a cluster, a user and, optionally, a default namespace. A Pod listing without a namespace flag uses the context\'s namespace, or default if the context supplies none, so an empty listing describes one namespace, not the whole cluster. Before a change, you check the selected context and its cluster, and you name the context and namespace in the command: --context selects a context for one invocation, and -n sets its namespace.',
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
        id: 'k8s-basics-1-2-r2-where-the-command-goes-q1',
        prompt:
          'A teammate says the checkout Pods run in the shop namespace. Your current context sets no namespace. You run kubectl get pods with no flags, and the listing is empty. What explains the empty listing?',
        options: [
          {
            id: 'a',
            label: 'No checkout Pods are running in the shop namespace.',
            correct: false,
            explanation:
              'Your listing had no namespace flag, so it read a different namespace, and its empty result does not show you that shop is empty.',
          },
          {
            id: 'b',
            label: 'Your credential expired, so the server sent back no Pods.',
            correct: false,
            explanation:
              'A rejected credential stops your request at authentication, before kubectl can list Pods, and you get an error about that credential rather than an empty listing.',
          },
          {
            id: 'c',
            label: 'The request read the default namespace, not shop.',
            correct: true,
            explanation:
              "Without a namespace flag, kubectl lists your context's namespace, or default if the context supplies none. Your context sets no namespace, so you saw default, not shop.",
          },
        ],
      },
      {
        id: 'k8s-basics-1-2-r2-where-the-command-goes-q2',
        prompt:
          'Your current context points at another cluster. The shared context staging points at the right one, but its saved namespace is no longer shop. You want to check the Pod checkout-abc in shop without changing any saved setting. Which command fits?',
        options: [
          {
            id: 'a',
            label: 'kubectl --context staging get pod checkout-abc -n shop',
            correct: true,
            explanation:
              'Your command names the verified context and the namespace for this one invocation; -n scopes this request and leaves the saved default as it is.',
          },
          {
            id: 'b',
            label: 'kubectl get pod checkout-abc -n shop',
            correct: false,
            explanation:
              'This sets the namespace but sends your request through your current context, which points at another cluster.',
          },
          {
            id: 'c',
            label: 'kubectl --context staging get pod checkout-abc',
            correct: false,
            explanation:
              "This selects the right context, but with no namespace flag your request looks for the Pod in the context's saved namespace, which is no longer shop.",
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
    id: 'k8s-basics-1-2-r2-events-before-logs',
    number: 2,
    title: 'Read the Events When an Image Never Starts',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your checkout Pod shows ImagePullBackOff in the Pod listing, and you want to know why before you change anything. kubectl get pods lists what is in the namespace, and kubectl describe pod shows one Pod\'s node placement, container state and Events. Here the description names a node and shows a failed pull for the requested image: the kubelet could not pull that image and is retrying with a delay. A container that never started for that image produced no application output, so there are no application logs to read. What helps is comparing the image reference named in the Events with the image you intended. Once you have verified the intended image and may change the Deployment, you correct it, watch the rollout and confirm that the new Pods are ready.',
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
        id: 'k8s-basics-1-2-r2-events-before-logs-q1',
        prompt:
          'A new checkout Pod has shown ImagePullBackOff since it was created, and a teammate plans to read its application logs to find the bug. What do you tell them?',
        options: [
          {
            id: 'a',
            label: 'Read the previous logs; the last instance shows the bug.',
            correct: false,
            explanation:
              'Previous logs help when a container started and then restarted. This container never started with that image, so there is no earlier application output for you to read.',
          },
          {
            id: 'b',
            label: "The container never started, so read the Pod's Events.",
            correct: true,
            explanation:
              'The kubelet could not pull the image, so no application ran. The Pod description shows you the failed pull and the image reference to compare with the one you intended.',
          },
          {
            id: 'c',
            label: "The Pod has no node yet, so read the scheduler's reason.",
            correct: false,
            explanation:
              "For an image pull failure, you find a node named in the Pod description. The scheduler's reason is the first check when a Pod has no node assignment and a scheduling event.",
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
    id: 'k8s-basics-1-2-r2-next-check-by-symptom',
    number: 3,
    title: 'Pick the Next Check From What You See',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your checkout Pods fail in different ways, and you want the right first check for each. A Pod with no node assignment and a scheduling event calls for the scheduler\'s reason before changing the image. A Pod on a node whose container waits on an image pull calls for its Events and the image the container requested. A running container whose readiness condition stays false calls for the readiness probe results, the configured test of whether it can accept traffic. A container that started and then restarted calls for its last termination state and kubectl logs with --previous, for the preceding instance. The Pod phase alone cannot distinguish these cases: a Pod without a node and a Pod whose image will not pull may both be Pending.',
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
        id: 'k8s-basics-1-2-r2-next-check-by-symptom-q1',
        prompt:
          'A checkout container restarted, and what it prints now is its startup output. You know it ran for a while before. What do you read next?',
        options: [
          {
            id: 'a',
            label: 'The readiness probe results for that container',
            correct: false,
            explanation:
              'Readiness probe results tell you whether the container can accept traffic; your container restarted, so its last termination state and previous logs come first.',
          },
          {
            id: 'b',
            label: "The scheduler's reason for that container's Pod",
            correct: false,
            explanation:
              "The scheduler's reason fits a Pod with no node assignment and a scheduling event; your container already ran, so its last termination state and previous logs come first.",
          },
          {
            id: 'c',
            label: 'Logs from the previous container instance',
            correct: true,
            explanation:
              'kubectl logs with --previous shows you the preceding instance\'s output, and the Pod description adds its last termination state and events if you need more evidence.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-2-r2-next-check-by-symptom-q2',
        prompt:
          'Two checkout Pods are Pending. One has no node assignment. The other is on a node and reports ErrImagePull. What do you read first for the Pod without a node?',
        options: [
          {
            id: 'a',
            label: "The scheduler's reason in its events",
            correct: true,
            explanation:
              "Your Pod has no node assignment, which points to scheduling, so the scheduler's reason comes before changing the image.",
          },
          {
            id: 'b',
            label: 'The image its waiting container requested',
            correct: false,
            explanation:
              'That is the check for your other Pod, which reached a node and reports ErrImagePull; its Events and requested image explain the pull failure.',
          },
          {
            id: 'c',
            label: "Its phase, compared with the other Pod's",
            correct: false,
            explanation:
              'Both Pods may be Pending, so the phase alone cannot distinguish your two failures; node assignment points you to the scheduler events.',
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
    id: 'k8s-basics-1-2-r2-filter-then-format',
    number: 4,
    title: 'Let the Server Filter, Then Pick the Fields',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are writing a script that needs some Pods from every namespace, and you want the right kind of kubectl output. Kubernetes returns objects with named fields, and each output format answers a different question about them. -o wide adds columns to the ordinary listing. -o yaml shows the object and its nesting, and -o json gives a program JSON to read. -o jsonpath extracts fields, for example one name per line. Choosing objects and shaping output happen in different places. The API server filters a list by label or supported field before it returns results, as with --field-selector=status.phase=Pending. JSONPath then picks fields from the returned objects, and --sort-by asks kubectl to order them. So a script selects the objects it needs and extracts explicit fields, while the default table suits a quick look.',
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
        id: 'k8s-basics-1-2-r2-filter-then-format-q1',
        prompt:
          'Your script needs the Pending Pods from every namespace. Which part of a kubectl get command makes the API server send back just those Pods?',
        options: [
          {
            id: 'a',
            label: 'A --sort-by on the phase field',
            correct: false,
            explanation:
              '--sort-by asks kubectl to order the results it receives, so your list is ordered, not filtered. A field selector is what the API server applies before returning the list.',
          },
          {
            id: 'b',
            label: 'A field selector on the phase field',
            correct: true,
            explanation:
              'The API server applies a field selector such as status.phase=Pending before it returns the list, so your script receives just the Pending Pods.',
          },
          {
            id: 'c',
            label: 'A JSONPath that reads the phase field',
            correct: false,
            explanation:
              'JSONPath picks fields from the objects the server already returned, so it shapes your output but does not choose which Pods come back.',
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
    id: 'k8s-basics-1-2-r2-preview-before-write',
    number: 5,
    title: 'Preview a Change Before It Lands',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are about to apply a change and want to see what it would do before Kubernetes stores it. You can preview it at two layers. --dry-run=client -o yaml shows the object kubectl generates. --dry-run=server on apply sends the request to the API server for validation and applicable admission checks, without persisting the result; if that preview fails, the reason the API server returned is where you start. kubectl diff shows the difference between the live objects and their form after your file is applied. Its exit codes carry meaning: 0 means no difference, 1 means differences, and greater than 1 means an error. A nonzero diff exit is not a failed validation.',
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
        id: 'k8s-basics-1-2-r2-preview-before-write-q1',
        prompt:
          'You run kubectl diff on a reviewed manifest, and the command exits with 1. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The manifest failed validation on the API server.',
            correct: false,
            explanation:
              'A nonzero diff exit does not mean your manifest failed validation: exit 1 reports differences, and an error gives a code greater than 1.',
          },
          {
            id: 'b',
            label: 'Applying the file would change the live objects.',
            correct: true,
            explanation:
              'Exit 1 means kubectl diff found differences between the live objects and their applied form, and its output shows you what would change.',
          },
          {
            id: 'c',
            label: 'kubectl hit an error while comparing the objects.',
            correct: false,
            explanation:
              'An error gives an exit code greater than 1, while your exit 1 reports differences between the live objects and their applied form.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [KUBECTL_APPLY, KUBECTL_DIFF, API_CONCEPTS, KUBECTL_CREATE_DEPLOYMENT],
  },
  {
    id: 'k8s-basics-1-2-r2-who-owns-the-field',
    number: 6,
    title: 'Settle Who Owns a Field Before You Change It',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You want to apply a manifest to a shared Deployment, and another workflow also sets some of its fields. Server-Side Apply (apply with --server-side) records which field manager owns which fields, and an apply that would change a field another manager owns can report a conflict. Suppose your scaling automation owns spec.replicas and your proposed manifest tries to change it. The conflict tells you that two workflows want to set the replica count. The decision it asks for is who should manage that field, made after you check who owns it and before anyone changes ownership.',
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
        id: 'k8s-basics-1-2-r2-who-owns-the-field-q1',
        prompt:
          'A Server-Side Apply preview of a shared Deployment reports a conflict on spec.replicas, which your scaling automation manages. What do you do next?',
        options: [
          {
            id: 'a',
            label: 'Agree which workflow should set the replica count.',
            correct: true,
            explanation:
              'The conflict shows you that another manager owns the field, so the open question is which workflow should set it, settled before anyone changes ownership.',
          },
          {
            id: 'b',
            label: 'Apply anyway, and the newer manifest takes over.',
            correct: false,
            explanation:
              'An apply that would change a field another manager owns can report a conflict instead of taking over, as yours did, and which workflow sets the count is still undecided.',
          },
          {
            id: 'c',
            label: "Change the field's owner so your count is used.",
            correct: false,
            explanation:
              'Changing ownership first skips the decision your conflict is asking for: who should manage the replica count, agreed before ownership changes.',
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
