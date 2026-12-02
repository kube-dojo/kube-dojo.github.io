/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.5 (ServiceAccounts), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_5_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.5-serviceaccounts/';
export const CKAD_MODULE_4_5_PARENT_TITLE = 'Module 4.5: ServiceAccounts';
export const CKAD_MODULE_4_5_LAB_ID = 'ckad-4.5-serviceaccounts';
export const CKAD_MODULE_4_5_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.5-serviceaccounts';

const SERVICE_ACCOUNTS = {
  title: 'Kubernetes Docs: Service Accounts',
  url: 'https://kubernetes.io/docs/concepts/security/service-accounts/',
};
const CONFIGURE_SERVICE_ACCOUNT = {
  title: 'Kubernetes Docs: Configure Service Accounts for Pods',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
};
const MANAGING_SERVICE_ACCOUNTS = {
  title: 'Kubernetes Docs: Managing Service Accounts',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/',
};
const PROJECTED_VOLUMES = {
  title: 'Kubernetes Docs: Projected Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
};
const KUBECTL_CREATE_TOKEN = {
  title: 'Kubernetes Docs: kubectl create token',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_token/',
};
const KUBECTL_SET_SERVICEACCOUNT = {
  title: 'Kubernetes Docs: kubectl set serviceaccount',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_serviceaccount/',
};
const AUTHENTICATING = {
  title: 'Kubernetes Docs: Authenticating',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authentication/',
};
const RBAC = {
  title: 'Kubernetes Docs: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};

export const CKAD_MODULE_4_5_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-5-workload-identity',
    number: 1,
    title: 'Every Pod Has an Identity',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A ServiceAccount is the namespaced Kubernetes identity for processes in Pods; human users come from outside the cluster and have no User object. Every namespace gets a ServiceAccount named default shortly after it is created. When a Pod leaves spec.serviceAccountName empty, the ServiceAccount admission controller writes default into it, so "no ServiceAccount in my YAML" still means an authenticated identity, and it still means a mounted token unless automounting is off. The API server knows that identity as the username system:serviceaccount:<namespace>:<name>, in the groups system:serviceaccounts and system:serviceaccounts:<namespace>, which is the string you see in forbidden errors and audit events. The ServiceAccount object itself says little: since Kubernetes 1.35, kubectl get serviceaccount shows only NAME and AGE, and kubectl describe sa shows labels, annotations, image pull secrets and events, with no Tokens line. To learn whether a workload holds a credential, read the Pod, not the ServiceAccount.',
    workedExample: {
      title: 'The identity was added server-side',
      language: 'bash',
      code: [
        'kubectl run probe --image=curlimages/curl:8.23.0 --restart=Never --command -- sleep 3600',
        "kubectl get pod probe -o jsonpath='{.spec.serviceAccountName}'",
        '# default',
        'kubectl get serviceaccount',
        '# NAME      AGE',
        '# default   10d',
      ].join('\n'),
      takeaway: 'The manifest named no ServiceAccount; admission assigned default, and the Pod spec is where you see it.',
    },
    checks: [
      {
        id: 'ckad-4-5-workload-identity-q1',
        prompt: 'A Pod manifest has no serviceAccountName. What does the stored Pod spec say after admission?',
        options: [
          {
            id: 'a',
            label: 'serviceAccountName: default',
            correct: true,
            explanation: 'Correct. The ServiceAccount admission controller fills in the namespace default when the field is empty.',
          },
          {
            id: 'b',
            label: 'Nothing: the Pod runs without an identity.',
            correct: false,
            explanation: 'There is no identity-free Pod. Leaving the field out assigns default, which is still authenticated.',
          },
        ],
      },
    ],
    parentAnchor: 'serviceaccounts-as-workload-identity',
    parentSectionTitle: 'ServiceAccounts as Workload Identity',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [SERVICE_ACCOUNTS, AUTHENTICATING],
  },
  {
    id: 'ckad-4-5-assign-identity',
    number: 2,
    title: 'Put the Identity in the Pod Template',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Create a purpose-built identity with kubectl create serviceaccount my-app-sa (or kubectl create sa in a namespace with -n) and reference it with spec.serviceAccountName. The field lives at the Pod spec level because every container in a Pod shares one identity. For Deployments, StatefulSets, DaemonSets and Jobs it belongs in the Pod template, spec.template.spec; for a CronJob it is spec.jobTemplate.spec.template.spec, and a change there affects only Jobs created later. A field placed on the controller object assigns nothing. kubectl set serviceaccount deployment/my-app my-app-sa edits a Deployment template for you and starts a rollout. A Job\'s Pod template cannot change after creation, so a Job with the wrong identity is replaced, not edited. The ServiceAccount must exist in the Pod\'s own namespace: admission looks it up there and refuses the Pod with a Forbidden error containing error looking up service account <namespace>/<name> when it is missing. You cannot change serviceAccountName on a running Pod; the API server refuses that update. Change the template (or replace the Job), let the controller create new Pods, and verify those new Pods rather than an old one from the previous ReplicaSet.',
    workedExample: {
      title: 'Assign and verify through the template',
      language: 'bash',
      code: [
        'kubectl create serviceaccount my-app-sa',
        'kubectl set serviceaccount deployment/my-app my-app-sa',
        'kubectl rollout status deployment/my-app',
        "kubectl get pods -l app=my-app -o jsonpath='{.items[*].spec.serviceAccountName}'",
        '# my-app-sa my-app-sa',
      ].join('\n'),
      takeaway: 'Identity is part of the Pod template; a template change means new Pods, and the new Pods are what you verify.',
    },
    checks: [
      {
        id: 'ckad-4-5-assign-identity-q1',
        prompt: 'You run kubectl edit on a running Pod and change serviceAccountName. What happens?',
        options: [
          {
            id: 'a',
            label: 'The API server refuses the update.',
            correct: true,
            explanation: 'Correct. serviceAccountName cannot be changed on an existing Pod; change the controller template instead.',
          },
          {
            id: 'b',
            label: 'The kubelet swaps the token in the running container.',
            correct: false,
            explanation: 'No in-place identity swap exists. New identity means new Pods created from an updated template.',
          },
        ],
      },
    ],
    parentAnchor: 'creating-and-assigning-purpose-built-identities',
    parentSectionTitle: 'Creating and Assigning Purpose-Built Identities',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [CONFIGURE_SERVICE_ACCOUNT, KUBECTL_SET_SERVICEACCOUNT],
  },
  {
    id: 'ckad-4-5-projected-volume',
    number: 3,
    title: 'Three Files from One Projected Volume',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'When automounting is allowed, admission adds a projected volume named kube-api-access- plus five random characters and mounts it read-only at /var/run/secrets/kubernetes.io/serviceaccount in every container that does not already mount something there. The volume has three sources, and each becomes one file. token comes from a serviceAccountToken source with expirationSeconds 3607: a JWT the client sends as Authorization: Bearer. ca.crt comes from the namespace\'s kube-root-ca.crt ConfigMap and lets the client verify that https://kubernetes.default.svc is the real API server. namespace comes from the Downward API field metadata.namespace, so code need not hard-code where it runs. In-cluster client libraries read exactly these paths, which is why they work without a kubeconfig. Inspect the files with ls and the namespace file with cat, but do not print the token into a terminal: anyone who reads your scrollback could use it until it expires.',
    workedExample: {
      title: 'What admission wrote and what the container sees',
      language: 'bash',
      code: [
        "kubectl get pod my-pod -o jsonpath='{.spec.volumes[0].name}'",
        '# kube-api-access-x7k2p',
        'kubectl exec my-pod -- ls /var/run/secrets/kubernetes.io/serviceaccount/',
        '# ca.crt',
        '# namespace',
        '# token',
      ].join('\n'),
      takeaway: 'Token proves who is calling, ca.crt proves which server answers, namespace says where the caller runs.',
    },
    checks: [
      {
        id: 'ckad-4-5-projected-volume-q1',
        prompt: 'Which projected file lets an in-Pod client verify the API server\'s TLS certificate?',
        options: [
          {
            id: 'a',
            label: 'ca.crt, from the kube-root-ca.crt ConfigMap',
            correct: true,
            explanation: 'Correct. The CA bundle lets the client trust https://kubernetes.default.svc.',
          },
          {
            id: 'b',
            label: 'token, because the JWT is signed',
            correct: false,
            explanation: 'The token signature lets the API server trust the client, not the other way round.',
          },
          {
            id: 'c',
            label: 'namespace, because it names the cluster',
            correct: false,
            explanation: 'The namespace file only says which namespace the Pod runs in.',
          },
        ],
      },
    ],
    parentAnchor: 'token-projection-and-api-calls-from-inside-a-pod',
    parentSectionTitle: 'Token Projection and API Calls from Inside a Pod',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [MANAGING_SERVICE_ACCOUNTS, PROJECTED_VOLUMES],
  },
  {
    id: 'ckad-4-5-bound-token-lifetime',
    number: 4,
    title: 'Bound Tokens, exp and warnafter',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The Pod token is a JWT whose payload carries iss, sub (the ServiceAccount username), aud (by default the API server\'s own audience), iat, nbf, exp and a unique jti, plus a kubernetes.io claim naming the namespace, the serviceaccount, the pod it is bound to and the node that Pod runs on. Because it is bound to the Pod, it stops authenticating once the Pod is deleted. The kubelet requests it through the TokenRequest API with 3607 seconds; the response reports an expiration that far away, and the kubelet rewrites the file once the token is older than 80% of it or 24 hours. Decode it and exp is about a year away: by default the API server sets exp a year out for exactly this kind of request (Pod-bound, exactly 3607 seconds, API server audience only) and records the requested hour in warnafter. warnafter is a stale-use threshold, not an expiry: later requests still authenticate while exp and the Pod binding hold, but are audited as stale-token uses, which exposes clients that read the file once and never reload it. A token that misses any of the three conditions, such as one with a custom audience, gets no extension.',
    workedExample: {
      title: 'Decoded claims of a default Pod token (illustrative)',
      language: 'text',
      code: [
        'claims: aud exp iat iss jti kubernetes.io name namespace nbf node pod serviceaccount sub uid warnafter',
        'aud: "https://kubernetes.default.svc.cluster.local"',
        'exp in 364 days; warnafter in 47 minutes',
      ].join('\n'),
      takeaway: 'exp and the Pod binding decide whether the token authenticates; warnafter marks when a use counts as stale; the kubelet rotates on the hour.',
    },
    checks: [
      {
        id: 'ckad-4-5-bound-token-lifetime-q1',
        prompt: 'A script copies the default Pod token at startup and reuses it for three hours. What does the API server do with calls after the first hour?',
        options: [
          {
            id: 'a',
            label: 'Accepts them but records them as stale-token uses.',
            correct: true,
            explanation: 'Correct. The extended exp keeps the token valid; warnafter marks the uses that should have reloaded the file.',
          },
          {
            id: 'b',
            label: 'Rejects them with 401 after exactly 3607 seconds.',
            correct: false,
            explanation: 'Not by default. The API server extends exp for this token shape and only warns after warnafter.',
          },
        ],
      },
    ],
    parentAnchor: 'token-projection-and-api-calls-from-inside-a-pod',
    parentSectionTitle: 'Token Projection and API Calls from Inside a Pod',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [MANAGING_SERVICE_ACCOUNTS, AUTHENTICATING],
  },
  {
    id: 'ckad-4-5-automount',
    number: 5,
    title: 'No API Calls, No Token',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A workload that never calls the Kubernetes API should not carry an API credential: a static web server with a mounted token turns every file-read bug into a possible control-plane request. Set automountServiceAccountToken: false and admission adds no kube-api-access- volume. You can set it in two places. On a ServiceAccount it is the default for every Pod using that identity. On a Pod it overrides the ServiceAccount: admission reads the Pod field first and consults the ServiceAccount only when the Pod leaves it unset. So a Pod with true still gets the injected token from a ServiceAccount set to false, and a Pod with false gets no injected volume whatever its ServiceAccount says. The setting covers only that injection: a serviceAccountToken source the Pod declares in its own projected volume is still mounted. With neither, the Pod still has an identity (default, if nothing else is named), but no file to present. Removing the mount is a stronger control than an empty Role because it removes the bearer credential from the filesystem.',
    workedExample: {
      title: 'Prove the absence from spec and filesystem',
      language: 'bash',
      code: [
        "kubectl get pod dojo-no-api -o jsonpath='sa={.spec.serviceAccountName} automount={.spec.automountServiceAccountToken} volumes={.spec.volumes}'",
        '# sa=default automount=false volumes=',
        "kubectl exec dojo-no-api -- sh -c 'test -e /var/run/secrets/kubernetes.io/serviceaccount/token; echo $?'",
        '# 1',
      ].join('\n'),
      takeaway: 'Identity without credential: the Pod is still default, but it has nothing to authenticate with.',
    },
    checks: [
      {
        id: 'ckad-4-5-automount-q1',
        prompt: 'A ServiceAccount sets automountServiceAccountToken: false. A Pod using it sets automountServiceAccountToken: true. Does the Pod get a token?',
        options: [
          {
            id: 'a',
            label: 'Yes, the Pod field wins.',
            correct: true,
            explanation: 'Correct. Admission checks the Pod field first and uses the ServiceAccount field only when the Pod leaves it unset, so the kube-api-access volume is injected.',
          },
          {
            id: 'b',
            label: 'No, the ServiceAccount field always wins.',
            correct: false,
            explanation: 'The ServiceAccount field is only a default; an explicit Pod value overrides it.',
          },
        ],
      },
    ],
    parentAnchor: 'disabling-automount-and-choosing-token-lifetimes',
    parentSectionTitle: 'Disabling Automount and Choosing Token Lifetimes',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [CONFIGURE_SERVICE_ACCOUNT],
  },
  {
    id: 'ckad-4-5-create-token-legacy',
    number: 6,
    title: 'kubectl create token and Legacy Token Secrets',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'For testing from a workstation, kubectl create token my-app-sa asks the TokenRequest API for a short-lived token. Without --duration the token lasts one hour; under ten minutes is rejected, and above the API server\'s maximum (never below one hour) is shortened with a warning. --audience requests a token for another recipient, and --bound-object-kind Pod, Secret or Node with --bound-object-name makes it stop working when that object is deleted. Before Kubernetes 1.24 the control plane created a never-expiring token Secret of type kubernetes.io/service-account-token for every ServiceAccount. 1.24 stopped that by default, and from 1.27 it cannot be switched back on. The legacy cleaner treats a token Secret listed in its ServiceAccount\'s secrets field as auto-generated: after a year unused and unmounted it is labelled kubernetes.io/legacy-token-invalid-since and refused, then deleted after another unused year. A Secret of that type that you create yourself, annotated kubernetes.io/service-account.name, is still filled with a non-expiring token; the cleaner skips it unless the ServiceAccount lists it, and it goes away only when someone deletes it or its ServiceAccount, so do not create one for new work.',
    workedExample: {
      title: 'Short-lived and bound versus long-lived',
      language: 'bash',
      code: [
        'kubectl create token my-app-sa --duration=10m',
        'kubectl create token my-app-sa --bound-object-kind Pod --bound-object-name my-pod',
        '# Audit for long-lived tokens:',
        'kubectl get secrets -A --field-selector type=kubernetes.io/service-account-token',
      ].join('\n'),
      takeaway: 'Prefer short, bound TokenRequest tokens; every service-account-token Secret needs a stated reason to exist.',
    },
    checks: [
      {
        id: 'ckad-4-5-create-token-legacy-q1',
        prompt: 'You run kubectl create token my-app-sa --duration=5m. What happens?',
        options: [
          {
            id: 'a',
            label: 'The request is rejected: the minimum is ten minutes.',
            correct: true,
            explanation: 'Correct. TokenRequest validation refuses a duration less than 10 minutes.',
          },
          {
            id: 'b',
            label: 'The API server silently raises it to one hour.',
            correct: false,
            explanation: 'Only an over-maximum request is shortened, with a warning; a too-short one is invalid.',
          },
        ],
      },
      {
        id: 'ckad-4-5-create-token-legacy-q2',
        prompt: 'You created a token Secret by hand last year and never added it to the ServiceAccount\'s secrets field. Will the legacy token cleaner delete it?',
        options: [
          {
            id: 'a',
            label: 'No, it only handles token Secrets the ServiceAccount lists.',
            correct: true,
            explanation: 'Correct. Its token never expires, so delete the Secret deliberately; deleting the ServiceAccount also removes it.',
          },
          {
            id: 'b',
            label: 'Yes, every service-account-token Secret expires after a year.',
            correct: false,
            explanation: 'The cleaner treats only Secrets the ServiceAccount lists in secrets as auto-generated and skips the rest.',
          },
        ],
      },
    ],
    parentAnchor: 'legacy-token-secrets',
    parentSectionTitle: 'Legacy Token Secrets',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [KUBECTL_CREATE_TOKEN, MANAGING_SERVICE_ACCOUNTS],
  },
  {
    id: 'ckad-4-5-authn-vs-authz',
    number: 7,
    title: '401 Is Identity, 403 Is Permission',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Authentication decides who is calling; authorization decides what that caller may do. A 401 Unauthorized means the API server could not authenticate the token it was sent: expired, bound to a deleted Pod, signed by an untrusted key, or minted for another audience; a request carrying a token never falls back to anonymous. A 403 Forbidden means the request was attributed to a subject and authorization said no, so read the subject: User "system:serviceaccount:sa-lab:dojo-reader" cannot list resource "pods" means the token worked. A request with no token at all, on kubeadm and kind clusters where anonymous authentication is on, gets a 403 naming system:anonymous, which points at the token mount instead. Fix a 403 naming your ServiceAccount with a Role and RoleBinding for the exact verb and resource in the right namespace, not with a new token. Test from outside with kubectl auth can-i list pods --as=system:serviceaccount:<ns>:<name> -n <ns>, which prints yes or no and exits non-zero for no, and kubectl auth whoami --as=... to see the resolved username and groups.',
    workedExample: {
      title: 'Grant only what the error asked for',
      language: 'bash',
      code: [
        'kubectl create role pod-reader --verb=get,list,watch --resource=pods -n sa-lab',
        'kubectl create rolebinding dojo-reader-pods --role=pod-reader \\',
        '  --serviceaccount=sa-lab:dojo-reader -n sa-lab',
        'kubectl auth can-i list pods --as=system:serviceaccount:sa-lab:dojo-reader -n sa-lab',
        '# yes',
        'kubectl auth can-i get secrets --as=system:serviceaccount:sa-lab:dojo-reader -n sa-lab',
        '# no',
      ].join('\n'),
      takeaway: 'The 403 named the subject, so the token worked; the only missing piece was a namespaced RBAC rule.',
    },
    checks: [
      {
        id: 'ckad-4-5-authn-vs-authz-q1',
        prompt: 'An in-Pod call fails with 403 and the message names system:serviceaccount:app:reporter. What do you change?',
        options: [
          {
            id: 'a',
            label: 'Add a Role and RoleBinding for that subject, verb and resource.',
            correct: true,
            explanation: 'Correct. The API server identified the subject, so authentication succeeded and only authorization failed.',
          },
          {
            id: 'b',
            label: 'Recreate the Pod so it gets a fresh token.',
            correct: false,
            explanation: 'A fresh token authenticates the same subject; RBAC would refuse it the same way.',
          },
        ],
      },
      {
        id: 'ckad-4-5-authn-vs-authz-q2',
        prompt: 'A Pod sends a token minted with --audience vault to https://kubernetes.default.svc. What status do you expect?',
        options: [
          {
            id: 'a',
            label: '401 Unauthorized',
            correct: true,
            explanation: 'Correct. The audience is not one of the API server\'s, so the token is rejected before RBAC runs, and a request that carried a token is never retried as anonymous.',
          },
          {
            id: 'b',
            label: '403 Forbidden',
            correct: false,
            explanation: 'A 403 needs a subject the request was attributed to. This request sent a token the API server rejects, so it never gets one.',
          },
        ],
      },
    ],
    parentAnchor: 'rbac-debugging-identity-is-not-authorization',
    parentSectionTitle: 'RBAC Debugging: Identity Is Not Authorization',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [AUTHENTICATING, RBAC],
  },
  {
    id: 'ckad-4-5-namespace-audit',
    number: 8,
    title: 'Audit the Chain, Not Just the Role',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Auditing a namespace starts with inventory, then judgment. List the ServiceAccounts and ask whether each name maps to a real workload role. List which Pods use each identity: one custom-columns query shows the Pod name, spec.serviceAccountName and spec.automountServiceAccountToken together. That is inventory, not proof: <none> means the ServiceAccount\'s field decides, so confirm a token from the stored spec.volumes (a kube-api-access volume or an explicit serviceAccountToken source). For each workload, ask whether it calls the API at all; if not, the finding is "remove the token", not "shrink the Role". For workloads that do, check the whole chain: a purpose-built ServiceAccount, a token mounted only where needed, and a RoleBinding that grants the narrow Role to that subject. A narrow Role bound to default is still risky because every Pod that forgot a ServiceAccount shares it. Finally, list Secrets of type kubernetes.io/service-account-token and require a reason for each. Write findings as testable statements, and when cleaning up, update the workload template before deleting the old ServiceAccount, or admission will refuse the replacement Pods.',
    workedExample: {
      title: 'One-screen identity inventory',
      language: 'bash',
      code: [
        'kubectl get pods -n payments \\',
        '  -o custom-columns=NAME:.metadata.name,SA:.spec.serviceAccountName,AUTOMOUNT:.spec.automountServiceAccountToken',
        '# NAME        SA               AUTOMOUNT',
        '# frontend-x  default          <none>',
        '# invoicer-y  invoice-reader   <none>',
      ].join('\n'),
      takeaway: 'frontend runs as default with no Pod-level choice: check its spec.volumes before reporting a token it may not need.',
    },
    checks: [
      {
        id: 'ckad-4-5-namespace-audit-q1',
        prompt: 'A static frontend never calls the API but mounts the default token. Which finding is strongest?',
        options: [
          {
            id: 'a',
            label: 'Disable token automounting for the frontend.',
            correct: true,
            explanation: 'Correct. Removing the credential beats any RBAC tuning for a workload that never needs it.',
          },
          {
            id: 'b',
            label: 'Bind an empty Role to the default ServiceAccount.',
            correct: false,
            explanation: 'The token would still sit on the filesystem, and default stays a shared identity.',
          },
        ],
      },
    ],
    parentAnchor: 'auditing-existing-namespace-posture',
    parentSectionTitle: 'Auditing Existing Namespace Posture',
    labId: CKAD_MODULE_4_5_LAB_ID,
    labUrl: CKAD_MODULE_4_5_LAB_URL,
    sources: [SERVICE_ACCOUNTS, MANAGING_SERVICE_ACCOUNTS],
  },
];

export const CKAD_MODULE_4_5_PACK: DailyPack = {
  id: 'ckad-module-4.5',
  title: 'CKAD ServiceAccounts',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.5 — workload identity, assigning ServiceAccounts, the projected token volume, bound token lifetime, automount, kubectl create token and legacy token Secrets, 401 versus 403, and namespace audits.',
  parentModulePath: CKAD_MODULE_4_5_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_5_PARENT_TITLE,
  labId: CKAD_MODULE_4_5_LAB_ID,
  labUrl: CKAD_MODULE_4_5_LAB_URL,
  units: CKAD_MODULE_4_5_UNITS,
};
