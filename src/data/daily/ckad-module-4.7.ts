/**
 * Daily Dojo pack: seven units derived from CKAD Module 4.7 (Authentication, Authorization, and Admission Control),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'Local kind lab';
const LAB_URL = '/k8s/ckad/part4-environment/module-4.7-auth-and-admission/#hands-on-exercise';

const CONTROLLING_ACCESS = {
  title: 'Kubernetes Docs: Controlling Access to the Kubernetes API',
  url: 'https://kubernetes.io/docs/concepts/security/controlling-access/',
};
const AUTHENTICATION = {
  title: 'Kubernetes Docs: Authenticating',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authentication/',
};
const AUTHORIZATION = {
  title: 'Kubernetes Docs: Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authorization/',
};
const RBAC = {
  title: 'Kubernetes Docs: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};
const IMPERSONATION = {
  title: 'Kubernetes Docs: User Impersonation',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/user-impersonation/',
};
const ADMISSION_CONTROLLERS = {
  title: 'Kubernetes Docs: Admission Controllers',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
};
const PSA = {
  title: 'Kubernetes Docs: Pod Security Admission',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-admission/',
};
const PSS = {
  title: 'Kubernetes Docs: Pod Security Standards',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
};
const VAP = {
  title: 'Kubernetes Docs: Validating Admission Policy',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/',
};
const MAP = {
  title: 'Kubernetes Docs: Mutating Admission Policy',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/',
};
const KUBECTL_WHOAMI = {
  title: 'Kubernetes Docs: kubectl auth whoami',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/',
};
const KUBECTL_CAN_I = {
  title: 'Kubernetes Docs: kubectl auth can-i',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ckad-4-7-api-request-pipeline',
    number: 1,
    title: 'Trace the API Pipeline: Authn, Authz, Admission',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Every kube-apiserver request passes through Authentication (who you are; first matching authenticator wins; bad credentials return 401), then Authorization (ordered chain; first Allow or Deny wins; all NoOpinion becomes default-deny 403), then Admission Control on writes (CREATE, UPDATE, DELETE; HTTP PATCH maps to CREATE or UPDATE) and CONNECT requests. Read verbs (get, list, watch) bypass admission completely. Unlike authorization, admission is unanimous—any single denying controller aborts the request before etcd persistence.',
    workedExample: {
      title: 'Distinguish which gate rejected a request from the error',
      language: 'text',
      code: [
        'HTTP 401 Unauthorized                    -> Authentication (bad/expired credential)',
        'HTTP 403 naming system:anonymous         -> Missing credential + anonymous auth -> denied at Authz',
        'HTTP 403 "<user/sa> cannot <verb> ..."   -> Authorization (RBAC/authorizer chain)',
        'Forbidden "violates PodSecurity / VAP"   -> Validating Admission (writes/CONNECT only)',
      ].join('\n'),
      takeaway:
        'A 403 on kubectl get secrets can never come from Pod Security Admission or a ValidatingAdmissionPolicy because reads bypass admission.',
    },
    checks: [
      {
        id: 'ckad-4-7-api-request-pipeline-q1',
        prompt: 'A Pod running as checkout-sa in namespace payments gets "configmaps is forbidden: User system:serviceaccount:payments:checkout-sa cannot get resource configmaps". Which gate rejected it?',
        options: [
          {
            id: 'a',
            label: 'Authorization (RBAC); Authentication already identified the ServiceAccount and get bypasses admission.',
            correct: true,
            explanation: 'Correct. Inspect Roles/RoleBindings in payments and test with kubectl auth can-i.',
          },
          {
            id: 'b',
            label: 'Validating Admission, because a ValidatingAdmissionPolicy is blocking ConfigMap reads.',
            correct: false,
            explanation: 'Read verbs (get, list, watch) bypass admission control completely.',
          },
        ],
      },
    ],
    parentAnchor: 'the-kubernetes-api-request-pipeline',
    parentSectionTitle: 'The Kubernetes API Request Pipeline',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONTROLLING_ACCESS, AUTHORIZATION, ADMISSION_CONTROLLERS],
  },
  {
    id: 'ckad-4-7-authentication-whoami',
    number: 2,
    title: 'Identity Sources and kubectl auth whoami',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'ServiceAccounts are namespaced API objects (v1/ServiceAccount) mounted as short-lived signed JWTs (system:serviceaccount:<ns>:<name>), whereas Kubernetes has no User API object—human users come from X.509 client certificates (CN = username, O = groups; no certificate revocation until notAfter), OIDC JWTs, webhooks, or authenticating proxies. Run kubectl auth whoami (SelfSubjectReview) to confirm how kube-apiserver resolves your username and groups before debugging RBAC. If whoami returns 401 Unauthorized, fix credentials or kubeconfig first.',
    workedExample: {
      title: 'Inspect your resolved identity and impersonated groups',
      language: 'bash',
      code: [
        'kubectl auth whoami',
        'kubectl auth whoami -o yaml',
        'kubectl auth whoami --as=system:serviceaccount:payments:status-checker',
      ].join('\n'),
      takeaway:
        'When a request sends no credentials and anonymous auth is enabled, Kubernetes assigns system:anonymous (not 401) and sends it to Authorization.',
    },
    checks: [
      {
        id: 'ckad-4-7-authentication-whoami-q1',
        prompt: 'Running kubectl auth whoami returns "error: You must be logged in to the server (Unauthorized)". What should you investigate first?',
        options: [
          {
            id: 'a',
            label: 'Authentication credentials—expired client cert, stale OIDC token, or wrong kubeconfig context.',
            correct: true,
            explanation: 'Correct. HTTP 401 fails at Authentication before Authorization or RBAC ever evaluates.',
          },
          {
            id: 'b',
            label: 'Add a RoleBinding granting get on configmaps in the current namespace.',
            correct: false,
            explanation: 'RBAC bindings cannot fix a 401 authentication failure.',
          },
        ],
      },
    ],
    parentAnchor: 'authentication-proving-identity-to-the-api-server',
    parentSectionTitle: 'Authentication: Proving Identity to the API Server',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [AUTHENTICATION, KUBECTL_WHOAMI],
  },
  {
    id: 'ckad-4-7-rbac-scoping-subresources',
    number: 3,
    title: 'Least-Privilege RBAC, ClusterRole Reuse, and can-i',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'RBAC is purely additive (no deny rules). A RoleBinding grants permissions only inside its own namespace—even when its roleRef points to a cluster-scoped ClusterRole, making ClusterRole + RoleBinding the standard reusable least-privilege pattern. Verify apiGroups with kubectl api-resources ("" for pods/configmaps/secrets, "apps" for deployments, "discovery.k8s.io" for endpointslices), split subresources like pods/log into get-only rules, remember roleRef is immutable (delete and recreate to change it), and prove positive and negative access with kubectl auth can-i --as=system:serviceaccount:<ns>:<name>.',
    workedExample: {
      title: 'Bind a reusable ClusterRole inside one namespace and verify',
      language: 'bash',
      code: [
        'kubectl create rolebinding viewer-analytics -n analytics \\',
        '  --clusterrole=app-observer --serviceaccount=analytics:reporter',
        'kubectl auth can-i list deployments.apps --as=system:serviceaccount:analytics:reporter -n analytics',
        'kubectl auth can-i list deployments.apps --as=system:serviceaccount:analytics:reporter -n default',
      ].join('\n'),
      takeaway:
        'Passing --as=reporter instead of --as=system:serviceaccount:<ns>:reporter tests a regular user, not the ServiceAccount.',
    },
    checks: [
      {
        id: 'ckad-4-7-rbac-scoping-subresources-q1',
        prompt: 'You want ServiceAccount analytics:reporter to have ClusterRole/app-observer permissions ONLY in namespace analytics. Which binding should you create?',
        options: [
          {
            id: 'a',
            label: 'A RoleBinding in namespace analytics referencing ClusterRole/app-observer.',
            correct: true,
            explanation: 'Correct. A RoleBinding referencing a ClusterRole scopes those rules exclusively to the RoleBinding\'s namespace.',
          },
          {
            id: 'b',
            label: 'A ClusterRoleBinding referencing ClusterRole/app-observer with subject namespace analytics.',
            correct: false,
            explanation: 'A ClusterRoleBinding grants the permissions across every namespace in the cluster.',
          },
        ],
      },
      {
        id: 'ckad-4-7-rbac-scoping-subresources-q2',
        prompt: 'Why does kubectl edit rolebinding metrics-binding fail when you change roleRef.name to a different Role?',
        options: [
          {
            id: 'a',
            label: 'roleRef is immutable on RoleBinding and ClusterRoleBinding; delete and recreate the binding instead.',
            correct: true,
            explanation: 'Correct. Immutability prevents someone with update permission on subjects from swapping in a privileged role.',
          },
          {
            id: 'b',
            label: 'Because RoleBindings lock permanently once a ServiceAccount token is mounted.',
            correct: false,
            explanation: 'You can delete and recreate (or kubectl replace --force) the RoleBinding at any time.',
          },
        ],
      },
    ],
    parentAnchor: 'writing-least-privilege-application-rbac',
    parentSectionTitle: 'Writing Least-Privilege Application RBAC',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RBAC, IMPERSONATION, KUBECTL_CAN_I],
  },
  {
    id: 'ckad-4-7-mutating-before-validating',
    number: 4,
    title: 'Decoding, Mutating Phase, and Validating Phase',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'For CREATE, UPDATE, and PATCH object writes, kube-apiserver first decodes and validates fields (Strict rejects unknown/duplicate fields), then runs Mutating Admission (ServiceAccount, LimitRanger defaulting, DefaultStorageClass, NamespaceLifecycle.Admit, MutatingAdmissionPolicy [GA 1.36], mutating webhooks), then post-mutation resource validation, and finally Validating Admission (PodSecurity, ResourceQuota, LimitRanger bounds, ValidatingAdmissionPolicy, validating webhooks). Because mutation runs first, LimitRanger defaults can satisfy a ResourceQuota requiring limits, and PodSecurity catches non-compliant sidecars injected by mutators.',
    workedExample: {
      title: 'Follow an object write through admission order',
      language: 'text',
      code: [
        '1. Decode & field validation (Strict rejects unknown/duplicate fields)',
        '2. Mutating admission (LimitRanger defaults, MutatingAdmissionPolicy, mutating webhooks)',
        '3. Post-mutation resource validation (SSA create adds an extra create authz check)',
        '4. Validating admission (PodSecurity, ResourceQuota, ValidatingAdmissionPolicy)',
        '5. Persist to etcd (live writes only; dry-run skips persistence)',
      ].join('\n'),
      takeaway:
        'Validating controllers always evaluate the post-mutation object, including every default and injected sidecar.',
    },
    checks: [
      {
        id: 'ckad-4-7-mutating-before-validating-q1',
        prompt: 'A namespace has a LimitRange injecting default container limits and a ResourceQuota requiring every Pod to specify limits (with ample headroom). Will a Pod omitting limits be admitted?',
        options: [
          {
            id: 'a',
            label: 'Yes; mutating LimitRanger injects the default limits before validating ResourceQuota evaluates the Pod.',
            correct: true,
            explanation: 'Correct. Mutating admission runs before post-mutation validation and validating admission.',
          },
          {
            id: 'b',
            label: 'No; ResourceQuota always inspects the raw YAML before LimitRanger runs.',
            correct: false,
            explanation: 'ResourceQuota is a validating admission controller and inspects the mutated object.',
          },
        ],
      },
    ],
    parentAnchor: 'admission-control-mutating-and-validating-before-persistence',
    parentSectionTitle: 'Admission Control: Mutating and Validating Before Persistence',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ADMISSION_CONTROLLERS, MAP],
  },
  {
    id: 'ckad-4-7-psa-profiles-and-labels',
    number: 5,
    title: 'Pod Security Admission Profiles, Modes, and Dry-Run',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Pod Security Admission enforces three cumulative namespace profiles: privileged (unrestricted), baseline (forbids privileged, host namespaces/hostPath/hostPort, dangerous capabilities, and probe/hook host fields), and restricted (adds safe volume types, Linux-only allowPrivilegeEscalation: false, capabilities.drop: ["ALL"], seccompProfile RuntimeDefault/Localhost, plus runAsNonRoot: true and non-zero/unset runAsUser for host-user-namespace Pods; hostUsers: false relaxes runAsNonRoot/runAsUser on v1.35+). Pin versions (enforce-version: v1.37) and preview tightenings with kubectl label --dry-run=server. Omitting warn inherits enforce\'s stricter level; audit does not.',
    workedExample: {
      title: 'Dry-run a restricted PSA label upgrade before enforcing',
      language: 'bash',
      code: [
        'kubectl label --dry-run=server --overwrite namespace payments \\',
        '  pod-security.kubernetes.io/enforce=restricted \\',
        '  pod-security.kubernetes.io/enforce-version=v1.37',
      ].join('\n'),
      takeaway:
        'Tightening PSA never evicts already-running Pods, but it blocks replacement Pods on future rollouts or node drains.',
    },
    checks: [
      {
        id: 'ckad-4-7-psa-profiles-and-labels-q1',
        prompt: 'Why should production namespaces pin pod-security.kubernetes.io/enforce-version (e.g., v1.37) instead of leaving it unset (latest)?',
        options: [
          {
            id: 'a',
            label: 'To prevent a future Kubernetes upgrade with stricter controls from unexpectedly rejecting replacement Pods during rollouts or drains.',
            correct: true,
            explanation: 'Correct. Version pinning freezes the enforced Pod Security Standard revision until you intentionally test and bump it.',
          },
          {
            id: 'b',
            label: 'Because enforce mode is ignored unless enforce-version is explicitly labeled.',
            correct: false,
            explanation: 'Omitting enforce-version defaults to latest rather than disabling enforcement.',
          },
        ],
      },
    ],
    parentAnchor: 'namespace-labels-and-the-three-modes',
    parentSectionTitle: 'Namespace Labels and the Three Modes',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PSA, PSS],
  },
  {
    id: 'ckad-4-7-psa-deployment-trap',
    number: 6,
    title: 'Why PSA Allows a Non-Compliant Deployment but Blocks Its Pods',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'PSA warn and audit evaluate workload controllers (Deployment, StatefulSet, Job, CronJob), but enforce applies ONLY to Pod objects (at creation and significant updates). Consequently, kubectl apply on a non-compliant Deployment in an enforce=restricted namespace succeeds (printing a warning if warn is restricted) while the ReplicaSet controller\'s Pod creations fail with FailedCreate events. Remember every container, initContainer, and ephemeralContainer on a Linux Pod needs container-level allowPrivilegeEscalation: false and capabilities.drop: ["ALL"], while runAsNonRoot and seccompProfile can be inherited from the Pod level.',
    workedExample: {
      title: 'Find the hidden PSA rejection behind a 0/N Deployment',
      language: 'bash',
      code: [
        'kubectl get deploy,rs,pods -n payments',
        'kubectl describe rs -n payments | grep -A3 FailedCreate',
        'kubectl get events -n payments --field-selector reason=FailedCreate',
      ].join('\n'),
      takeaway:
        'PSA checks manifest fields at admission (not image metadata); set an explicit non-zero runAsUser when an image defaults to root so kubelet starts it under runAsNonRoot: true.',
    },
    checks: [
      {
        id: 'ckad-4-7-psa-deployment-trap-q1',
        prompt: 'In an enforce=restricted, warn=restricted namespace, kubectl apply creates a Deployment with a warning, yet kubectl get pods is empty. Why?',
        options: [
          {
            id: 'a',
            label: 'PSA warn evaluated the Deployment, while enforce applies only to Pod objects—blocking the ReplicaSet\'s Pod creations (visible in ReplicaSet FailedCreate events).',
            correct: true,
            explanation: 'Correct. Inspect kubectl describe rs or namespace events to see the exact PodSecurity violation.',
          },
          {
            id: 'b',
            label: 'The Deployment\'s ServiceAccount lacks RBAC permission to create Pods.',
            correct: false,
            explanation: 'The ReplicaSet controller uses its own control-plane identity, not the Pod\'s ServiceAccount, to create Pods.',
          },
        ],
      },
    ],
    parentAnchor: 'the-critical-developer-trap-deployments-vs-pods-under-psa',
    parentSectionTitle: 'The Critical Developer Trap: Deployments vs Pods Under PSA',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PSA, PSS],
  },
  {
    id: 'ckad-4-7-vap-and-map-cel',
    number: 7,
    title: 'ValidatingAdmissionPolicy, Bindings, and CEL Guardrails',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'ValidatingAdmissionPolicy (Stable v1.30) enforces custom declarative CEL rules in-process inside kube-apiserver with no external webhook. It takes two cluster-scoped objects: the Policy (matchConstraints + CEL validations) and a Binding (policyName, namespaceSelector/objectSelector, and validationActions). Without a Binding, a Policy does nothing. validationActions accepts [Deny], [Deny, Audit], or [Warn, Audit]—never Deny and Warn together. Guard optional maps in CEL with has(object.metadata.labels) before key lookup, and remember kubectl scale writes deployments/scale rather than deployments.',
    workedExample: {
      title: 'Bind a replica-cap ValidatingAdmissionPolicy to staging namespaces',
      language: 'yaml',
      code: [
        'apiVersion: admissionregistration.k8s.io/v1',
        'kind: ValidatingAdmissionPolicyBinding',
        'metadata: { name: cap-replicas-staging.example.com }',
        'spec:',
        '  policyName: cap-replicas.example.com',
        '  validationActions: [Deny]',
        '  matchResources:',
        '    namespaceSelector: { matchLabels: { environment: staging } }',
      ].join('\n'),
      takeaway:
        'MutatingAdmissionPolicy (GA v1.36) uses the same Policy + Binding + CEL model to inject defaults or labels in-process before validating admission runs.',
    },
    checks: [
      {
        id: 'ckad-4-7-vap-and-map-cel-q1',
        prompt: 'A teammate tries to set validationActions: [Deny, Warn] on a ValidatingAdmissionPolicyBinding scoped to environment=staging. What happens, and why is production unaffected?',
        options: [
          {
            id: 'a',
            label: 'API validation rejects [Deny, Warn] together (use [Deny, Audit] or [Warn, Audit]), and production is outside the binding\'s namespaceSelector.',
            correct: true,
            explanation: 'Correct. Deny already returns the rejection message in the response body, and the binding scopes which namespaces match.',
          },
          {
            id: 'b',
            label: '[Deny, Warn] is valid, and production is unaffected only because ValidatingAdmissionPolicy skips UPDATE calls.',
            correct: false,
            explanation: 'Combining Deny and Warn is invalid, and VAP evaluates whichever operations matchConstraints specifies (including UPDATE).',
          },
        ],
      },
    ],
    parentAnchor: 'validatingadmissionpolicy-and-mutatingadmissionpolicy-awareness',
    parentSectionTitle: 'ValidatingAdmissionPolicy (and MutatingAdmissionPolicy Awareness)',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [VAP, MAP],
  },
];

export const CKAD_MODULE_4_7_PACK: DailyPack = {
  id: 'ckad-module-4.7',
  title: 'CKAD Auth & Admission Control',
  subtitle: 'Seven 3–5 minute units on the API request pipeline, authentication, least-privilege RBAC, Pod Security Admission, and ValidatingAdmissionPolicy.',
  parentModulePath: '/k8s/ckad/part4-environment/module-4.7-auth-and-admission/',
  parentModuleTitle: 'Module 4.7: Authentication, Authorization, and Admission Control',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
