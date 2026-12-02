/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.1 (ConfigMaps), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_1_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.1-configmaps/';
export const CKAD_MODULE_4_1_PARENT_TITLE = 'Module 4.1: ConfigMaps';
export const CKAD_MODULE_4_1_LAB_ID = 'ckad-4.1-configmaps';
export const CKAD_MODULE_4_1_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.1-configmaps';

const CONFIGMAP_CONCEPT = {
  title: 'Kubernetes Docs: ConfigMaps',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/',
};
const CONFIGMAP_TASK = {
  title: 'Kubernetes Docs: Configure a Pod to Use a ConfigMap',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/',
};
const CONFIGMAP_IMMUTABLE = {
  title: 'Kubernetes Docs: Immutable ConfigMaps',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable',
};
const CONFIGMAP_UPDATES = {
  title: 'Kubernetes Docs: Mounted ConfigMaps are updated automatically',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically',
};
const KUBECTL_CREATE_CONFIGMAP = {
  title: 'Kubernetes Docs: kubectl create configmap',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/',
};
const VOLUMES_CONFIGMAP = {
  title: 'Kubernetes Docs: configMap volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/volumes/#configmap',
};
const VOLUMES_SUBPATH = {
  title: 'Kubernetes Docs: Using subPath',
  url: 'https://kubernetes.io/docs/concepts/storage/volumes/#using-subpath',
};
const PROJECTED_VOLUMES = {
  title: 'Kubernetes Docs: Projected Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
};
const KUBELET_CONFIG = {
  title: 'Kubernetes Docs: KubeletConfiguration (v1beta1)',
  url: 'https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/',
};
const KUBECTL_ROLLOUT_RESTART = {
  title: 'Kubernetes Docs: kubectl rollout restart',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/',
};
const KUBECTL_SET_ENV = {
  title: 'Kubernetes Docs: kubectl set env',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_env/',
};
const SECRETS = {
  title: 'Kubernetes Docs: Secrets',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/',
};
const NAMESPACES = {
  title: 'Kubernetes Docs: Namespaces',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/',
};

