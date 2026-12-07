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
      'A Pod can use the same image reference while its namespace supplies different settings. Rebuilding the image for each environment\'s values would make the application release depend on the configuration change. Ordinary configuration, such as a log level or a settings file, belongs in a ConfigMap. Sensitive values, such as a password, token or private key, belong in a Secret. Keep ordinary settings and credentials on different review paths, and keep the object and key names the same in every environment, so one Pod template works in each namespace.',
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
      "Ordinary Pod references to ConfigMaps and Secrets resolve in the Pod's own namespace. A required environment reference whose object or key is missing can cause CreateContainerConfigError, and a missing required volume source can prevent the mount and leave the Pod waiting; the waiting state alone does not say which reference is missing. Setting optional: true on a reference lets the kubelet skip that input and start the container if its other inputs are available, but an application that cannot run without the value still needs it. A static Pod is managed directly by a kubelet and cannot refer to a ConfigMap or Secret at all, so it cannot fix a namespace mismatch.",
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
          'A Pod keeps waiting, and the only copy of the ConfigMap it refers to is in another namespace. Would turning it into a static Pod fix it?',
        options: [
          {
            id: 'a',
            label: 'Yes. A static Pod can read the other namespace.',
            correct: false,
            explanation:
              'A static Pod is managed directly by a kubelet and cannot refer to a ConfigMap in the API at all.',
          },
          {
            id: 'b',
            label: "No. Supply it in the Pod's own namespace.",
            correct: true,
            explanation:
              "A normal reference looks only in the Pod's namespace, so the setting has to be supplied there through its regular configuration source.",
          },
          {
            id: 'c',
            label: 'No, but marking the reference optional would.',
            correct: false,
            explanation:
              'An optional reference lets the container start without the value. The application still lacks the setting it needs.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-6-r1-find-the-missing-input-q2',
        prompt:
          'A required MODE key is missing from a ConfigMap, and the service refuses to start without MODE. Would marking the reference optional restore the service?',
        options: [
          {
            id: 'a',
            label: 'Yes. The container starts and the service runs.',
            correct: false,
            explanation:
              'Kubernetes can start the container with the optional input absent, but the application still needs the setting. The repair is to supply the value.',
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
              'Optional lets the kubelet skip the input, so the container can start, but the service still needs MODE. Supply the required value instead.',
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
      "JSON and YAML represent a Secret's data values as base64. The write-only stringData field takes plaintext: the API merges it into data and returns only data on reads, and if both fields supply a key, stringData takes precedence. Both representations carry the same bytes, and an extra newline changes the bytes a consumer receives. Pasting plaintext into data is the trap. The API can reject the string as malformed base64, or, if the string happens to be valid base64, decode it into bytes you did not intend.",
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
              'Some plaintext strings happen to be valid base64, and the API decodes them into bytes that differ from the intended value. Plaintext belongs in stringData.',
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
            label: 'A stringData entry replaced the value in data.',
            correct: false,
            explanation:
              'stringData takes precedence when both fields supply a key. Here the author used data alone.',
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
      'A container can read one key through an environment variable reference, import keys in bulk with envFrom, or read values as files from a volume. The choice decides what happens when the source object changes. A running container keeps the environment values it received when it started; containers created with the updated input get the new values. For an ordinary ConfigMap or Secret volume, the kubelet eventually updates the mounted files, with timing that depends on its sync period and cache propagation. A ConfigMap, Secret or projected volume mounted with subPath does not receive source updates, so a new mount needs a replacement Pod.',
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
              'A subPath mount does not receive source updates, so a replacement Pod is needed for a new mount with the current value.',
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
      'Each layer addresses a different exposure. API authorization controls who can get, list or watch a Secret, and permission to create workloads in the same namespace can also grant indirect access to it. Kubernetes stores Secrets unencrypted in etcd by default; an administrator can configure encryption at rest, and the KMS v2 provider uses envelope encryption with an external key management service. A process that receives the value can read it, and storage encryption cannot keep the application from exposing it in logs. A manifest sits outside these layers: a real stringData value, or an encoded data value, in a public file is recoverable before it reaches the cluster.',
    workedExample: {
      title: 'Layers and what they control',
      language: 'text',
      code:
        'API authorization     who can read the Secret, directly or through workloads\n' +
        'Encryption at rest    selected API data stored in etcd\n' +
        'The application       can read the value it receives, and can log it',
      takeaway:
        'Each row covers one exposure, and none of them covers a value that was already published in a manifest.',
    },
    checks: [
      {
        id: 'k8s-basics-1-6-r1-what-protects-a-secret-q1',
        prompt:
          'A cluster encrypts Secrets with KMS v2. A manifest with a real Secret value is committed to a public Git repository. Which protection failed?',
        options: [
          {
            id: 'a',
            label: 'KMS v2, because it did not encrypt this value',
            correct: false,
            explanation:
              'Encryption at rest protects selected API data stored in etcd, and Git is outside that protection.',
          },
          {
            id: 'b',
            label: 'RBAC, because anyone could read that Secret',
            correct: false,
            explanation:
              'Authorization controls who can get, list or watch the Secret in the API. Repository readers recover the value from the manifest itself.',
          },
          {
            id: 'c',
            label: 'Neither; the leak happened before either applies',
            correct: true,
            explanation:
              'A real value in a public manifest is exposed before it enters the cluster. Git is outside the protection of encryption at rest, so repository readers can recover it.',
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
      "Setting immutable: true prevents changes to a ConfigMap or Secret's data and cannot be reversed on that object; replacing the data under the same name means deleting and recreating it. In return, Kubernetes can close watches on immutable ConfigMaps and kubelets do not need to watch immutable Secrets, which can reduce API server load when many Pods mount them. For an input that changes once per release, make it immutable, refer to a new object for each release from the Pod template, and keep the prior object while rollback is allowed. A setting that needs a live reload fits a mutable directory mount with a verified reload path.",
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
              'Kubelets can skip watches on immutable ConfigMaps. Point the Pod template at a new object for each release and keep the prior one while rollback is allowed.',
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
              'An immutable object cannot be edited and the setting cannot be reversed; new data means a new or recreated object.',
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
