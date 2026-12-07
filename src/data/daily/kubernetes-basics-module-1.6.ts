/**
 * Daily Dojo pack for Kubernetes Basics Module 1.6 (ConfigMaps and Secrets), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Kubernetes Basics 1.6 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.6-configmaps-secrets/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_WHY = {
  anchor: 'why-this-module-matters',
  title: 'Why This Module Matters',
};
const SECTION_ANATOMY = {
  anchor: 'object-anatomy-and-api-boundaries',
  title: 'Object anatomy and API boundaries',
};
const SECTION_CREATING = {
  anchor: 'creating-configmaps-and-secrets',
  title: 'Creating ConfigMaps and Secrets',
};
const SECTION_CONSUMING = {
  anchor: 'consuming-values-in-pods',
  title: 'Consuming values in Pods',
};
const SECTION_PROTECTS = {
  anchor: 'what-protects-a-secret',
  title: 'What protects a Secret?',
};
const SECTION_IMMUTABLE = {
  anchor: 'immutability-and-rollout-strategy',
  title: 'Immutability and rollout strategy',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const CONFIGMAP = {
  title: 'Kubernetes documentation: ConfigMaps',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/',
};
const SECRET_API = {
  title: 'Kubernetes API reference: Secret',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/',
};
const SECRETS_GOOD_PRACTICES = {
  title: 'Kubernetes documentation: Good practices for Kubernetes Secrets',
  url: 'https://kubernetes.io/docs/concepts/security/secrets-good-practices/',
};
const NAMESPACES = {
  title: 'Kubernetes documentation: Namespaces',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/',
};
const IMAGES = { title: 'Kubernetes documentation: Images', url: 'https://kubernetes.io/docs/concepts/containers/images/' };
const STATIC_POD = {
  title: 'Kubernetes documentation: Create static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};
const CONFIGURE_POD_CONFIGMAP = {
  title: 'Kubernetes documentation: Configure a Pod to Use a ConfigMap',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/',
};
const POD_LIFECYCLE = {
  title: 'Kubernetes documentation: Pod Lifecycle',
  url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
};
const MANAGING_SECRET_KUBECTL = {
  title: 'Kubernetes documentation: Managing Secrets using kubectl',
  url: 'https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/',
};
const RFC4648 = { title: 'RFC 4648: The Base16, Base32, and Base64 Data Encodings', url: 'https://www.rfc-editor.org/rfc/rfc4648' };
const VOLUMES = { title: 'Kubernetes documentation: Volumes', url: 'https://kubernetes.io/docs/concepts/storage/volumes/' };
const PROJECTED_VOLUMES = {
  title: 'Kubernetes documentation: Projected Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
};
const DISTRIBUTE_CREDENTIALS = {
  title: 'Kubernetes documentation: Distribute Credentials Securely Using Secrets',
  url: 'https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/',
};
const RBAC_GOOD_PRACTICES = {
  title: 'Kubernetes documentation: Role Based Access Control Good Practices',
  url: 'https://kubernetes.io/docs/concepts/security/rbac-good-practices/',
};
const ENCRYPT_DATA = {
  title: 'Kubernetes documentation: Encrypting Confidential Data at Rest',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/',
};
const KMS_PROVIDER = {
  title: 'Kubernetes documentation: Using a KMS provider for data encryption',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/kms-provider/',
};
const DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const WEBSITE_SECRET = {
  title: 'Kubernetes website source: Secrets concept page',
  url: 'https://raw.githubusercontent.com/kubernetes/website/7ed77d72f3314a6b144448b473b94e7845973fdc/content/en/docs/concepts/configuration/secret.md',
};
const CORE_TYPES = {
  title: 'Kubernetes v1.37.0 source: core/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/core/v1/types.go`,
};
const KUBELET_PODS = {
  title: 'Kubernetes v1.37.0 source: kubelet Pods',
  url: `${K8S_SOURCE}/pkg/kubelet/kubelet_pods.go`,
};
const KUBERUNTIME_CONTAINER = {
  title: 'Kubernetes v1.37.0 source: kubelet container runtime manager',
  url: `${K8S_SOURCE}/pkg/kubelet/kuberuntime/kuberuntime_container.go`,
};
const CONFIGMAP_VOLUME = {
  title: 'Kubernetes v1.37.0 source: ConfigMap volume plugin',
  url: `${K8S_SOURCE}/pkg/volume/configmap/configmap.go`,
};
const SECRET_VOLUME = {
  title: 'Kubernetes v1.37.0 source: Secret volume plugin',
  url: `${K8S_SOURCE}/pkg/volume/secret/secret.go`,
};
const WATCH_MANAGER = {
  title: 'Kubernetes v1.37.0 source: kubelet watch-based manager',
  url: `${K8S_SOURCE}/pkg/kubelet/util/manager/watch_based_manager.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-6-r1-same-image-per-namespace',
    number: 1,
    title: 'Same Image, Different Settings',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Your web service already runs in staging, and production needs a different database endpoint and credential. You can keep the same image reference and let each namespace supply its own values. Rebuilding the image for each environment would make the application release depend on the configuration change. Ordinary configuration, such as a log level or a settings file, goes in a ConfigMap; sensitive values, such as a password, token or private key, go in a Secret, so the two can follow different review paths. When the object and key names stay the same in every environment, one Pod template works in each namespace.',
    workedExample: {
      title: 'One template, two namespaces',
      language: 'text',
      code:
        'staging     ConfigMap app-config  LOG_LEVEL      Secret app-secret  DB_PASS\n' +
        'production  ConfigMap app-config  LOG_LEVEL      Secret app-secret  DB_PASS\n' +
        'Pod template (both)   same image, refers to app-config and app-secret by name',
      takeaway:
        'Each namespace holds its own values under the same names and keys, so the same image and the same references work in both environments.',
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-same-image-per-namespace-q1',
        prompt:
          'A workload runs the same image in staging and production, and the two need different settings and a different database password. What should vary by namespace?',
        options: [
          {
            id: 'a',
            label: 'A separate image built for each environment',
            correct: false,
            explanation:
              'Rebuilding the image for each environment ties the application release to a configuration change. The image can stay the same while each namespace supplies its own values.',
          },
          {
            id: 'b',
            label: 'One Secret per namespace for settings and password',
            correct: false,
            explanation:
              'Ordinary settings and credentials belong on different review paths: settings in a ConfigMap, the password in a Secret.',
          },
          {
            id: 'c',
            label: 'A ConfigMap and a Secret per namespace, matching keys',
            correct: true,
            explanation:
              'Ordinary settings go in a ConfigMap and the credential in a Secret in each workload namespace. Consistent names and keys let the Pod template use the same references.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WHY.anchor,
    parentSectionTitle: SECTION_WHY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONFIGMAP, NAMESPACES, IMAGES, SECRETS_GOOD_PRACTICES, SECRET_API],
  },
  {
    id: 'k8s-basics-1-6-r1-find-the-missing-input',
    number: 2,
    title: 'Find the Missing Input',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      "Your Pod is stuck waiting, or its container reports CreateContainerConfigError, and you need to know which input is missing. Ordinary Pod references to ConfigMaps and Secrets resolve in the Pod's own namespace, so a reference does not find an object that exists only in another namespace. A required environment reference whose object or key is missing can cause CreateContainerConfigError, and a missing required volume source can prevent the mount and leave the Pod waiting; the waiting state alone does not say which reference is missing. Marking a reference optional: true lets the kubelet skip that input, so the container can start, but an application that cannot run without the value still lacks it. A static Pod does not help: it is managed directly by a kubelet and cannot refer to a ConfigMap or Secret at all.",
    workedExample: {
      title: 'An optional ConfigMap key',
      language: 'yaml',
      code:
        'env:\n' +
        '- name: MODE\n' +
        '  valueFrom:\n' +
        '    configMapKeyRef:\n' +
        '      name: app-config\n' +
        '      key: MODE\n' +
        '      optional: true',
      takeaway:
        'If MODE is missing, the kubelet skips this variable and the container can still start, which suits a setting the application can safely default.',
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-find-the-missing-input-q1',
        prompt:
          'Your Pod keeps waiting because the ConfigMap it refers to exists only in another namespace, and the application needs that setting. How can the application get it?',
        options: [
          {
            id: 'a',
            label: 'Make it a static Pod reading that namespace',
            correct: false,
            explanation:
              'A static Pod is managed directly by a kubelet and cannot refer to a ConfigMap in the API at all.',
          },
          {
            id: 'b',
            label: "Supply it in the Pod's own namespace",
            correct: true,
            explanation:
              "A normal reference looks only in the Pod's namespace, so the setting has to come from that namespace through its regular configuration source.",
          },
          {
            id: 'c',
            label: 'Mark the reference optional so it starts',
            correct: false,
            explanation:
              'Optional lets the container start without the value, so the application would still lack the setting it needs.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-6-r1-find-the-missing-input-q2',
        prompt:
          'MODE reaches your container only through one ConfigMap key reference, and that key is missing. The service refuses to start without MODE. Would marking the reference optional restore the service?',
        options: [
          {
            id: 'a',
            label: 'Yes. The container starts and the service runs.',
            correct: false,
            explanation:
              'Kubernetes can start the container with the optional input absent, but the application still needs the setting, so the service keeps refusing to start.',
          },
          {
            id: 'b',
            label: 'Yes. The kubelet adds MODE once the key exists.',
            correct: false,
            explanation:
              'An environment variable that was absent when the container started stays absent in that container.',
          },
          {
            id: 'c',
            label: 'No. The container may run, but MODE stays unset.',
            correct: true,
            explanation:
              'Optional lets the kubelet skip the input, so the container can start without MODE, while the service still needs the value itself.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ANATOMY.anchor,
    parentSectionTitle: SECTION_ANATOMY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      CONFIGMAP,
      CORE_TYPES,
      STATIC_POD,
      KUBERUNTIME_CONTAINER,
      KUBELET_PODS,
      CONFIGMAP_VOLUME,
      POD_LIFECYCLE,
      CONFIGURE_POD_CONFIGMAP,
    ],
  },
  {
    id: 'k8s-basics-1-6-r1-secret-encoding',
    number: 3,
    title: 'Plaintext in, Base64 out',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      "You write a Secret by hand and want the service to receive exactly the bytes you meant. JSON and YAML represent a Secret's data values as base64. The write-only stringData field takes plaintext: the API merges it into data and returns only data on reads, and if both fields supply a key, stringData takes precedence. Both forms carry the same bytes, and an extra newline changes the bytes a consumer receives. If you paste plaintext into data instead, the API can reject the string as malformed base64, or, when the string happens to be valid base64, decode it into bytes you did not intend.",
    workedExample: {
      title: 'The same four bytes, written and read',
      language: 'text',
      code:
        'written   stringData:  DB_PASS: "demo"\n' +
        'read      data:        DB_PASS: ZGVtbw==',
      takeaway:
        'The value written as plaintext comes back base64-encoded under data, and both forms carry the same four bytes.',
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-secret-encoding-q1',
        prompt:
          'The API accepted a Secret, but the service cannot authenticate with it. The author had pasted an unencoded password into the data field. How can both be true?',
        options: [
          {
            id: 'a',
            label: 'The text was valid base64 and decoded to other bytes.',
            correct: true,
            explanation:
              'Some plaintext strings happen to be valid base64, and the API decodes them into bytes that differ from the intended value. The stringData field is where plaintext goes.',
          },
          {
            id: 'b',
            label: 'The API keeps data as plaintext, so it stored it fine.',
            correct: false,
            explanation:
              'Values in data are represented as base64, so the API treated the pasted text as encoded bytes, not as the password itself.',
          },
          {
            id: 'c',
            label: 'The API encoded the text, so the service got base64.',
            correct: false,
            explanation:
              'The data field takes the encoded form of the intended bytes, so the API decoded the pasted text instead of encoding it. Plaintext is accepted through stringData.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATING.anchor,
    parentSectionTitle: SECTION_CREATING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SECRET_API, CORE_TYPES, RFC4648, MANAGING_SECRET_KUBECTL],
  },
  {
    id: 'k8s-basics-1-6-r1-when-values-change',
    number: 4,
    title: 'Which Changes Need New Pods',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You change a ConfigMap or Secret and want to predict whether a running container sees the change. That depends on how the container reads the value: through one environment variable reference, through a bulk import with envFrom, or as files from a volume. A running container keeps the environment values it received when it started; containers created with the updated input get the new values. For an ordinary ConfigMap or Secret volume, the kubelet eventually updates the mounted files, with timing that depends on its sync period and cache propagation. A ConfigMap, Secret or projected volume mounted with subPath does not receive source updates: the existing mount stays stale, and a replacement Pod can mount the current value.',
    workedExample: {
      title: 'A log level changed while the Pod runs',
      language: 'text',
      code:
        'ConfigMap app-config         LOG_LEVEL changed from debug to info\n' +
        'Reading the ConfigMap        info\n' +
        'Existing container env       debug\n' +
        'Replacement Pod, same image  info at startup',
      takeaway:
        "The API object and the running container's environment disagree until a replacement Pod starts with the same image and reference and receives the new value.",
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-when-values-change-q1',
        prompt:
          "You change LOG_LEVEL in a ConfigMap. A running Pod imports that ConfigMap with envFrom. What does the existing container's environment hold now?",
        options: [
          {
            id: 'a',
            label: "The new value, after the kubelet's next sync",
            correct: false,
            explanation:
              'Eventual updates apply to files in an ordinary volume. Environment values are fixed when the container starts.',
          },
          {
            id: 'b',
            label: 'The old value, until a replacement starts',
            correct: true,
            explanation:
              'A running container keeps the environment it received at startup. A replacement Pod with the same image and reference receives the new value.',
          },
          {
            id: 'c',
            label: 'The new value, since the ConfigMap holds it',
            correct: false,
            explanation:
              "Reading the ConfigMap shows the new value, but the existing container's environment still shows the old one.",
          },
        ],
      },
      {
        id: 'k8s-basics-1-6-r1-when-values-change-q2',
        prompt:
          'A Secret changed, but a container still reads the original value from a subPath mount. What gets it the current value now?',
        options: [
          {
            id: 'a',
            label: 'Replace the Pod so a fresh mount is made',
            correct: true,
            explanation:
              'The existing subPath mount does not receive source updates, and a replacement Pod can mount the current value.',
          },
          {
            id: 'b',
            label: 'Wait for the kubelet to update the mounted file',
            correct: false,
            explanation:
              'The kubelet updates files in an ordinary volume, but an existing subPath mount does not receive source updates.',
          },
          {
            id: 'c',
            label: 'Edit the Secret again so the mount picks it up',
            correct: false,
            explanation:
              'The existing subPath mount does not receive source updates, however often the Secret changes.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CONSUMING.anchor,
    parentSectionTitle: SECTION_CONSUMING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      CONFIGMAP,
      CORE_TYPES,
      VOLUMES,
      DISTRIBUTE_CREDENTIALS,
      WEBSITE_SECRET,
      PROJECTED_VOLUMES,
      SECRET_VOLUME,
    ],
  },
  {
    id: 'k8s-basics-1-6-r1-what-protects-a-secret',
    number: 5,
    title: 'What Each Protection Covers',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      "You need to explain what keeps a Secret's value private, and what does not. Each layer addresses a different exposure. API authorization controls who can get, list or watch a Secret, and permission to create workloads in the same namespace can also grant indirect access to it. Kubernetes stores Secrets unencrypted in etcd by default; an administrator can configure encryption at rest, and the KMS v2 provider works with an external key management service. A process that receives the value can read it, and storage encryption cannot keep the application from exposing it in logs. A manifest sits outside these layers: a real stringData value, or an encoded data value, in a public file is exposed before it enters the cluster.",
    workedExample: {
      title: 'A synthetic value in a public file',
      language: 'text',
      code:
        'Public repository   app-secret.yaml   stringData: DB_PASS: "demo"\n' +
        'Cluster             stored Secret encrypted at rest; API reads authorized\n' +
        'Repository reader   reads DB_PASS: "demo" straight from the file',
      takeaway:
        "The reader recovers the value from the manifest itself, so neither the cluster's storage encryption nor its API authorization covers that copy.",
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-what-protects-a-secret-q1',
        prompt:
          'A cluster encrypts its stored Secrets with KMS v2 and authorizes who can read them through the API. A manifest with a real Secret value is committed to a public Git repository. Why can repository readers recover the value?',
        options: [
          {
            id: 'a',
            label: 'The KMS v2 encryption of that Secret failed',
            correct: false,
            explanation:
              'Encryption at rest protects selected API data stored in etcd, and Git is outside that protection, so it did not fail here.',
          },
          {
            id: 'b',
            label: 'Their API authorization let them read it',
            correct: false,
            explanation:
              'API authorization controls who can get, list or watch the Secret through the API. Repository readers recover the value from the manifest itself.',
          },
          {
            id: 'c',
            label: 'That copy sits outside both protections',
            correct: true,
            explanation:
              'A real value in a public manifest is exposed outside the cluster. Git is outside the protection of encryption at rest, so repository readers can recover it from the file.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PROTECTS.anchor,
    parentSectionTitle: SECTION_PROTECTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RBAC_GOOD_PRACTICES, ENCRYPT_DATA, KMS_PROVIDER, SECRETS_GOOD_PRACTICES, SECRET_API],
  },
  {
    id: 'k8s-basics-1-6-r1-immutable-release-input',
    number: 6,
    title: 'Immutable Inputs, Versioned Names',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      "Your release process ships a ConfigMap whose data changes only once per release, and you are deciding whether to make it immutable. Setting immutable: true prevents changes to a ConfigMap or Secret's data and cannot be reversed on that object; replacing the data under the same name means deleting and recreating it. In return, Kubernetes can close watches on immutable ConfigMaps and kubelets do not need to watch immutable Secrets, which can reduce API server load when many Pods mount them. When each release has its own object that the Pod template refers to, and the prior object stays while rollback is allowed, the data does not need to change in place. A setting that must change live fits a mutable directory mount with a verified reload path instead.",
    workedExample: {
      title: 'Two releases, two objects',
      language: 'text',
      code:
        'release 1   Pod template -> app-config-v1 (immutable)\n' +
        'release 2   Pod template -> app-config-v2 (immutable), v1 kept for rollback',
      takeaway:
        'Each release changes which object the Pod template names instead of editing data in place, and the prior object stays available for a rollback.',
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-immutable-release-input-q1',
        prompt:
          'Hundreds of Pods share a ConfigMap that changes once per release. Another setting needs a live reload. Which is the better candidate for an immutable object?',
        options: [
          {
            id: 'a',
            label: 'The shared one, under a new name each time',
            correct: true,
            explanation:
              'Kubelets can skip watches on immutable ConfigMaps, and with a new object for each release and the prior one kept while rollback is allowed, the data does not need to change in place.',
          },
          {
            id: 'b',
            label: 'The live-reload setting, so reloads stay stable',
            correct: false,
            explanation:
              'Immutability prevents changes to the data. A setting that must change live fits a mutable directory mount with a verified reload path.',
          },
          {
            id: 'c',
            label: 'Both, editing them in place when changes are due',
            correct: false,
            explanation:
              'The data of an immutable object cannot be changed in place, and the immutable setting cannot be reversed on that object; new data means a new or recreated object.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_IMMUTABLE.anchor,
    parentSectionTitle: SECTION_IMMUTABLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONFIGMAP, WEBSITE_SECRET, WATCH_MANAGER, DEPLOYMENT, CONFIGURE_POD_CONFIGMAP, PROJECTED_VOLUMES],
  },
];

export const KUBERNETES_BASICS_MODULE_1_6_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.6',
  title: 'ConfigMaps and Secrets',
  subtitle: 'Keep one image across environments, find a missing input, and know which changes need new Pods.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.6: ConfigMaps and Secrets',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
