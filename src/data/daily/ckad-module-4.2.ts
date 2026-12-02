/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.2 (Secrets), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_2_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.2-secrets/';
export const CKAD_MODULE_4_2_PARENT_TITLE = 'Module 4.2: Secrets';
export const CKAD_MODULE_4_2_LAB_ID = 'ckad-4.2-secrets';
export const CKAD_MODULE_4_2_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.2-secrets';

const SECRET_CONCEPT = {
  title: 'Kubernetes Docs: Secrets',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/',
};
const SECRET_TYPES = {
  title: 'Kubernetes Docs: Types of Secret',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/#secret-types',
};
const SECRET_IMMUTABLE = {
  title: 'Kubernetes Docs: Immutable Secrets',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/#secret-immutable',
};
const SECRET_FILES = {
  title: 'Kubernetes Docs: Using Secrets as files from a Pod',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod',
};
const SECRET_INFOSEC = {
  title: 'Kubernetes Docs: Information security for Secrets',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/#information-security-for-secrets',
};
const DISTRIBUTE_CREDENTIALS = {
  title: 'Kubernetes Docs: Distribute Credentials Securely Using Secrets',
  url: 'https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/',
};
const MANAGE_KUBECTL = {
  title: 'Kubernetes Docs: Managing Secrets using kubectl',
  url: 'https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/',
};
const MANAGE_CONFIG_FILE = {
  title: 'Kubernetes Docs: Managing Secrets using configuration files',
  url: 'https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/',
};
const KUBECTL_CREATE_TLS = {
  title: 'Kubernetes Docs: kubectl create secret tls',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/',
};
const KUBECTL_CREATE_DOCKER = {
  title: 'Kubernetes Docs: kubectl create secret docker-registry',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/',
};
const IMAGE_PULL_SECRETS = {
  title: 'Kubernetes Docs: Specifying imagePullSecrets on a Pod',
  url: 'https://kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod',
};
const DEBUG_PODS = {
  title: 'Kubernetes Docs: Debug Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/',
};
const ENCRYPT_DATA = {
  title: 'Kubernetes Docs: Encrypting Confidential Data at Rest',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/',
};
const RBAC = {
  title: 'Kubernetes Docs: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};

export const CKAD_MODULE_4_2_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-2-create-exact-bytes',
    number: 1,
    title: 'Create a Secret Without Changing Its Bytes',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'kubectl create secret generic does the base64 encoding for you: --from-literal=KEY=VALUE stores one key, and --from-file=key=path stores the file bytes exactly as they are. That last part is the trap. A file written with echo ends in a newline, and so does echo value | base64, so the decoded Secret holds the value plus one extra byte, and a database or API that compares bytes rejects it. Write inputs with printf "%s" or echo -n, or let the API server encode for you with stringData. stringData is merged into data, wins when both name the same key, and is never returned by the API server. It is still not hidden: a client-side kubectl apply copies the manifest you applied, stringData included, into the kubectl.kubernetes.io/last-applied-configuration annotation. To check a value without printing it, decode one key and count its bytes.',
    workedExample: {
      title: 'Count the bytes instead of printing them',
      language: 'bash',
      code: [
        "printf '%s\\n' 'lab-pass' > with-newline",
        "printf '%s' 'lab-pass' > exact",
        'kubectl create secret generic newline-demo --from-file=with-newline=with-newline --from-file=exact=exact',
        "kubectl get secret newline-demo -o jsonpath='{.data.exact}' | base64 -d | wc -c         # 8",
        "kubectl get secret newline-demo -o jsonpath='{.data.with-newline}' | base64 -d | wc -c  # 9",
      ].join('\n'),
      takeaway:
        'The extra byte is the newline. Counting bytes proves it without putting the credential on your screen.',
    },
    checks: [
      {
        id: 'ckad-4-2-create-exact-bytes-q1',
        prompt: 'A Secret was built from echo "dbpass123" | base64. The Pod starts, but the database rejects the password. What is the most likely cause?',
        options: [
          {
            id: 'a',
            label: 'The decoded value ends in a newline, so it is one byte longer than the real password.',
            correct: true,
            explanation: 'Correct. echo without -n appends a newline, base64 encodes it, and Kubernetes decodes it back into the value.',
          },
          {
            id: 'b',
            label: 'The Secret is missing, so the container received an empty value.',
            correct: false,
            explanation: 'A missing Secret keeps the container in CreateContainerConfigError; here the container started and received a value.',
          },
          {
            id: 'c',
            label: 'base64 encrypted the password with a key the database does not have.',
            correct: false,
            explanation: 'base64 is an encoding, not encryption. Anyone can decode it, and the kubelet delivers the decoded bytes.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-secrets-without-leaking-the-inputs',
    parentSectionTitle: 'Creating Secrets Without Leaking the Inputs',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [MANAGE_KUBECTL, MANAGE_CONFIG_FILE],
  },
  {
    id: 'ckad-4-2-types-shape',
    number: 2,
    title: 'Secret Types Are Contracts the API Server Checks',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Every Secret has a type, and Opaque, the default, accepts any valid key names. The built-in types add rules the API server enforces before it stores the object. kubernetes.io/tls needs both tls.crt and tls.key; kubernetes.io/dockerconfigjson needs a .dockerconfigjson key holding a JSON object, so a JSON array or string is rejected (the legacy kubernetes.io/dockercfg needs the same under .dockercfg); kubernetes.io/basic-auth needs at least one of username and password; kubernetes.io/ssh-auth needs a non-empty ssh-privatekey; and kubernetes.io/service-account-token needs the kubernetes.io/service-account.name annotation, after which a controller fills in the token. The checks are about shape, not content: a TLS Secret with placeholder text under the right keys is accepted, and only the consumer finds out later. kubectl create secret tls goes further and refuses a certificate that does not match its key. The type field itself is immutable, so a Secret created with the wrong type must be deleted and recreated.',
    workedExample: {
      title: 'Wrong key names on a TLS Secret',
      language: 'text',
      code: [
        'type: kubernetes.io/tls',
        'data:',
        '  cert: ...   # should be tls.crt',
        '  key: ...    # should be tls.key',
        '',
        'The Secret "my-tls" is invalid:',
        '  data[tls.crt]: Required value',
        '  data[tls.key]: Required value',
      ].join('\n'),
      takeaway: 'The type tells every consumer which keys to expect, and the API server holds you to it.',
    },
    checks: [
      {
        id: 'ckad-4-2-types-shape-q1',
        prompt: 'You apply a kubernetes.io/tls Secret whose tls.crt and tls.key hold placeholder text, not a real certificate. What happens?',
        options: [
          {
            id: 'a',
            label: 'The API server accepts it, because it checks only that the two keys exist.',
            correct: true,
            explanation: 'Correct. The type check is about required keys; a controller or app that loads the certificate is where the failure appears.',
          },
          {
            id: 'b',
            label: 'The API server parses the certificate and rejects it.',
            correct: false,
            explanation: 'The API server does not validate TLS contents. kubectl create secret tls checks the pair, but a hand-written manifest skips that.',
          },
        ],
      },
      {
        id: 'ckad-4-2-types-shape-q2',
        prompt: 'A Secret was created as Opaque but should be kubernetes.io/dockerconfigjson. What is the fix?',
        options: [
          {
            id: 'a',
            label: 'Delete it and create it again with the correct type.',
            correct: true,
            explanation: 'Correct. The type field is immutable, so the only way to change it is a new object.',
          },
          {
            id: 'b',
            label: 'kubectl edit the type field in place.',
            correct: false,
            explanation: 'The API server rejects a changed type with field is immutable.',
          },
        ],
      },
    ],
    parentAnchor: 'secret-types-and-api-shape',
    parentSectionTitle: 'Secret Types and API Shape',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [SECRET_TYPES, KUBECTL_CREATE_TLS],
  },
  {
    id: 'ckad-4-2-image-pull',
    number: 3,
    title: 'Private Image Pulls Need the Right Secret in the Right Place',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An image pull happens before your container exists, so application variables cannot help it. The kubelet reads only the Secrets listed under the Pod\'s imagePullSecrets, only from the Pod\'s own namespace, and only of type kubernetes.io/dockerconfigjson or the legacy kubernetes.io/dockercfg. An Opaque Secret with username and password keys is ignored for pulls. kubectl create secret docker-registry builds the .dockerconfigjson shape for you; --docker-server defaults to Docker Hub and --docker-email is optional. Instead of editing every Pod, you can list the Secret under a ServiceAccount\'s imagePullSecrets: a Pod that runs as that ServiceAccount and names no pull Secrets of its own gets the list copied in when it is created. When a pull fails you see ErrImagePull and then ImagePullBackOff; if a named pull Secret is missing, the kubelet also records a FailedToRetrieveImagePullSecret warning, which on Kubernetes 1.37 appears only after a pull has actually failed. Several namespaces that pull from the same registry each need their own copy of the Secret, unless the nodes supply registry credentials themselves.',
    workedExample: {
      title: 'Check type, reference, and namespace before anything else',
      language: 'bash',
      code: [
        "kubectl get secret my-registry -n team-a -o jsonpath='{.type}'                       # kubernetes.io/dockerconfigjson",
        "kubectl get pod web -n team-a -o jsonpath='{.spec.imagePullSecrets[*].name}'          # my-registry",
        'kubectl get events -n team-a --field-selector involvedObject.name=web',
      ].join('\n'),
      takeaway: 'Three structural checks settle most pull-credential failures without decoding anything.',
    },
    checks: [
      {
        id: 'ckad-4-2-image-pull-q1',
        prompt: 'A Pod in namespace shop pulls from a private registry. The registry Secret, of type kubernetes.io/dockerconfigjson, exists only in default, and the Pod lists it in imagePullSecrets. What happens?',
        options: [
          {
            id: 'a',
            label: 'The Pod cannot use that Secret, so the pull fails unless the node supplies credentials another way.',
            correct: true,
            explanation: 'Correct. imagePullSecrets resolve only in the Pod\'s namespace; create the docker-registry Secret in shop as well.',
          },
          {
            id: 'b',
            label: 'The kubelet searches other namespaces and finds it in default.',
            correct: false,
            explanation: 'Secret references from a Pod are always namespaced; the kubelet never searches other namespaces.',
          },
          {
            id: 'c',
            label: 'The pull works because the Secret has the right type.',
            correct: false,
            explanation: 'The type is right, but the namespace is wrong, so the kubelet cannot read the Secret for this Pod.',
          },
        ],
      },
    ],
    parentAnchor: 'secret-types-and-api-shape',
    parentSectionTitle: 'Secret Types and API Shape',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [IMAGE_PULL_SECRETS, KUBECTL_CREATE_DOCKER],
  },
  {
    id: 'ckad-4-2-env-envfrom',
    number: 4,
    title: 'Secrets as Environment Variables: secretKeyRef and envFrom',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'valueFrom.secretKeyRef maps one key to one variable name, so the Pod spec documents exactly what the container receives. envFrom with secretRef imports every key in the Secret, and an optional prefix is added to each name; explicit env entries win when both define the same name. Key names behave as they do for ConfigMaps. From 1.8 through 1.29 the kubelet checked the final name (prefix plus key) and skipped it if it started with a digit or with two dots, so an unprefixed 1st-token was skipped while hyphens and dots inside a name passed (1.6 and 1.7 rejected those too); since 1.30 it skips no key, and relaxed environment variable validation, stable since 1.34, accepts any printable ASCII name without =. So on a 1.37 cluster db-password becomes a variable called db-password (or APP_db-password with prefix APP_), and 1st-token is imported too. A shell cannot expand either name, but printenv can read them. Some documentation still says invalid keys are skipped; the current kubelet imports them all. Either way, values are resolved when the container is created: changing the Secret never rewrites a running process environment, so a rollout or restart is needed to pick up new values.',
    workedExample: {
      title: 'One explicit key plus a prefixed import',
      language: 'yaml',
      code: [
        'env:',
        '- name: API_KEY',
        '  valueFrom:',
        '    secretKeyRef: {name: app-secret, key: api-key}',
        'envFrom:',
        '- prefix: APP_',
        '  secretRef: {name: app-secret}',
        '# Variables: API_KEY, APP_api-key, APP_db-password',
      ].join('\n'),
      takeaway: 'Prefer secretKeyRef when you want the spec to say exactly which credentials a container holds.',
    },
    checks: [
      {
        id: 'ckad-4-2-env-envfrom-q1',
        prompt: 'A Secret has keys user and 1st-token. A Pod imports it with envFrom and no prefix on a 1.37 cluster. Which variables exist in the container?',
        options: [
          {
            id: 'a',
            label: 'user and 1st-token; 1st-token is readable with printenv but not as a shell variable.',
            correct: true,
            explanation: 'Correct. Every key is imported as written, and relaxed validation accepts a name that starts with a digit.',
          },
          {
            id: 'b',
            label: 'Only user; 1st-token is skipped with an InvalidEnvironmentVariableNames event.',
            correct: false,
            explanation: 'That was the behavior before 1.30, when a leading digit failed the old name rule. Current kubelets import every key.',
          },
          {
            id: 'c',
            label: 'USER and FIRST_TOKEN, renamed by the kubelet.',
            correct: false,
            explanation: 'The kubelet never renames keys. kubectl set env --from renames, but that writes explicit env entries instead.',
          },
        ],
      },
    ],
    parentAnchor: 'consuming-secrets-in-pods',
    parentSectionTitle: 'Consuming Secrets in Pods',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [DISTRIBUTE_CREDENTIALS, SECRET_CONCEPT],
  },
  {
    id: 'ckad-4-2-volume-files',
    number: 5,
    title: 'Secret Volumes: tmpfs, Read-Only Files, and the Real File Mode',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A Secret volume turns each key into a file named after the key. The kubelet writes the files to a memory-backed tmpfs instead of the node\'s disk (on a node with swap, the pages stay out of swap only where the kernel supports the noswap mount option), and Secret volumes are always mounted read-only. Files get mode 0644 unless defaultMode or an item mode says otherwise; defaultMode: 0400 makes them owner-readable only. Write the octal form in YAML; JSON has no octal, so the same mode is the decimal 256 there. The visible names are symlinks into a hidden ..data directory, which is how the kubelet swaps in updated content atomically, so ls -l shows lrwxrwxrwx and you must check the mode on the real file under ..data or with stat -L. Use items to select keys and rename them as paths: unlisted keys are not projected, and a listed key that does not exist keeps the Pod in ContainerCreating with a FailedMount event. Volume files update in place about a sync period after the Secret changes; subPath mounts never update.',
    workedExample: {
      title: 'Prove the mode on the real file',
      language: 'bash',
      code: [
        'kubectl exec secret-vol -- ls -la /secrets                        # api-key -> ..data/api-key',
        "kubectl exec secret-vol -- stat -c '%a %n' /secrets/..data/api-key  # 400 /secrets/..data/api-key",
        "kubectl exec secret-vol -- grep ' /secrets ' /proc/mounts         # tmpfs ... ro,...",
      ].join('\n'),
      takeaway: 'Check permissions where the bytes are, not on the symlink that points at them.',
    },
    checks: [
      {
        id: 'ckad-4-2-volume-files-q1',
        prompt: 'You set defaultMode: 0400 on a Secret volume, but ls -la /secrets shows lrwxrwxrwx for every key. What does that mean?',
        options: [
          {
            id: 'a',
            label: 'The entries are symlinks; the files under ..data carry the 0400 mode.',
            correct: true,
            explanation: 'Correct. Use stat on /secrets/..data/<key> or stat -L on the visible name to see 400.',
          },
          {
            id: 'b',
            label: 'defaultMode was ignored, so the credential is world-writable.',
            correct: false,
            explanation: 'Symlink permissions are always shown as lrwxrwxrwx and do not apply; the volume is read-only anyway.',
          },
        ],
      },
      {
        id: 'ckad-4-2-volume-files-q2',
        prompt: 'An application expects /etc/app/db-password, but the Secret key is password. Which change fits?',
        options: [
          {
            id: 'a',
            label: 'items with key: password and path: db-password on the volume mounted at /etc/app.',
            correct: true,
            explanation: 'Correct. items selects the key and names the file, and other keys stay out of the container.',
          },
          {
            id: 'b',
            label: 'envFrom with prefix db-, which renames the file.',
            correct: false,
            explanation: 'envFrom creates environment variables, not files, so it cannot place a file at that path.',
          },
        ],
      },
    ],
    parentAnchor: 'consuming-secrets-in-pods',
    parentSectionTitle: 'Consuming Secrets in Pods',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [SECRET_FILES, DISTRIBUTE_CREDENTIALS],
  },
  {
    id: 'ckad-4-2-debug-references',
    number: 6,
    title: 'Debug Broken Secret References From Status and Events',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Most Secret failures are structural and show up before the application runs, so read the Pod before you decode anything. A missing Secret behind secretKeyRef or envFrom leaves the container waiting in CreateContainerConfigError with the message secret "<name>" not found; a missing key gives couldn\'t find key <key> in Secret <namespace>/<name>. The kubelet also records each attempt as a Failed event whose message starts with Error:. Volume problems never reach a container state: the Pod stays ContainerCreating or Pending, and a FailedMount event names the missing Secret or ends in references non-existent secret key: <key>. Marking a reference optional: true turns any of these into an absent variable or file, which is useful for genuinely optional inputs and confusing for required ones. Because a Pod\'s env cannot be changed in place, fixing a wrong secretKeyRef means replacing the Pod (or the Deployment template); adding the missing key to the Secret would also let the kubelet retry successfully, but that bends the data to fit a typo.',
    workedExample: {
      title: 'Read the waiting reason and the event',
      language: 'bash',
      code: [
        "kubectl get pod secret-broken -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}'",
        '# CreateContainerConfigError',
        "kubectl get pod secret-broken -o jsonpath='{.status.containerStatuses[0].state.waiting.message}'",
        "# couldn't find key missing-key in Secret secret-lab/app-secret",
        'kubectl get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount',
      ].join('\n'),
      takeaway: 'The waiting message names the exact object and key; start there, not with the password bytes.',
    },
    checks: [
      {
        id: 'ckad-4-2-debug-references-q1',
        prompt: 'A Pod with a Secret volume whose items list a key the Secret lacks has been Pending for minutes, and its container has no waiting message. Where is the evidence?',
        options: [
          {
            id: 'a',
            label: 'In a FailedMount event ending in references non-existent secret key.',
            correct: true,
            explanation: 'Correct. Mount failures are events, because the container was never created.',
          },
          {
            id: 'b',
            label: 'In the container logs, which print the missing key.',
            correct: false,
            explanation: 'There are no logs: the container never started because the volume could not be set up.',
          },
          {
            id: 'c',
            label: 'Nowhere; the kubelet silently skips missing keys in items.',
            correct: false,
            explanation: 'Only optional volumes skip missing keys. A required one blocks the Pod and reports FailedMount.',
          },
        ],
      },
    ],
    parentAnchor: 'encoding-rotation-and-debugging-without-guesswork',
    parentSectionTitle: 'Encoding, Rotation, and Debugging Without Guesswork',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [DEBUG_PODS, SECRET_CONCEPT],
  },
  {
    id: 'ckad-4-2-security-boundaries',
    number: 7,
    title: 'What Actually Protects a Secret',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'base64 is not protection. A Secret is protected by the controls around it. RBAC comes first: get on a Secret reveals it, and an unrestricted list or watch on Secrets reveals every Secret in the namespace, not just the ones a workload uses (a rule limited by resourceNames allows list or watch only with a matching metadata.name field selector). The built-in view role excludes Secrets; edit can read them. Access can also be indirect: anyone who can create a Pod that mounts a Secret, exec into a Pod that holds one, or run a privileged container on the node can read it. Encryption at rest is an API server setting, an EncryptionConfiguration in apiserver.config.k8s.io/v1. Its default provider, identity, encrypts nothing; aescbc, aesgcm and secretbox use a key on the control plane host; kms v2, stable since 1.29, wraps keys with an external service, and kms v1 is deprecated and off by default. Encryption at rest protects etcd data only: authorized readers and Pods still get plain bytes. Finally, applications leak: an app that logs its environment exposes every Secret delivered as a variable.',
    workedExample: {
      title: 'A Role for one named Secret',
      language: 'yaml',
      code: [
        'kind: Role',
        'rules:',
        '- apiGroups: [""]',
        '  resources: ["secrets"]',
        '  resourceNames: ["db-secret"]',
        '  verbs: ["get"]',
      ].join('\n'),
      takeaway: 'Narrow verbs and resourceNames shrink who can decode what; encryption at rest does not replace them.',
    },
    checks: [
      {
        id: 'ckad-4-2-security-boundaries-q1',
        prompt: 'A teammate says Secrets are safe because the cluster encrypts them at rest. Which statement is accurate?',
        options: [
          {
            id: 'a',
            label: 'Encryption at rest protects etcd data, but anyone allowed to read the Secret through the API still gets the decoded value.',
            correct: true,
            explanation: 'Correct. Encryption at rest is a storage control; RBAC and workload rights decide who can read through the API.',
          },
          {
            id: 'b',
            label: 'Encryption at rest is on by default, so RBAC on Secrets is optional.',
            correct: false,
            explanation: 'The default provider is identity, which stores data unencrypted, and encryption never replaces RBAC.',
          },
        ],
      },
    ],
    parentAnchor: 'security-boundaries',
    parentSectionTitle: 'Security Boundaries',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [SECRET_INFOSEC, ENCRYPT_DATA, RBAC],
  },
  {
    id: 'ckad-4-2-immutable-rotation',
    number: 8,
    title: 'Immutable Secrets and Rotation by Reference',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'immutable: true locks a Secret\'s data for the rest of its life, and the flag cannot be turned back off; labels and annotations can still change, and the object can be deleted. Any change to the data, including one written through stringData, fails with data: Forbidden: field is immutable when `immutable` is set, because the API server folds stringData into data before it validates. Immutability protects against accidental edits and lets the kubelet stop watching the Secret, which reduces API server load. It also shapes rotation: create db-secret-v2 and change the Pod template reference, either secretKeyRef.name, a volume secretName, or an imagePullSecrets entry, so the Deployment rolls out new Pods and v1 stays available for rollback. kubectl set env with a variable that names the Secret is not a rotation mechanism unless the application itself reads that variable and fetches the Secret.',
    workedExample: {
      title: 'Rotate by changing the reference',
      language: 'bash',
      code: [
        "kubectl create secret generic db-secret-v2 --from-literal=password='rotated-example-password'",
        '# Pod template: secretKeyRef.name db-secret-v1 -> db-secret-v2, then apply',
        'kubectl apply -f deployment.yaml',
        'kubectl rollout status deployment/app',
      ].join('\n'),
      takeaway: 'A new name plus a template change turns every credential change into a reviewable rollout.',
    },
    checks: [
      {
        id: 'ckad-4-2-immutable-rotation-q1',
        prompt: 'A Deployment reads DB_PASSWORD through secretKeyRef from db-secret-v1, which is immutable. How do you rotate the password?',
        options: [
          {
            id: 'a',
            label: 'Create db-secret-v2 and point secretKeyRef.name at it in the Pod template.',
            correct: true,
            explanation: 'Correct. The template change starts a rollout, and v1 remains for rollback.',
          },
          {
            id: 'b',
            label: 'kubectl edit db-secret-v1 and wait for the kubelet to refresh the variable.',
            correct: false,
            explanation: 'The edit is rejected because the Secret is immutable, and environment variables never refresh in a running container anyway.',
          },
        ],
      },
    ],
    parentAnchor: 'namespaces-immutability-and-rotation-scope',
    parentSectionTitle: 'Namespaces, Immutability, and Rotation Scope',
    labId: CKAD_MODULE_4_2_LAB_ID,
    labUrl: CKAD_MODULE_4_2_LAB_URL,
    sources: [SECRET_IMMUTABLE, SECRET_CONCEPT],
  },
];

export const CKAD_MODULE_4_2_PACK: DailyPack = {
  id: 'ckad-module-4.2',
  title: 'CKAD Secrets',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.2 — exact bytes, Secret types, image pull credentials, env and envFrom, volume files and modes, broken references, security boundaries, and immutable rotation.',
  parentModulePath: CKAD_MODULE_4_2_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_2_PARENT_TITLE,
  labId: CKAD_MODULE_4_2_LAB_ID,
  labUrl: CKAD_MODULE_4_2_LAB_URL,
  units: CKAD_MODULE_4_2_UNITS,
};
