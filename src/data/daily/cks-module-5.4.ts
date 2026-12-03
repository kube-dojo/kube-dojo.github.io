/**
 * Daily Dojo pack: seven units derived from CKS Module 5.4 (Admission Controllers),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cks-5.4-admission-controllers';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cks-5.4-admission-controllers';

const ADMISSION_CONTROLLERS = {
  title: 'Kubernetes Docs: Admission Controllers Reference',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
};
const EXTENSIBLE_ADMISSION = {
  title: 'Kubernetes Docs: Dynamic Admission Control',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/',
};
const WEBHOOK_GOOD_PRACTICES = {
  title: 'Kubernetes Docs: Admission Webhook Good Practices',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/',
};
const STATIC_PODS = {
  title: 'Kubernetes Docs: Static Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
};
const POD_SECURITY_LABELS = {
  title: 'Kubernetes Docs: Pod Security Admission Labels',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces',
};
const IMAGEPOLICY_API = {
  title: 'Kubernetes Docs: ImagePolicy API v1alpha1',
  url: 'https://kubernetes.io/docs/reference/config-api/imagepolicy.v1alpha1/',
};
const VAP_DOCS = {
  title: 'Kubernetes Docs: Validating Admission Policy',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/',
};
const MAP_DOCS = {
  title: 'Kubernetes Docs: Mutating Admission Policy',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/',
};
const MANIFEST_ADMISSION = {
  title: 'Kubernetes Docs: Manifest-Based Admission Control',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/manifest-admission-control/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cks-5-4-admission-sequence-quota',
    number: 1,
    title: 'Mutating Before Validating and ResourceQuota',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Admission runs after authentication and authorization and before etcd persistence, in two phases: mutating admission first, then API schema validation, then validating admission (which includes ResourceQuota). Never enforce a final-state security check in a mutating webhook, because a later mutator can modify the object afterward. Because ResourceQuota runs as validating admission on the final admitted shape, CPU or memory added by LimitRanger defaulting or a mutating sidecar webhook counts toward the namespace quota.',
    workedExample: {
      title: 'Follow a Pod write through the API server pipeline',
      language: 'text',
      code: [
        '1. Authentication & Authorization (RBAC)',
        '2. Mutating admission (LimitRanger defaults, MutatingAdmissionPolicy, mutating webhooks)',
        '3. API schema validation',
        '4. Validating admission (PodSecurity, ImagePolicyWebhook, VAP, validating webhooks, ResourceQuota)',
        '5. Persist to etcd',
      ].join('\n'),
      takeaway:
        'A user can pass RBAC and submit YAML with zero CPU requests, yet still be denied by ResourceQuota after mutation and defaulting.',
    },
    checks: [
      {
        id: 'cks-5-4-admission-sequence-quota-q1',
        prompt: 'A mutating webhook injects a 500m-CPU sidecar into Pods in a namespace with a CPU ResourceQuota. The user\'s YAML specifies no CPU requests. Against which object does ResourceQuota decide?',
        options: [
          {
            id: 'a',
            label: 'The final admitted object after mutating admission and LimitRanger defaulting.',
            correct: true,
            explanation: 'Correct. ResourceQuota is a validating controller that checks the final mutated and defaulted Pod shape.',
          },
          {
            id: 'b',
            label: 'Only the raw YAML the user submitted before mutation.',
            correct: false,
            explanation: 'Validating admission runs after all mutating controllers have applied patches and defaults.',
          },
        ],
      },
    ],
    parentAnchor: 'admission-sequence-and-ordering',
    parentSectionTitle: 'Admission Sequence and Ordering',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ADMISSION_CONTROLLERS, EXTENSIBLE_ADMISSION],
  },
  {
    id: 'cks-5-4-webhook-failure-side-effects',
    number: 2,
    title: 'Webhook Failure Policy, Timeouts, and Subresources',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'ValidatingWebhookConfiguration and MutatingWebhookConfiguration settings are operational controls. failurePolicy: Fail rejects matching writes when the webhook errors or times out (fail-closed), while Ignore lets writes proceed without enforcement (fail-open). timeoutSeconds defaults to 10s (maximum 30s). For v1 webhooks, sideEffects must be None or NoneOnDryRun so dry-run calls do not trigger external mutations. A pods rule does not match Pod subresources—list pods/ephemeralcontainers explicitly when checking container images or privileges.',
    workedExample: {
      title: 'Scope a validating webhook tightly with Fail policy',
      language: 'yaml',
      code: [
        'admissionReviewVersions: ["v1"]',
        'sideEffects: None',
        'failurePolicy: Fail',
        'timeoutSeconds: 5',
        'rules:',
        '- { apiGroups: [""], apiVersions: ["v1"], operations: ["CREATE", "UPDATE"], resources: ["pods", "pods/ephemeralcontainers"] }',
      ].join('\n'),
      takeaway:
        'Narrow rules and namespaceSelectors prevent a single failing webhook from blocking system namespaces or cluster recovery.',
    },
    checks: [
      {
        id: 'cks-5-4-webhook-failure-side-effects-q1',
        prompt: 'Your validating webhook enforces approved container registries with resources: ["pods"], and a user attaches a debug container via kubectl debug. Why was the ephemeral container not checked?',
        options: [
          {
            id: 'a',
            label: 'A pods rule does not match subresources; ephemeral containers require matching pods/ephemeralcontainers.',
            correct: true,
            explanation: 'Correct. Ephemeral containers are added via the pods/ephemeralcontainers subresource, which must be listed explicitly.',
          },
          {
            id: 'b',
            label: 'Because validating webhooks only run on CREATE and ignore UPDATE.',
            correct: false,
            explanation: 'Webhooks can match UPDATE as well, but only when the target subresource is included in rules.',
          },
        ],
      },
    ],
    parentAnchor: 'mutating-and-validating-webhooks',
    parentSectionTitle: 'Mutating and Validating Webhooks',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [EXTENSIBLE_ADMISSION, WEBHOOK_GOOD_PRACTICES],
  },
  {
    id: 'cks-5-4-builtins-and-pod-security',
    number: 3,
    title: 'Built-In Plugins and Static Manifest Safety',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Use built-in admission plugins before writing custom webhooks: PodSecurity enforces namespace Pod Security Standards via pod-security.kubernetes.io/<mode> and <mode>-version labels; LimitRanger, ResourceQuota, ServiceAccount, NodeRestriction, ValidatingAdmissionPolicy, and MutatingAdmissionPolicy are enabled by default; AlwaysPullImages is opt-in. When enabling a plugin in /etc/kubernetes/manifests/kube-apiserver.yaml, append to --enable-admission-plugins (never replace it, or you drop plugins like NodeRestriction) and store manifest backups outside /etc/kubernetes/manifests/ because kubelet runs every non-dot file there.',
    workedExample: {
      title: 'Inspect kube-apiserver admission flags before editing',
      language: 'bash',
      code: [
        'grep -E \'enable-admission-plugins|disable-admission-plugins|admission-control-config-file\' \\',
        '  /etc/kubernetes/manifests/kube-apiserver.yaml',
      ].join('\n'),
      takeaway:
        'Plugin order in --enable-admission-plugins does not set execution order, and leaving kube-apiserver.yaml.backup in the manifests directory launches a second static Pod.',
    },
    checks: [
      {
        id: 'cks-5-4-builtins-and-pod-security-q1',
        prompt: 'You back up kube-apiserver.yaml to /etc/kubernetes/manifests/kube-apiserver.yaml.bak before adding an admission plugin. What problem does that create?',
        options: [
          {
            id: 'a',
            label: 'Kubelet reads every non-dot file in /etc/kubernetes/manifests regardless of extension and tries to start a second static Pod.',
            correct: true,
            explanation: 'Correct. Always save static Pod manifest backups outside /etc/kubernetes/manifests/.',
          },
          {
            id: 'b',
            label: 'Kubelet ignores both files until the .bak suffix is renamed to .yaml.',
            correct: false,
            explanation: 'Kubelet does not filter by extension; any non-dot regular file in the directory is parsed as a static Pod.',
          },
        ],
      },
    ],
    parentAnchor: 'built-in-admission-controllers',
    parentSectionTitle: 'Built-In Admission Controllers',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ADMISSION_CONTROLLERS, STATIC_PODS, POD_SECURITY_LABELS],
  },
  {
    id: 'cks-5-4-imagepolicywebhook-fail-closed',
    number: 4,
    title: 'Wire ImagePolicyWebhook and defaultAllow',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'ImagePolicyWebhook is a built-in validating plugin (disabled by default) that sends an ImageReview (imagepolicy.k8s.io/v1alpha1) on Pod CREATE/UPDATE (including pods/ephemeralcontainers) to an HTTPS backend. Four pieces must agree on the control-plane node: an AdmissionConfiguration file, imagePolicy settings (kubeConfigFile, allowTTL, denyTTL, retryBackoff, defaultAllow), a backend kubeconfig (https URL, CA, client cert/key), and kube-apiserver flags plus a hostPath volumeMount so the container can read the files. On a cache miss when the backend call fails, defaultAllow: false fails closed (Forbidden); defaultAllow: true admits the Pod with annotation alpha.image-policy.k8s.io/failed-open: "true". Failed calls are never cached.',
    workedExample: {
      title: 'Configure fail-closed ImagePolicyWebhook settings',
      language: 'yaml',
      code: [
        'apiVersion: apiserver.config.k8s.io/v1',
        'kind: AdmissionConfiguration',
        'plugins:',
        '- name: ImagePolicyWebhook',
        '  configuration:',
        '    imagePolicy:',
        '      kubeConfigFile: /etc/kubernetes/admission/imagepolicy-kubeconfig.yaml',
        '      allowTTL: 50',
        '      denyTTL: 50',
        '      retryBackoff: 500',
        '      defaultAllow: false',
      ].join('\n'),
      takeaway:
        'If kube-apiserver keeps exiting after adding --admission-control-config-file, check crictl logs—the hostPath volumeMount is usually missing.',
    },
    checks: [
      {
        id: 'cks-5-4-imagepolicywebhook-fail-closed-q1',
        prompt: 'ImagePolicyWebhook is enabled with defaultAllow: false and the backend goes down. What happens to a new Pod whose image review misses the cache?',
        options: [
          {
            id: 'a',
            label: 'The request is rejected with Forbidden (fail-closed) and the failed call is not cached.',
            correct: true,
            explanation: 'Correct. defaultAllow: false rejects cache-miss Pods when the backend call fails; previously cached decisions keep applying until TTL/eviction.',
          },
          {
            id: 'b',
            label: 'The Pod is admitted with alpha.image-policy.k8s.io/failed-open: "true".',
            correct: false,
            explanation: 'That fail-open annotation only happens when defaultAllow is set to true.',
          },
        ],
      },
    ],
    parentAnchor: 'imagepolicywebhook-and-admissionconfiguration',
    parentSectionTitle: 'ImagePolicyWebhook and AdmissionConfiguration',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ADMISSION_CONTROLLERS, IMAGEPOLICY_API],
  },
  {
    id: 'cks-5-4-vap-and-map',
    number: 5,
    title: 'Native CEL Validation (VAP) and Mutation (MAP)',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'ValidatingAdmissionPolicy (Stable since v1.30) and MutatingAdmissionPolicy (Stable since v1.36) run declarative CEL inside kube-apiserver with no separate webhook service, and both plugins are enabled by default. Each requires a policy object plus a binding object before it takes effect: VAP bindings choose validationActions (Deny, Warn, Audit), while MAP bindings carry no validationActions and MAP requires reinvocationPolicy (Never or IfNeeded) and matches CREATE/UPDATE/CONNECT (never DELETE). When writing a Pod security VAP, check containers, initContainers, and ephemeralContainers and include pods/ephemeralcontainers in resourceRules.',
    workedExample: {
      title: 'Roll out a VAP binding safely before enforcing Deny',
      language: 'yaml',
      code: [
        'apiVersion: admissionregistration.k8s.io/v1',
        'kind: ValidatingAdmissionPolicyBinding',
        'metadata: { name: require-nonroot-pods-production }',
        'spec:',
        '  policyName: require-nonroot-pods.example.com',
        '  validationActions: ["Deny"]  # Start with Warn or Audit in staging',
        '  matchResources:',
        '    namespaceSelector: { matchLabels: { environment: production } }',
      ].join('\n'),
      takeaway:
        'A MAP runs before a VAP, so a MAP can supply a safe default while a VAP guarantees the final required state.',
    },
    checks: [
      {
        id: 'cks-5-4-vap-and-map-q1',
        prompt: 'You apply a ValidatingAdmissionPolicy with a CEL expression, but non-compliant Pods are still admitted without warning or denial. What is the first thing to check?',
        options: [
          {
            id: 'a',
            label: 'Whether a matching ValidatingAdmissionPolicyBinding exists with validationActions set (such as Deny or Warn).',
            correct: true,
            explanation: 'Correct. A ValidatingAdmissionPolicy alone is only a definition; a binding attaches it to resources and sets actions.',
          },
          {
            id: 'b',
            label: 'Whether an external webhook Deployment is running in kube-system.',
            correct: false,
            explanation: 'VAP evaluates CEL in-process inside kube-apiserver and requires no external webhook Deployment.',
          },
        ],
      },
    ],
    parentAnchor: 'validatingadmissionpolicy',
    parentSectionTitle: 'ValidatingAdmissionPolicy',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [VAP_DOCS, MAP_DOCS],
  },
  {
    id: 'cks-5-4-manifest-based-admission',
    number: 6,
    title: 'Manifest-Based Admission From Disk',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'API-based policies and webhooks cannot match admission configuration kinds themselves, so privileged users could delete or weaken them. Manifest-based admission control (Beta since Kubernetes 1.37, enabled by default via ManifestBasedAdmissionControlConfig) loads webhooks, VAPs, and MAPs from staticManifestsDir configured in --admission-control-config-file. Static objects must end in .static.k8s.io, cannot use paramKind/paramRef, require clientConfig.url for webhooks, run before API-based hooks, and are the only hooks evaluated on admission configuration kinds. Each control-plane node loads its own local directory.',
    workedExample: {
      title: 'Point ValidatingAdmissionPolicy at staticManifestsDir',
      language: 'yaml',
      code: [
        'apiVersion: apiserver.config.k8s.io/v1',
        'kind: AdmissionConfiguration',
        'plugins:',
        '- name: ValidatingAdmissionPolicy',
        '  configuration:',
        '    apiVersion: apiserver.config.k8s.io/v1',
        '    kind: ValidatingAdmissionPolicyConfiguration',
        '    staticManifestsDir: "/etc/kubernetes/admission/validating-policies/"',
      ].join('\n'),
      takeaway:
        'An invalid static manifest blocks API server startup, while a bad runtime reload logs an error and keeps the previous valid config active.',
    },
    checks: [
      {
        id: 'cks-5-4-manifest-based-admission-q1',
        prompt: 'Why can a manifest-based ValidatingAdmissionPolicy block deletion of a ValidatingWebhookConfiguration when an API-based VAP cannot?',
        options: [
          {
            id: 'a',
            label: 'Only manifest-based hooks run on admission configuration kinds themselves; API-based policies skip them to avoid self-lockout.',
            correct: true,
            explanation: 'Correct. Static policies loaded from staticManifestsDir run first and can protect API-based admission objects.',
          },
          {
            id: 'b',
            label: 'Because API-based VAPs cannot evaluate DELETE operations on any Kubernetes resource.',
            correct: false,
            explanation: 'API-based VAPs can match DELETE on ordinary resources, but they are excluded from admission configuration kinds.',
          },
        ],
      },
    ],
    parentAnchor: 'manifest-based-admission-configuration',
    parentSectionTitle: 'Manifest-Based Admission Configuration',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MANIFEST_ADMISSION, VAP_DOCS],
  },
  {
    id: 'cks-5-4-gatekeeper-kyverno-rollout',
    number: 7,
    title: 'Classify Admission Failures and Stage Rollouts',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Start every admission incident by classifying the error: a correct policy denial needs a workload fix, a wrong denial needs scope narrowing or rollback, a timeout needs webhook health, and a TLS error needs CA bundle checks. Starting in Kubernetes 1.37 (ExcludeAdmissionWebhookVirtualResources, beta default on), webhooks are no longer called for non-persisted authn/authz review kinds like SubjectAccessReviews. For external engines, roll out in dry-run or audit first (Gatekeeper ConstraintTemplate + Constraint with enforcementAction: dryrun; Kyverno policies.kyverno.io/v1 ValidatingPolicy with Audit—noting Kyverno v1.20 no longer executes legacy ClusterPolicy).',
    workedExample: {
      title: 'Triage admission failures by category',
      language: 'text',
      code: [
        'PodSecurity error -> inspect namespace pod-security.kubernetes.io/enforce and Pod securityContext',
        'Webhook error     -> inspect ValidatingWebhookConfiguration (failurePolicy, timeoutSeconds, rules, caBundle)',
        'Quota error       -> compare submitted Pod, LimitRange defaults, and ResourceQuota status',
      ].join('\n'),
      takeaway:
        'Define a rehearsed recovery runbook before enabling fail-closed webhooks on critical write paths.',
    },
    checks: [
      {
        id: 'cks-5-4-gatekeeper-kyverno-rollout-q1',
        prompt: 'A Kubernetes 1.37 cluster has a failing webhook that tries to match SubjectAccessReviews. Why does it no longer lock out authorization checks by default?',
        options: [
          {
            id: 'a',
            label: 'ExcludeAdmissionWebhookVirtualResources is enabled by default in 1.37, skipping webhooks for non-persisted authn/authz review kinds.',
            correct: true,
            explanation: 'Correct. Kubernetes 1.37 excludes non-persisted TokenReview and SubjectAccessReview kinds from admission webhooks by default.',
          },
          {
            id: 'b',
            label: 'Because all webhooks automatically switch from failurePolicy: Fail to Ignore during outages.',
            correct: false,
            explanation: 'failurePolicy: Fail still rejects matching persisted resource requests when a webhook is unreachable.',
          },
        ],
      },
    ],
    parentAnchor: 'failure-modes-and-operations',
    parentSectionTitle: 'Failure Modes and Operations',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [EXTENSIBLE_ADMISSION, WEBHOOK_GOOD_PRACTICES, ADMISSION_CONTROLLERS],
  },
];

export const CKS_MODULE_5_4_PACK: DailyPack = {
  id: 'cks-module-5.4',
  title: 'CKS Admission Controllers',
  subtitle: 'Seven 3–5 minute units on admission ordering, webhooks, built-ins, ImagePolicyWebhook, VAP/MAP, manifest-based admission, and failure triage.',
  parentModulePath: '/k8s/cks/part5-supply-chain-security/module-5.4-admission-controllers/',
  parentModuleTitle: 'Module 5.4: Admission Controllers',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