export const CKAD_MODULE_4_1_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-1-create-sources',
    number: 1,
    title: 'Four Ways to Create a ConfigMap, and What Each Stores',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubectl create configmap has four sources, and each one decides the keys differently. --from-literal=KEY=VALUE stores one key, split at the first equals sign. --from-file=path stores the whole file under its base filename, and --from-file=newkey=path picks the key name. --from-file=dir/ stores one key per regular file in the directory and ignores subdirectories and symlinks. --from-env-file=path is different: every KEY=VALUE line becomes its own key, blank lines and # comments are skipped, leading whitespace is stripped, and quotation marks stay in the value. You cannot mix --from-env-file with --from-file or --from-literal, and any duplicate key fails the whole command. Add --dry-run=client -o yaml to any of them to get a manifest instead of an object.',
    workedExample: {
      title: 'One env file, three keys',
      language: 'bash',
      code: [
        "printf '%s\\n' '# skipped' '' 'APP_MODE=production' 'GREETING=\"hello world\"' '  LOG_LEVEL=info' > app.env",
        'kubectl create configmap env-config --from-env-file=app.env',
        "kubectl get configmap env-config -o jsonpath='{.data}'",
        '# {"APP_MODE":"production","GREETING":"\\"hello world\\"","LOG_LEVEL":"info"}',
      ].join('\n'),
      takeaway:
        'Read the keys back before you wire a Pod to them: the source flag, not your intent, decided their names and values.',
    },
    checks: [
      {
        id: 'ckad-4-1-create-sources-q1',
        prompt: 'You run kubectl create configmap app --from-file=./conf/ on a directory holding app.properties and log.properties. What keys does the ConfigMap get?',
        options: [
          {
            id: 'a',
            label: 'One key per line of each file, like --from-env-file.',
            correct: false,
            explanation: 'Splitting lines into keys is what --from-env-file does. --from-file keeps each file whole.',
          },
          {
            id: 'b',
            label: 'app.properties and log.properties, each holding its whole file.',
            correct: true,
            explanation: 'Correct. A directory source creates one key per regular file, named after the file.',
          },
          {
            id: 'c',
            label: 'A single key named conf holding both files.',
            correct: false,
            explanation: 'Directories never become one key, and you cannot even give a directory source a custom key name.',
          },
        ],
      },
      {
        id: 'ckad-4-1-create-sources-q2',
        prompt: 'An env file contains GREETING="hello world". What value does --from-env-file store?',
        options: [
          {
            id: 'a',
            label: '"hello world" including the quotation marks.',
            correct: true,
            explanation: 'Correct. The env-file reader gives quotation marks no special treatment, so they become part of the value.',
          },
          {
            id: 'b',
            label: 'hello world without the quotation marks.',
            correct: false,
            explanation: 'That would require shell-style unquoting, which kubectl does not perform on env files.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-configmaps-as-runtime-inputs',
    parentSectionTitle: 'Creating ConfigMaps as Runtime Inputs',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_TASK, KUBECTL_CREATE_CONFIGMAP],
  },
  {
    id: 'ckad-4-1-object-rules',
    number: 2,
    title: 'Keys, the 1 MiB Limit, and binaryData',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Whatever tool created it, the API server checks every ConfigMap against the same rules. Keys in data or binaryData use only letters, digits, dash, underscore and dot, are at most 253 characters, and cannot be . or .. or start with ... The same key cannot sit in both data and binaryData. data holds UTF-8 strings; binaryData holds bytes, written as base64 in YAML, and kubectl create configmap --from-file puts any non-UTF-8 file there automatically. All values together must fit in 1 MiB, because ConfigMaps live in etcd and travel to every kubelet that runs a consuming Pod. Every value is a string, so 100 is stored as "100". A ConfigMap is namespaced and has no spec or status: it is data that Pods reference from their own namespace only.',
    workedExample: {
      title: 'A key the API server refuses',
      language: 'text',
      code: [
        "kubectl create configmap bad --from-literal='bad key=1'",
        'error: "bad key" is not a valid key name for a ConfigMap: a valid config key must consist of',
        "alphanumeric characters, '-', '_' or '.' ...",
      ].join('\n'),
      takeaway:
        'Keys are file-name-like, not sentence-like; large payloads belong in an image, an artifact store, or a volume made for them.',
    },
    checks: [
      {
        id: 'ckad-4-1-object-rules-q1',
        prompt: 'A Pod in namespace shop references ConfigMap app-config, which exists only in namespace default. What happens?',
        options: [
          {
            id: 'a',
            label: 'The kubelet finds it in default because ConfigMap names are cluster-wide.',
            correct: false,
            explanation: 'ConfigMaps are namespaced. A Pod resolves the reference only inside its own namespace.',
          },
          {
            id: 'b',
            label: 'The reference fails, as if the ConfigMap did not exist.',
            correct: true,
            explanation: 'Correct. Create the ConfigMap in shop, and check with kubectl get configmap app-config -n shop.',
          },
        ],
      },
    ],
    parentAnchor: 'object-rules-keys-size-and-binarydata',
    parentSectionTitle: 'Object Rules: Keys, Size, and binaryData',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_CONCEPT, NAMESPACES],
  },
  {
    id: 'ckad-4-1-env-envfrom',
    number: 3,
    title: 'env, envFrom, prefix, and Who Wins',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'env with valueFrom.configMapKeyRef maps one key to a variable name you choose. envFrom with configMapRef imports every key of the ConfigMap data field, and an optional prefix is prepended to each name. When a name arrives from both, the explicit env entry wins. On a current cluster envFrom imports every key exactly as written: the kubelet stopped skipping keys that failed the old name rule (in practice, keys starting with a digit) in 1.30, and relaxed variable-name validation, stable since 1.34, accepts any printable ASCII name without an equals sign. Older tutorials that show an InvalidEnvironmentVariableNames event describe earlier releases. A key such as app.properties therefore becomes a variable holding the whole file, readable with printenv but not with shell syntax. kubectl set env deployment/web --from=configmap/name works differently: it writes one explicit env entry per key and renames keys to UPPER_CASE with underscores, warning as it does. binaryData keys never become variables.',
    workedExample: {
      title: 'Prefix and override in one container',
      language: 'yaml',
      code: [
        'envFrom:',
        '- configMapRef: {name: literal-config}     # APP_COLOR=blue, APP_MODE=production',
        '- prefix: CFG_',
        '  configMapRef: {name: file-config}       # CFG_app.properties=<whole file>',
        'env:',
        '- name: APP_MODE',
        '  value: override                         # wins over envFrom',
      ].join('\n'),
      takeaway:
        'Use envFrom for environment-shaped ConfigMaps, add a prefix when names could collide, and mount file-shaped keys as files.',
    },
    checks: [
      {
        id: 'ckad-4-1-env-envfrom-q1',
        prompt: 'On a Kubernetes 1.37 cluster, envFrom imports a ConfigMap with keys LOG_LEVEL and app.properties. What does the container get?',
        options: [
          {
            id: 'a',
            label: 'Only LOG_LEVEL, plus a warning event about the skipped key.',
            correct: false,
            explanation: 'Wrong on every release: before 1.30 the kubelet skipped only keys that failed the old name rule, such as a leading digit, and app.properties passed it; since 1.30 it skips none.',
          },
          {
            id: 'b',
            label: 'Both, with app.properties kept exactly as written.',
            correct: true,
            explanation: 'Correct. Relaxed name validation accepts it; read it with printenv app.properties.',
          },
          {
            id: 'c',
            label: 'LOG_LEVEL and APP_PROPERTIES.',
            correct: false,
            explanation: 'Renaming to APP_PROPERTIES is what kubectl set env --from does in the Pod template, not envFrom.',
          },
        ],
      },
    ],
    parentAnchor: 'environment-variables-env-and-envfrom',
    parentSectionTitle: 'Environment Variables: env and envFrom',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_TASK, KUBECTL_SET_ENV],
  },
  {
    id: 'ckad-4-1-volumes-subpath',
    number: 4,
    title: 'Volumes, items, defaultMode, and subPath',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A configMap volume turns each key into a file under the mount path. It is always read-only, and files get mode 0644 unless you set defaultMode on the volume or mode on one item. items is a whitelist with renaming: key app.properties can appear as application.properties, and a listed key that does not exist blocks the volume unless the volume is optional. Mounting at a directory hides whatever the image had there; Kubernetes does not merge the two. To add one file to a populated directory, mount with subPath, which places one key at an exact file path but never receives later updates. A projected volume combines ConfigMap, Secret, downward API and token sources in one directory, with the same items, optional and update rules.',
    workedExample: {
      title: 'One renamed file, readable by owner and group',
      language: 'yaml',
      code: [
        'volumes:',
        '- name: cfg',
        '  configMap:',
        '    name: app-config',
        '    defaultMode: 0440',
        '    items:',
        '    - key: app.properties',
        '      path: application.properties',
      ].join('\n'),
      takeaway:
        'Directory mount for whole bundles that should update, items for a precise view, subPath only when the image directory must stay visible.',
    },
    checks: [
      {
        id: 'ckad-4-1-volumes-subpath-q1',
        prompt: 'You must add custom.conf to /etc/agent, where the image already ships certificates, and keep those certificates visible. Which mount?',
        options: [
          {
            id: 'a',
            label: 'Mount the whole ConfigMap at /etc/agent.',
            correct: false,
            explanation: 'A volume mounted at a directory hides the image files that were there, including the certificates.',
          },
          {
            id: 'b',
            label: 'mountPath /etc/agent/custom.conf with subPath custom.conf.',
            correct: true,
            explanation: 'Correct. The rest of the directory stays visible; plan a Pod restart for future updates of that file.',
          },
        ],
      },
    ],
    parentAnchor: 'volumes-items-and-subpath',
    parentSectionTitle: 'Volumes, items, and subPath',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [VOLUMES_CONFIGMAP, VOLUMES_SUBPATH, PROJECTED_VOLUMES],
  },
  {
    id: 'ckad-4-1-update-semantics',
    number: 5,
    title: 'Which Consumers Follow an Update',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Edit a ConfigMap and only one consumer changes inside a running container: volume files. The kubelet checks mounted ConfigMaps on each periodic Pod sync, one minute by default (syncFrequency), and reads them through a cache that the default Watch strategy keeps current, so an update usually lands within the sync period plus the watch delay. The kubelet writes the new content into a fresh hidden directory and swaps a ..data symlink, so files change atomically. Environment variables are resolved when a container is created, so a running process keeps the old values. A subPath mount is bound to the file the symlink pointed at when the container started, so it never follows. Editing a ConfigMap does not change the Deployment template either; kubectl rollout restart sets a restartedAt annotation on the template and rolls new Pods.',
    workedExample: {
      title: 'Three views of one key after an edit',
      language: 'bash',
      code: [
        'kubectl patch configmap live-config --type merge -p \'{"data":{"message":"v2"}}\'',
        '# about a minute later, inside the running Pod:',
        '# env=v1 volume=v2 subPath=v1',
        'kubectl rollout restart deployment/live',
        '# new Pod: env=v2 volume=v2 subPath=v2',
      ].join('\n'),
      takeaway:
        'Identify the consumption method first: wait for volumes, roll the Deployment for environment variables and subPath files.',
    },
    checks: [
      {
        id: 'ckad-4-1-update-semantics-q1',
        prompt: 'A Deployment reads a key through envFrom and you patched the ConfigMap ten minutes ago. Pods still show the old value. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Wait another sync period; the kubelet will update the environment.',
            correct: false,
            explanation: 'The kubelet never rewrites the environment of a running process; only volume files are updated in place.',
          },
          {
            id: 'b',
            label: 'kubectl rollout restart deployment/<name>, then watch the rollout.',
            correct: true,
            explanation: 'Correct. New containers resolve their environment from the current ConfigMap.',
          },
        ],
      },
    ],
    parentAnchor: 'update-semantics-and-debugging',
    parentSectionTitle: 'Update Semantics and Debugging',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_UPDATES, KUBELET_CONFIG, KUBECTL_ROLLOUT_RESTART],
  },
  {
    id: 'ckad-4-1-immutable',
    number: 6,
    title: 'Immutable ConfigMaps and Versioned Releases',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'immutable: true locks a ConfigMap\'s data and binaryData for the rest of its life. Any update that changes them is rejected with "field is immutable when immutable is set", and so is setting immutable back to false. Labels and annotations can still change, and the object can still be deleted. Two benefits follow. Running workloads are protected from an accidental edit that would otherwise reach every mounted volume within a minute or two, and the kubelet can close its watches on the object, which reduces API server load in large clusters. To change configuration you create a new object, such as app-config-v2, and point the Pod template at it, which makes every change a rollout with history. Kustomize configMapGenerator and kubectl create configmap --append-hash produce such names from the content.',
    workedExample: {
      title: 'Three changes, two refusals',
      language: 'text',
      code: [
        'patch data.FEATURE_X        -> data: Forbidden: field is immutable when `immutable` is set',
        'label release=v1            -> configmap/release-config-v1 labeled',
        'patch immutable: false      -> immutable: Forbidden: field is immutable when `immutable` is set',
      ].join('\n'),
      takeaway:
        'Immutable plus a versioned name turns configuration into a release artifact; delete-and-recreate under the same name leaves running Pods with the old view.',
    },
    checks: [
      {
        id: 'ckad-4-1-immutable-q1',
        prompt: 'Which change does the API server accept on an immutable ConfigMap?',
        options: [
          {
            id: 'a',
            label: 'Adding a new key under data.',
            correct: false,
            explanation: 'Any change to data or binaryData, including a new key, is forbidden once immutable is true.',
          },
          {
            id: 'b',
            label: 'Adding a label.',
            correct: true,
            explanation: 'Correct. Metadata stays mutable; only data, binaryData and the immutable flag are locked.',
          },
          {
            id: 'c',
            label: 'Setting immutable back to false, then editing.',
            correct: false,
            explanation: 'Immutability cannot be reverted. Create a new ConfigMap instead.',
          },
        ],
      },
    ],
    parentAnchor: 'immutable-configmaps',
    parentSectionTitle: 'Immutable ConfigMaps',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_IMMUTABLE],
  },
  {
    id: 'ckad-4-1-missing-references',
    number: 7,
    title: 'Missing ConfigMaps and Keys: Read the Evidence',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A broken reference fails in one of two places, and the place tells you where to look. Environment references fail when the kubelet builds the container: the container waits in CreateContainerConfigError with a message such as configmap "absent-config" not found, or couldn\'t find key NOPE in ConfigMap cm-lab/literal-config. Volume references fail earlier, while the kubelet mounts volumes: the Pod stays ContainerCreating and FailedMount events name the missing ConfigMap or end in configmap references non-existent config key. envFrom never fails for a missing key, because it imports whatever keys exist. optional: true on a configMapKeyRef, configMapRef or volume turns a missing object or key into an absent variable or file, which helps for defaults but can hide a required setting. Creating the missing ConfigMap lets the kubelet succeed on its next retry, without editing the Pod.',
    workedExample: {
      title: 'Read waiting reasons, then mount events',
      language: 'bash',
      code: [
        "kubectl get pod web -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}: {.status.containerStatuses[0].state.waiting.message}'",
        '# CreateContainerConfigError: configmap "absent-config" not found',
        'kubectl get events --field-selector involvedObject.name=web,reason=FailedMount',
      ].join('\n'),
      takeaway:
        'Check namespace, object name and key against the Pod spec before editing anything; the message already names the missing piece.',
    },
    checks: [
      {
        id: 'ckad-4-1-missing-references-q1',
        prompt: 'A Pod stays in ContainerCreating and its events say MountVolume.SetUp failed ... configmap references non-existent config key: nope. What is wrong?',
        options: [
          {
            id: 'a',
            label: 'A configMapKeyRef in env names a missing key.',
            correct: false,
            explanation: 'A missing env key produces CreateContainerConfigError with a "couldn\'t find key" message, not a mount failure.',
          },
          {
            id: 'b',
            label: 'The volume items list names a key the ConfigMap does not have.',
            correct: true,
            explanation: 'Correct. Fix the key in items or the ConfigMap, or mark the volume optional if absence is acceptable.',
          },
        ],
      },
    ],
    parentAnchor: 'validating-and-troubleshooting-configmap-references',
    parentSectionTitle: 'Validating and Troubleshooting ConfigMap References',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_TASK, VOLUMES_CONFIGMAP],
  },
  {
    id: 'ckad-4-1-decision',
    number: 8,
    title: 'Choose the Mechanism: Sensitivity, Shape, Lifecycle',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Three questions pick the right ConfigMap design. Sensitivity first: a password, token or private key belongs in a Secret or an external secret manager, never in a ConfigMap that anyone with read access can see. Shape second: if the application reads environment variables at startup, use env for a few named keys or envFrom for a whole environment-shaped ConfigMap; if it reads a named file, mount it as a file, with items to rename it, instead of rebuilding the image. Lifecycle third: if a value must change without replacing Pods, only a full volume plus an application that rereads the file can do that; environment variables and subPath files need a rollout. If configuration should change only through reviewed releases, use immutable, versioned ConfigMaps and change the Pod template reference.',
    workedExample: {
      title: 'One service, two settings',
      language: 'text',
      code: [
        'LOG_LEVEL read once at startup        -> env from a ConfigMap; roll the Deployment to change it',
        'routes.yaml reread every few seconds  -> ConfigMap volume at /etc/routes; edits arrive in place',
        'database password                     -> Secret, not a ConfigMap',
      ].join('\n'),
      takeaway:
        'Match the mechanism to how the application actually reads configuration, not to which YAML is quickest to type.',
    },
    checks: [
      {
        id: 'ckad-4-1-decision-q1',
        prompt: 'A sidecar rereads /etc/routes/routes.yaml every few seconds, and the image has nothing else in /etc/routes. Routes must change without restarts. Which design?',
        options: [
          {
            id: 'a',
            label: 'A full ConfigMap volume mounted at /etc/routes.',
            correct: true,
            explanation: 'Correct. Volume files update in place and the sidecar already rereads them.',
          },
          {
            id: 'b',
            label: 'A subPath mount of routes.yaml.',
            correct: false,
            explanation: 'subPath files never receive updates, so every route change would need a restart.',
          },
          {
            id: 'c',
            label: 'envFrom with the routes as variables.',
            correct: false,
            explanation: 'Environment variables are fixed at container start and the sidecar expects a file.',
          },
        ],
      },
    ],
    parentAnchor: 'decision-framework',
    parentSectionTitle: 'Decision Framework',
    labId: CKAD_MODULE_4_1_LAB_ID,
    labUrl: CKAD_MODULE_4_1_LAB_URL,
    sources: [CONFIGMAP_CONCEPT, SECRETS],
  },
];

export const CKAD_MODULE_4_1_PACK: DailyPack = {
  id: 'ckad-module-4.1',
  title: 'CKAD ConfigMaps',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.1 — creation sources, object rules, env and envFrom, volumes and subPath, update semantics, immutability, missing references, and choosing a design.',
  parentModulePath: CKAD_MODULE_4_1_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_1_PARENT_TITLE,
  labId: CKAD_MODULE_4_1_LAB_ID,
  labUrl: CKAD_MODULE_4_1_LAB_URL,
  units: CKAD_MODULE_4_1_UNITS,
};
