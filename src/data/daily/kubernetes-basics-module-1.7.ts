/**
 * Daily Dojo pack for Kubernetes Basics Module 1.7 (Namespaces and Labels), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order. Every idea,
 * example, correct option and explanation rests on SUPPORTED claims of the accepted Kubernetes Basics 1.7
 * claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.7-namespaces-labels/';
const LAB_ID = 'Hands-On Exercise: A namespace budget and a canary';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-a-namespace-budget-and-a-canary`;

const SECTION_NAMESPACES = {
  anchor: 'namespaces-set-the-scope-of-api-operations',
  title: 'Namespaces set the scope of API operations',
};
const SECTION_LABELS = {
  anchor: 'labels-describe-identity-and-selectors-define-membership',
  title: 'Labels describe identity and selectors define membership',
};
const SECTION_ANNOTATIONS = {
  anchor: 'annotations-hold-context-for-an-object-youve-already-found',
  title: "Annotations hold context for an object you've already found",
};
const SECTION_QUOTAS = {
  anchor: 'limitranges-set-defaults-and-resourcequotas-count-totals',
  title: 'LimitRanges set defaults and ResourceQuotas count totals',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const NAMESPACES = {
  title: 'Kubernetes documentation: Namespaces',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/',
};
const KUBECONFIG = {
  title: 'Kubernetes documentation: Organizing Cluster Access Using kubeconfig Files',
  url: 'https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/',
};
const MULTIPLE_CLUSTERS = {
  title: 'Kubernetes documentation: Configure Access to Multiple Clusters',
  url: 'https://kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/',
};
const KUBECTL_GET = {
  title: 'kubectl reference: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const OBJECT_NAMES = {
  title: 'Kubernetes documentation: Object Names and IDs',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/names/',
};
const RBAC = {
  title: 'Kubernetes documentation: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};
const MULTI_TENANCY = {
  title: 'Kubernetes documentation: Multi-tenancy',
  url: 'https://kubernetes.io/docs/concepts/security/multi-tenancy/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes documentation: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const LABELS = {
  title: 'Kubernetes documentation: Labels and Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
};
const SERVICE = {
  title: 'Kubernetes documentation: Service',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const SERVICE_API = {
  title: 'Kubernetes API reference: Service',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes documentation: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const REPLICASET = {
  title: 'Kubernetes documentation: ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const ANNOTATIONS = {
  title: 'Kubernetes documentation: Annotations',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/annotations/',
};
const RESOURCES = {
  title: 'Kubernetes documentation: Resource Management for Pods and Containers',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const LIMIT_RANGE = {
  title: 'Kubernetes documentation: Limit Ranges',
  url: 'https://kubernetes.io/docs/concepts/policy/limit-range/',
};
const RESOURCE_QUOTAS = {
  title: 'Kubernetes documentation: Resource Quotas',
  url: 'https://kubernetes.io/docs/concepts/policy/resource-quotas/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const ADMISSION = {
  title: 'Kubernetes documentation: Admission Control in Kubernetes',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
};
const CPU_DEFAULT_NAMESPACE = {
  title: 'Kubernetes documentation: Configure Default CPU Requests and Limits for a Namespace',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/',
};
const ASSIGN_CPU = {
  title: 'Kubernetes documentation: Assign CPU Resources to Containers and Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/assign-cpu-resource/',
};
const CONFIG_FLAGS = {
  title: 'Kubernetes cli-runtime v0.37.0 source: kubectl configuration flags',
  url: 'https://raw.githubusercontent.com/kubernetes/cli-runtime/v0.37.0/pkg/genericclioptions/config_flags.go',
};
const CLIENTCMD_TYPES = {
  title: 'Kubernetes client-go v0.37.0 source: kubeconfig types',
  url: 'https://raw.githubusercontent.com/kubernetes/client-go/v0.37.0/tools/clientcmd/api/types.go',
};
const CLIENT_CONFIG = {
  title: 'Kubernetes client-go v0.37.0 source: client configuration',
  url: 'https://raw.githubusercontent.com/kubernetes/client-go/v0.37.0/tools/clientcmd/client_config.go',
};
const CORE_TYPES = {
  title: 'Kubernetes v1.37.0 source: core/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/core/v1/types.go`,
};
const META_TYPES = {
  title: 'Kubernetes v1.37.0 source: meta/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go`,
};
const SELECTOR_SOURCE = {
  title: 'Kubernetes v1.37.0 source: label selectors',
  url: `${K8S_SOURCE}/staging/src/k8s.io/apimachinery/pkg/labels/selector.go`,
};
const ENDPOINTSLICE_CONTROLLER = {
  title: 'Kubernetes v1.37.0 source: EndpointSlice controller',
  url: `${K8S_SOURCE}/pkg/controller/endpointslice/endpointslice_controller.go`,
};
const CORE_VALIDATION = {
  title: 'Kubernetes v1.37.0 source: core API validation',
  url: `${K8S_SOURCE}/pkg/apis/core/validation/validation.go`,
};
const CONTROLLER_UTILS = {
  title: 'Kubernetes v1.37.0 source: controller utilities',
  url: `${K8S_SOURCE}/pkg/controller/controller_utils.go`,
};
const REPLICASET_CONTROLLER = {
  title: 'Kubernetes v1.37.0 source: ReplicaSet controller',
  url: `${K8S_SOURCE}/pkg/controller/replicaset/replica_set.go`,
};
const LIMITRANGER = {
  title: 'Kubernetes v1.37.0 source: LimitRanger admission plugin',
  url: `${K8S_SOURCE}/plugin/pkg/admission/limitranger/admission.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-7-r1-namespace-from-the-context',
    number: 1,
    title: 'The Namespace a Command Uses',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You run kubectl against a shared cluster and need to know which namespace the command acts on. For kubectl using a kubeconfig, the context selects a cluster, credentials and, optionally, a namespace. An explicit namespace flag overrides the context\'s namespace, and a context without a namespace defaults to default. A command with -n targets that namespace without changing the saved context. A command without an explicit namespace can inherit one from the kubeconfig context, which is how an object can appear in a different environment from the one you intended.',
    workedExample: {
      title: 'One context, two commands',
      language: 'text',
      code:
        'current context                 namespace staging\n' +
        'kubectl get pods                ->  Pods in staging\n' +
        'kubectl get pods -n production  ->  Pods in production; the saved context still names staging',
      takeaway:
        'The flag decides the namespace for that one command, and a command without it inherits the namespace the context names.',
    },
    checks: [
      {
        id: 'k8s-basics-1-7-r1-namespace-from-the-context-q1',
        prompt:
          'Your current kubeconfig context names the namespace staging. A moment ago you ran kubectl get pods -n production. Now you run kubectl get pods with no namespace flag. Which namespace does this command read?',
        options: [
          {
            id: 'a',
            label: 'default, as the command names no namespace',
            correct: false,
            explanation:
              'A context without a namespace defaults to default. This context names staging, so the command inherits staging.',
          },
          {
            id: 'b',
            label: 'production, as -n changed the saved context',
            correct: false,
            explanation:
              'A command with -n targets that namespace without changing the saved context, so the next command without a flag reads the context\'s namespace again.',
          },
          {
            id: 'c',
            label: 'staging, as the saved context names it',
            correct: true,
            explanation:
              'With no explicit namespace flag, the command inherits the namespace the kubeconfig context names, and the earlier -n production did not change it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_NAMESPACES.anchor,
    parentSectionTitle: SECTION_NAMESPACES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NAMESPACES, KUBECONFIG, MULTIPLE_CLUSTERS, KUBECTL_GET, CONFIG_FLAGS, CLIENTCMD_TYPES, CLIENT_CONFIG],
  },
  {
    id: 'k8s-basics-1-7-r1-what-a-namespace-scopes',
    number: 2,
    title: 'What a Namespace Separates',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You are deciding what a namespace actually separates for two teams on one cluster. A namespace scopes namespaced object names: a Service named redis can exist in both frontend and backend, and within one namespace two Services cannot share that name. Pods, Services, Deployments, ConfigMaps, Secrets and Roles are namespaced; Nodes, PersistentVolumes and ClusterRoles have cluster scope. A RoleBinding grants permissions within its own namespace, even when it references a ClusterRole, while a ClusterRoleBinding grants permissions from a ClusterRole across the cluster. Namespaces alone provide no network isolation, and Pods in different namespaces can still run on the same node.',
    workedExample: {
      title: 'Two namespaces, one cluster',
      language: 'text',
      code:
        'Cluster-scoped:  Node worker-1, PersistentVolume reports\n' +
        'Namespace test:  Pod client, Service redis, Role test-reader\n' +
        'Namespace prod:  Pod api,    Service redis, Role prod-reader',
      takeaway:
        'The two redis Services are distinct API objects because each namespace scopes its own names, while the Node and the PersistentVolume belong to the cluster as a whole.',
    },
    checks: [
      {
        id: 'k8s-basics-1-7-r1-what-a-namespace-scopes-q1',
        prompt:
          'A developer\'s one binding, a RoleBinding in namespace payments-dev, references a ClusterRole that allows deleting Pods. No other binding grants them anything. Where can they delete Pods?',
        options: [
          {
            id: 'a',
            label: 'Across the cluster, as the binding names a ClusterRole',
            correct: false,
            explanation:
              'A ClusterRoleBinding grants a ClusterRole\'s permissions across the cluster. A binding in one namespace grants them within that namespace, even when it references a ClusterRole.',
          },
          {
            id: 'b',
            label: 'Within the binding\'s namespace, as it is not cluster-wide',
            correct: true,
            explanation:
              'A RoleBinding grants permissions within its own namespace, even when it references a ClusterRole, so a binding in payments-dev alone does not grant deletion in another namespace.',
          },
          {
            id: 'c',
            label: 'In no namespace, as a ClusterRole needs a cluster-wide binding',
            correct: false,
            explanation:
              'A RoleBinding can reference a ClusterRole. It then grants that role\'s permissions within the RoleBinding\'s own namespace.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_NAMESPACES.anchor,
    parentSectionTitle: SECTION_NAMESPACES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [OBJECT_NAMES, NAMESPACES, RBAC, CORE_TYPES, MULTI_TENANCY, NETWORK_POLICIES],
  },
  {
    id: 'k8s-basics-1-7-r1-selectors-and-absent-keys',
    number: 3,
    title: 'What a Selector Includes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are choosing which Pods a Service or a query should select. A label is a key-value string pair on object metadata, and a selector matches objects by their labels; a Service with a selector uses matching Pods in its own namespace for endpoints. Requirements separated by commas are combined with AND. A Pod without the key needs care: tier!=frontend matches a value other than frontend or an absent key, tier notin (cache) matches a value outside the list or an absent key, and a bare key such as release matches when the key exists. Membership is not traffic share. A Service selecting app=web can include ready Pods with version=v1 and version=v2, adding version=v1 to its selector excludes the v2 Pods, and an endpoint count does not establish a percentage of requests.',
    workedExample: {
      title: 'A Pod with no tier label',
      language: 'text',
      code:
        'Pod labels:                         release=true   (no tier label)\n' +
        'tier notin (cache),release          ->  matches: tier is absent, release exists\n' +
        'tier,tier notin (cache),release     ->  no match: the separate tier requirement needs the key',
      takeaway:
        'An absent key satisfies notin, so requiring the key itself takes a separate presence requirement.',
    },
    checks: [
      {
        id: 'k8s-basics-1-7-r1-selectors-and-absent-keys-q1',
        prompt:
          'A Pod has the label release=true and no tier label. Does the selector tier notin (cache),release include it?',
        options: [
          {
            id: 'a',
            label: 'Yes, as notin also matches an absent tier key',
            correct: true,
            explanation:
              'tier notin (cache) matches the absent key, release matches the existing key, and the two requirements combine with AND, so the Pod is included.',
          },
          {
            id: 'b',
            label: 'No, as notin needs the tier key to be present',
            correct: false,
            explanation:
              'Set exclusion matches a value outside the list or an absent key. Requiring the key takes a separate tier requirement.',
          },
          {
            id: 'c',
            label: 'No, as release needs a value to match against',
            correct: false,
            explanation:
              'A bare key such as release is a presence requirement: it matches when the key exists, whatever its value.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-7-r1-selectors-and-absent-keys-q2',
        prompt:
          'A Service selects app=web. In the Service\'s namespace, three ready Pods with version=v1 and one ready Pod with version=v2 each carry app=web. What does that establish about the v2 Pod?',
        options: [
          {
            id: 'a',
            label: 'That it receives a quarter of the requests',
            correct: false,
            explanation:
              'An endpoint count describes membership. The set of eligible endpoints alone does not determine the request distribution.',
          },
          {
            id: 'b',
            label: 'That it is one of the Service\'s backends',
            correct: true,
            explanation:
              'A Service uses matching Pods in its own namespace for endpoints, and app=web matches the ready v1 and v2 Pods, so the v2 Pod is a member. Membership is not a percentage of requests.',
          },
          {
            id: 'c',
            label: 'That it is outside the Service\'s backends',
            correct: false,
            explanation:
              'The selector names app=web and no version, so it includes ready Pods of both versions. Adding version=v1 to the selector is what would exclude the v2 Pod.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LABELS.anchor,
    parentSectionTitle: SECTION_LABELS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      LABELS,
      SERVICE,
      DEPLOYMENT,
      REPLICASET,
      ENDPOINTSLICE_CONTROLLER,
      SELECTOR_SOURCE,
      KUBECTL_GET,
      ENDPOINT_SLICES,
      SERVICE_API,
    ],
  },
  {
    id: 'k8s-basics-1-7-r1-label-or-annotation',
    number: 4,
    title: 'Label or Annotation',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a piece of metadata, such as a team name, a build identifier or a runbook address, and you need to decide whether it is a label or an annotation. Both live under object metadata, but label selectors read labels. Annotations attach information such as a build identifier, runbook or tool-specific configuration without participating in label selection, and both annotation keys and annotation values are strings. If a team key sits under annotations, a selector for team=analytics misses the Pod, while a tool can still read an annotation after discovering the Pod. A label earns its place through a selection or grouping purpose, such as a cost-center label a billing tool reads. A value that a tool or operator only needs after finding the object fits an annotation, with a tool-owned prefix for tool-specific annotations.',
    workedExample: {
      title: 'Metadata on a reporting Pod',
      language: 'text',
      code:
        'labels:       app: reporting   team: analytics   cost-center: finance-ops\n' +
        'annotations:  build.example.com/commit: "3f2a9c1e7b4d"\n' +
        '              ops.example.com/runbook: "https://example.com/runbooks/reporting"\n' +
        'label selector team=analytics, same namespace   ->  matches this Pod',
      takeaway:
        'The team label serves queries, the cost-center label serves grouping when a billing tool reads it, and a tool reads the commit and runbook annotations once it has found the Pod.',
    },
    checks: [
      {
        id: 'k8s-basics-1-7-r1-label-or-annotation-q1',
        prompt:
          "A Pod's YAML has team: analytics under annotations and no team label. A label query for team=analytics in the Pod's namespace does not return it. Why?",
        options: [
          {
            id: 'a',
            label: 'Annotations do not hold values as strings',
            correct: false,
            explanation:
              'Both annotation keys and annotation values are strings. The query misses the Pod because label selectors read labels.',
          },
          {
            id: 'b',
            label: 'An equality label query does not match a team key',
            correct: false,
            explanation:
              'With team as a label, a selector for team=analytics matches. The same selector misses the Pod once team moves into annotations.',
          },
          {
            id: 'c',
            label: 'A label selector does not read annotations',
            correct: true,
            explanation:
              'If the key is under annotations, the label selector cannot match it. Annotations do not participate in label selection.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-7-r1-label-or-annotation-q2',
        prompt:
          'An alerting controller needs a contact email address after it finds a Deployment. Operators do not filter Deployments by that address. Where does the address belong?',
        options: [
          {
            id: 'a',
            label: 'In a tool-owned annotation on the Deployment',
            correct: true,
            explanation:
              'The controller reads the metadata on a Deployment it already found, so the address fits an annotation, under a tool-owned prefix.',
          },
          {
            id: 'b',
            label: 'In a label on the Deployment it finds',
            correct: false,
            explanation:
              'Operators do not filter by the address, so a label has no selection purpose here, and an email address contains @, which is outside the characters allowed in a label value.',
          },
          {
            id: 'c',
            label: 'In an unprefixed annotation on the Deployment',
            correct: false,
            explanation:
              'An annotation fits, but a tool-specific annotation takes a tool-owned prefix, which this one lacks.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ANNOTATIONS.anchor,
    parentSectionTitle: SECTION_ANNOTATIONS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ANNOTATIONS, LABELS, META_TYPES],
  },
  {
    id: 'k8s-basics-1-7-r1-refused-at-admission',
    number: 5,
    title: 'Refused Before Scheduling',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your rollout has fewer Pods than requested in a namespace with a CPU budget, and you need to know where the missing Pods went. When a Pod create request would exceed the quota, the API server rejects it with a forbidden error before the scheduler can place that Pod. A LimitRange can set missing container requests and limits, and its defaults take effect before the ResourceQuota check counts the Pod. A Deployment create request can succeed even if there is insufficient quota for the ReplicaSet to create all its Pods; the controller\'s attempt can produce a FailedCreate Event, and a rejected Pod has no scheduling status to inspect. LimitRange defaults apply to new Pods; adding a LimitRange does not rewrite existing Pods.',
    workedExample: {
      title: 'A CPU budget of four cores',
      language: 'text',
      code:
        'LimitRange   default CPU request 500m per container\n' +
        'Quota        requests.cpu: 4  (4000m), no other usage\n' +
        'Pods 1-8     8 x 500m = 4000m  ->  fit, if the other admission checks pass\n' +
        'Pod 9        4500m             ->  exceeds the quota, create request rejected',
      takeaway:
        'The ninth create request is refused before scheduling, so the evidence is a create failure, not a Pending Pod.',
    },
    checks: [
      {
        id: 'k8s-basics-1-7-r1-refused-at-admission-q1',
        prompt:
          'In a namespace with no other usage, a LimitRange defaults each container\'s CPU request to 500m and a ResourceQuota allows 4 CPU in requests. A Deployment of single-container Pods that set no CPU request scales to nine replicas. What happens to the ninth Pod?',
        options: [
          {
            id: 'a',
            label: 'It is created and waits as Pending for a node',
            correct: false,
            explanation:
              'A create request over the quota is rejected before the scheduler can place the Pod, so no Pod is left Pending.',
          },
          {
            id: 'b',
            label: 'It is refused at admission, before scheduling',
            correct: true,
            explanation:
              'The LimitRange gives each Pod a 500m request before the quota counts it. Eight Pods reach 4000m, and the ninth exceeds the budget, so its create request is rejected.',
          },
          {
            id: 'c',
            label: 'It is admitted, since the quota skips defaults',
            correct: false,
            explanation:
              'LimitRange defaults take effect before the ResourceQuota check counts the Pod, so the quota counts the ninth Pod\'s defaulted 500m request.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-7-r1-refused-at-admission-q2',
        prompt:
          'A LimitRange with a default CPU limit is added to a namespace whose running Pods have no CPU limits. What happens to those running Pods?',
        options: [
          {
            id: 'a',
            label: 'They gain the default limit in place',
            correct: false,
            explanation:
              'Adding a LimitRange does not rewrite existing Pods. An existing Pod\'s specification remains as it was.',
          },
          {
            id: 'b',
            label: 'They are replaced by Pods with the default',
            correct: false,
            explanation:
              'Adding a LimitRange leaves an existing Pod\'s specification as it was. Replacement Pods come from a change such as a Deployment template change, and those that omit the limit get the default when created.',
          },
          {
            id: 'c',
            label: 'They keep the specifications they had',
            correct: true,
            explanation:
              'New Pods that omit the relevant limit receive the default when they are created. An existing Pod\'s specification remains as it was.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_QUOTAS.anchor,
    parentSectionTitle: SECTION_QUOTAS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      RESOURCE_QUOTAS,
      ADMISSION,
      LIMIT_RANGE,
      CORE_VALIDATION,
      LIMITRANGER,
      RESOURCES,
      POD_LIFECYCLE,
      CONTROLLER_UTILS,
      REPLICASET_CONTROLLER,
      ASSIGN_CPU,
      DEPLOYMENT,
      CPU_DEFAULT_NAMESPACE,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_7_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.7',
  title: 'Namespaces and Labels',
  subtitle: 'Know which namespace a command uses, what a selector includes, and why a Pod is refused before scheduling.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.7: Namespaces and Labels',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
