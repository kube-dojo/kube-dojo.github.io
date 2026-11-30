/**
 * Daily Dojo pack: eight units derived from CKA Module 1.6 (RBAC - Role-Based Access Control),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_6_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.6-rbac/';
export const CKA_MODULE_1_6_PARENT_TITLE = 'Module 1.6: RBAC - Role-Based Access Control';
export const CKA_MODULE_1_6_LAB_ID = 'cka-1.6-rbac';
export const CKA_MODULE_1_6_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.6-rbac';

const AUTHORIZATION = {
  title: 'Kubernetes Docs: Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authorization/',
};
const AUTHORIZATION_CONFIG = {
  title: 'Kubernetes Docs: Configuring the API server using an authorization config file',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authorization/#using-configuration-file-for-authorization',
};
const RBAC = {
  title: 'Kubernetes Docs: Using RBAC Authorization',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};
const RBAC_RESOURCES = {
  title: 'Kubernetes Docs: RBAC, referring to resources',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources',
};
const RBAC_SUBJECTS = {
  title: 'Kubernetes Docs: RBAC, referring to subjects',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-subjects',
};
const RBAC_USER_FACING_ROLES = {
  title: 'Kubernetes Docs: RBAC user-facing roles',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/#user-facing-roles',
};
const RBAC_AGGREGATION = {
  title: 'Kubernetes Docs: Aggregated ClusterRoles',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/#aggregated-clusterroles',
};
const RBAC_ESCALATION = {
  title: 'Kubernetes Docs: Privilege escalation prevention and bootstrapping',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/#privilege-escalation-prevention-and-bootstrapping',
};
const IMPERSONATION = {
  title: 'Kubernetes Docs: User Impersonation',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/user-impersonation/',
};
const SERVICE_ACCOUNTS = {
  title: 'Kubernetes Docs: Service Accounts',
  url: 'https://kubernetes.io/docs/concepts/security/service-accounts/',
};
const SERVICE_ACCOUNTS_ADMIN = {
  title: 'Kubernetes Docs: Managing Service Accounts',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/',
};
const KUBECTL_CREATE_TOKEN = {
  title: 'Kubernetes Docs: kubectl create token',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_token/',
};
const KUBECTL_CAN_I = {
  title: 'Kubernetes Docs: kubectl auth can-i',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/',
};
const KUBECTL_WHOAMI = {
  title: 'Kubernetes Docs: kubectl auth whoami',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/',
};
const FEATURE_GATES = {
  title: 'Kubernetes Docs: Feature Gates',
  url: 'https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/',
};

export const CKA_MODULE_1_6_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-6-authorizer-chain',
    number: 1,
    title: 'Read the Authorizer Chain Before You Blame a Role',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Authorization runs after authentication. The API server asks each configured authorizer in order; each one allows, denies, or has no opinion, and the first definite answer wins. If every authorizer has no opinion, the request is denied with HTTP 403 Forbidden. RBAC never denies: it allows or abstains, which is why AlwaysAllow,RBAC behaves exactly like AlwaysAllow. You configure the chain one of two ways, never both: the ordered --authorization-mode flag, or a structured AuthorizationConfiguration file (apiserver.config.k8s.io/v1) passed with --authorization-config, which can also chain several webhooks with their own failure policy and CEL match conditions. kubeadm, and so kind and exam clusters, writes --authorization-mode=Node,RBAC into the API server manifest. Node authorization is only for kubelets; RBAC handles people and workloads.',
    workedExample: {
      title: 'Find the chain on a kubeadm cluster',
      language: 'bash',
      code: [
        'kubectl -n kube-system get pods -l component=kube-apiserver \\',
        "  -o jsonpath='{.items[0].spec.containers[0].command}' | grep -o -- '--authorization-[a-z-]*=[^\"]*'",
        '# --authorization-mode=Node,RBAC',
      ].join('\n'),
      takeaway:
        'Read the real flags first: a chain that starts with AlwaysAllow, or a webhook that fails closed, explains errors no Role edit will fix.',
    },
    checks: [
      {
        id: 'cka-1-6-authorizer-chain-q1',
        prompt: 'With --authorization-mode=Node,RBAC, a request matches no Node rule and no RBAC rule. What happens?',
        options: [
          {
            id: 'a',
            label: 'It is allowed, and admission control decides instead.',
            correct: false,
            explanation: 'No opinion is not permission. Admission only runs after some authorizer has allowed the request.',
          },
          {
            id: 'b',
            label: 'It is denied with 403 Forbidden, because no authorizer allowed it.',
            correct: true,
            explanation: 'Correct. When every authorizer abstains, the API server denies the request.',
          },
          {
            id: 'c',
            label: 'RBAC returns an explicit deny that stops the chain.',
            correct: false,
            explanation: 'RBAC has no deny rules. It only allows or has no opinion.',
          },
        ],
      },
    ],
    parentAnchor: 'authorization-pipeline-who-decides',
    parentSectionTitle: 'Authorization Pipeline: Who Decides?',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [AUTHORIZATION, AUTHORIZATION_CONFIG],
  },
  {
    id: 'cka-1-6-rule-anatomy',
    number: 2,
    title: 'Every Rule Is API Group, Resource, and Verb',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An RBAC rule matches a request only when the API group, the resource, and the verb all match. The core group is the empty string "", not "core": pods, services, configmaps, secrets, serviceaccounts and nodes live there, while Deployments are in apps, Jobs in batch, and Leases in coordination.k8s.io. When unsure, kubectl api-resources shows the group and whether the resource is namespaced. Subresources are separate targets: a rule for pods does not cover pods/log, pods/exec, or deployments/scale. resourceNames narrows a rule to named objects, but it cannot limit create, and a list or watch matches only with a metadata.name field selector. Roles are namespaced; anything cluster-scoped, such as nodes or a non-resource URL like /metrics, needs a ClusterRole. Wildcards also grant resources and verbs that do not exist yet.',
    workedExample: {
      title: 'A Role with two API groups and a subresource',
      language: 'yaml',
      code: [
        'apiVersion: rbac.authorization.k8s.io/v1',
        'kind: Role',
        'metadata: {name: developer, namespace: dev}',
        'rules:',
        '  - apiGroups: [""]',
        '    resources: ["pods", "pods/log"]',
        '    verbs: ["get", "list", "watch"]',
        '  - apiGroups: ["apps"]',
        '    resources: ["deployments"]',
        '    verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]',
      ].join('\n'),
      takeaway: 'Translate the command into group, resource and subresource before you write the rule; kubectl create role looks the group up for you.',
    },
    checks: [
      {
        id: 'cka-1-6-rule-anatomy-q1',
        prompt: 'A Role grants all verbs on resources ["deployments"] with apiGroups [""]. Why does kubectl create deployment still fail?',
        options: [
          {
            id: 'a',
            label: 'Deployments are in the apps group, so a rule for the core group never matches them.',
            correct: true,
            explanation: 'Correct. The group must match too; use apiGroups ["apps"] for Deployments.',
          },
          {
            id: 'b',
            label: 'Deployments are cluster-scoped and need a ClusterRole.',
            correct: false,
            explanation: 'Deployments are namespaced, so a Role can grant them once the group is right.',
          },
          {
            id: 'c',
            label: 'The wildcard verb excludes create.',
            correct: false,
            explanation: 'The * verb covers every verb, including create.',
          },
        ],
      },
    ],
    parentAnchor: 'rbac-objects-scope-rules-and-api-groups',
    parentSectionTitle: 'RBAC Objects: Scope, Rules, and API Groups',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [RBAC, RBAC_RESOURCES],
  },
  {
    id: 'cka-1-6-binding-scope',
    number: 3,
    title: 'The Binding Decides Where a Role Applies',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Role or ClusterRole only defines permissions; a binding hands them to subjects. A RoleBinding grants inside its own namespace, even when it points at a ClusterRole, so one reusable ClusterRole bound by a RoleBinding in each team namespace gives the same profile everywhere with namespace-scoped grants. A ClusterRoleBinding grants a ClusterRole across the whole cluster and is the only way to grant cluster-scoped resources such as nodes or non-resource URLs. The roleRef of a binding is immutable: to point a binding at a different role you delete and recreate it, or let kubectl auth reconcile do that. Subjects can change in place. Bindings do not check that a subject exists, so a typo binds nobody and produces no error.',
    workedExample: {
      title: 'One ClusterRole, granted in one namespace',
      language: 'bash',
      code: [
        'kubectl create clusterrole pod-reader-cluster --verb=get,list,watch --resource=pods',
        'kubectl create rolebinding reader-pods -n team-b \\',
        '  --clusterrole=pod-reader-cluster --serviceaccount=team-a:reader',
        'kubectl auth can-i list pods -n team-b --as=system:serviceaccount:team-a:reader   # yes',
        'kubectl auth can-i list pods -n team-a --as=system:serviceaccount:team-a:reader   # no',
      ].join('\n'),
      takeaway: 'Look at the binding kind and namespace, not just roleRef, to know how far a grant reaches.',
    },
    checks: [
      {
        id: 'cka-1-6-binding-scope-q1',
        prompt: 'A RoleBinding in namespace staging references the built-in view ClusterRole. Where can its subject read pods?',
        options: [
          {
            id: 'a',
            label: 'In every namespace, because view is a ClusterRole.',
            correct: false,
            explanation: 'The role kind sets where the rules are defined, not where they apply. A RoleBinding grants only in its namespace.',
          },
          {
            id: 'b',
            label: 'Only in staging.',
            correct: true,
            explanation: 'Correct. A RoleBinding limits even a ClusterRole to the binding namespace.',
          },
        ],
      },
      {
        id: 'cka-1-6-binding-scope-q2',
        prompt: 'You must change an existing RoleBinding from Role pod-reader to Role pod-editor. What works?',
        options: [
          {
            id: 'a',
            label: 'kubectl patch the roleRef name.',
            correct: false,
            explanation: 'roleRef is immutable; the API server rejects the update as invalid.',
          },
          {
            id: 'b',
            label: 'Delete the binding and create a new one, or apply it with kubectl auth reconcile.',
            correct: true,
            explanation: 'Correct. A new role reference needs a new binding object, and reconcile recreates it for you.',
          },
        ],
      },
    ],
    parentAnchor: 'bindings-subjects-and-workload-identity',
    parentSectionTitle: 'Bindings, Subjects, and Workload Identity',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [RBAC, RBAC_SUBJECTS],
  },
  {
    id: 'cka-1-6-serviceaccount-tokens',
    number: 4,
    title: 'ServiceAccount Identity and Short-Lived Tokens',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A ServiceAccount is a namespaced identity. RBAC sees it as the user system:serviceaccount:<namespace>:<name> in the groups system:serviceaccounts and system:serviceaccounts:<namespace>, so a binding subject must carry the right namespace; the RoleBinding namespace only decides where the grant applies. Testing with --as=<name> impersonates an ordinary user of that name and matches no ServiceAccount binding. Credentials come from the TokenRequest API. Pods get a short-lived, refreshed token in the projected kube-api-access volume unless automountServiceAccountToken is false, and kubectl create token <name> --duration=10m mints one for a test; the API server refuses durations under 10 minutes. No token Secret is created for a new ServiceAccount, so kubectl get secrets shows nothing for it. A hand-made Secret of type kubernetes.io/service-account-token never expires.',
    workedExample: {
      title: 'Bind across namespaces and mint a test token',
      language: 'bash',
      code: [
        'kubectl create rolebinding cicd-deployer -n production \\',
        '  --role=deployer --serviceaccount=cicd:pipeline',
        'kubectl auth can-i create deployments.apps -n production \\',
        '  --as=system:serviceaccount:cicd:pipeline     # yes',
        'kubectl create token pipeline -n cicd --duration=10m   # prints a token that expires',
      ].join('\n'),
      takeaway: 'Name the ServiceAccount by its full username when testing, and prefer tokens that expire over Secrets that do not.',
    },
    checks: [
      {
        id: 'cka-1-6-serviceaccount-tokens-q1',
        prompt: 'You created ServiceAccount reporter and kubectl get secrets lists no token for it. What is the expected explanation?',
        options: [
          {
            id: 'a',
            label: 'The token controller is broken.',
            correct: false,
            explanation: 'Nothing is broken: Kubernetes no longer generates long-lived token Secrets for ServiceAccounts.',
          },
          {
            id: 'b',
            label: 'Tokens come from the TokenRequest API: projected into pods, or minted with kubectl create token.',
            correct: true,
            explanation: 'Correct. These tokens are short-lived and bound, so no Secret is needed.',
          },
        ],
      },
    ],
    parentAnchor: 'bindings-subjects-and-workload-identity',
    parentSectionTitle: 'Bindings, Subjects, and Workload Identity',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [SERVICE_ACCOUNTS, SERVICE_ACCOUNTS_ADMIN, KUBECTL_CREATE_TOKEN],
  },
  {
    id: 'cka-1-6-built-in-roles',
    number: 5,
    title: 'view, edit, admin, cluster-admin, and Aggregation',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The user-facing ClusterRoles are meant to be bound with care. cluster-admin is the superuser role, bound by default to the system:masters group. admin, granted in a namespace, reads and writes most resources there, including Roles and RoleBindings, but cannot write ResourceQuota or the namespace itself. edit reads and writes most namespaced objects without touching RBAC, and it includes Secrets, creating pods as any ServiceAccount, and minting their tokens, so it can reach every ServiceAccount API access in the namespace. view is read-only and excludes Secrets, Roles and RoleBindings. These roles are aggregated: a ClusterRole labelled rbac.authorization.k8s.io/aggregate-to-view: "true" has its rules copied into view by a controller, and view flows into edit and edit into admin. One label can widen every such binding in the cluster.',
    workedExample: {
      title: 'Add Lease reads to every view binding',
      language: 'bash',
      code: [
        'kubectl create clusterrole lease-reader --verb=get,list,watch --resource=leases.coordination.k8s.io',
        'kubectl label clusterrole lease-reader rbac.authorization.k8s.io/aggregate-to-view=true',
        "kubectl get clusterrole view -o jsonpath='{.aggregationRule.clusterRoleSelectors}'",
      ].join('\n'),
      takeaway: 'Review aggregation labels like bindings, and choose a built-in role by what it grants, not by its friendly name.',
    },
    checks: [
      {
        id: 'cka-1-6-built-in-roles-q1',
        prompt: 'A team needs read/write on Deployments and ConfigMaps but must not read Secrets. Is a RoleBinding to edit acceptable?',
        options: [
          {
            id: 'a',
            label: 'Yes, edit excludes Secrets just like view.',
            correct: false,
            explanation: 'Only view excludes Secrets. edit can read and write them.',
          },
          {
            id: 'b',
            label: 'No, edit includes Secrets; write a custom ClusterRole and bind it per namespace.',
            correct: true,
            explanation: 'Correct. A custom role is the way to grant writes without Secrets.',
          },
        ],
      },
    ],
    parentAnchor: 'built-in-roles-aggregation-and-escalation-guards',
    parentSectionTitle: 'Built-In Roles, Aggregation, and Escalation Guards',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [RBAC_USER_FACING_ROLES, RBAC_AGGREGATION],
  },
  {
    id: 'cka-1-6-escalation-guards',
    number: 6,
    title: 'bind, escalate, and impersonate',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'RBAC stops people from granting what they do not hold. Creating or updating a Role or ClusterRole needs every permission in it, unless you have escalate on that role type. Creating a binding needs the referenced role permissions at the binding scope, unless you have bind on that role; permission to create rolebindings alone is not enough. The API server then answers Forbidden: user "<name>" ... is attempting to grant RBAC permissions not currently held. To let someone delegate without holding the rights, grant create on rolebindings plus bind on clusterroles with resourceNames such as ["view", "edit"]. impersonate on users, groups or serviceaccounts lets a caller act as that identity, which is delegated access in disguise. Constrained impersonation, beta and on by default since Kubernetes 1.36, splits it into impersonating an identity and acting with it for listed verbs.',
    workedExample: {
      title: 'Delegate edit without holding it',
      language: 'bash',
      code: [
        'kubectl create clusterrole bind-edit --verb=bind --resource=clusterroles --resource-name=edit',
        'kubectl create rolebinding alice-bind-edit -n esc-lab --clusterrole=bind-edit --user=alice',
        'kubectl create rolebinding deployer-edit -n esc-lab --clusterrole=edit \\',
        '  --serviceaccount=esc-lab:deployer --as=alice   # works once alice may create rolebindings',
      ].join('\n'),
      takeaway: 'Treat any request for bind, escalate or impersonate as a platform security decision, not routine namespace access.',
    },
    checks: [
      {
        id: 'cka-1-6-escalation-guards-q1',
        prompt: 'Alice may create RoleBindings in her namespace but gets "attempting to grant RBAC permissions not currently held" when binding admin. What is the narrow fix?',
        options: [
          {
            id: 'a',
            label: 'Bind cluster-admin to alice so the check passes.',
            correct: false,
            explanation: 'That grants far more than delegation needs and defeats the guard.',
          },
          {
            id: 'b',
            label: 'Grant alice bind on clusterroles with resourceNames ["admin"] in that namespace.',
            correct: true,
            explanation: 'Correct. bind lets her hand out exactly that role without holding its permissions.',
          },
        ],
      },
    ],
    parentAnchor: 'built-in-roles-aggregation-and-escalation-guards',
    parentSectionTitle: 'Built-In Roles, Aggregation, and Escalation Guards',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [RBAC_ESCALATION, IMPERSONATION],
  },
  {
    id: 'cka-1-6-can-i-diagnosis',
    number: 7,
    title: 'Diagnose Forbidden With whoami and can-i',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A Forbidden error names everything you need: User "<name>" cannot <verb> resource "<resource>" in API group "<group>" in the namespace "<namespace>". First confirm the identity with kubectl auth whoami, which prints the username, groups and extras the API server resolved; add --as to see an impersonated identity. Then ask the authorizer with kubectl auth can-i <verb> <resource> -n <namespace> --as=<subject>. Use --subresource for things like log or exec, --all-namespaces for cluster-scoped resources such as nodes, and --list for an audit table. can-i prints yes with exit 0, or no with exit 1, but an error such as a refused impersonation also exits 1 with nothing on standard output, so scripts must check the text as well as the status. Always test one allow, one deny and one namespace boundary after a change.',
    workedExample: {
      title: 'From error to fix',
      language: 'bash',
      code: [
        'kubectl auth whoami --as=system:serviceaccount:dev-team:dev-sa',
        'kubectl auth can-i get secrets -n dev-team --as=system:serviceaccount:dev-team:dev-sa   # no',
        'kubectl get rolebindings -n dev-team -o wide',
        'kubectl describe role developer -n dev-team',
      ].join('\n'),
      takeaway: 'Read the error, confirm the identity, ask can-i, then inspect the binding and role: in that order.',
    },
    checks: [
      {
        id: 'cka-1-6-can-i-diagnosis-q1',
        prompt: 'A script treats any non-zero exit from kubectl auth can-i as "permission denied". What can go wrong?',
        options: [
          {
            id: 'a',
            label: 'Nothing; exit 1 always means no.',
            correct: false,
            explanation: 'Errors such as a failed impersonation also exit 1, with no "no" on standard output.',
          },
          {
            id: 'b',
            label: 'A broken check, such as a refused impersonation, is miscounted as a correct deny.',
            correct: true,
            explanation: 'Correct. Check that the output is "no" as well as the exit status before trusting a deny.',
          },
        ],
      },
    ],
    parentAnchor: 'testing-and-debugging-permissions',
    parentSectionTitle: 'Testing and Debugging Permissions',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [KUBECTL_CAN_I, KUBECTL_WHOAMI, AUTHORIZATION],
  },
  {
    id: 'cka-1-6-streaming-subresources',
    number: 8,
    title: 'Exec, Attach, and Port-Forward Need create',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'kubectl exec, attach and port-forward open a connection to the pods/exec, pods/attach or pods/portforward subresource. The SPDY protocol sends a POST, which RBAC checks as create. The WebSocket protocol, which current kubectl tries first, sends a GET, checked as get, so a role with only get on pods/exec once let people exec into pods. Since Kubernetes 1.35 the API server also checks create on those WebSocket upgrades, behind the AuthorizePodWebsocketUpgradeCreatePermission feature gate, still beta and on by default in 1.37. After an upgrade, a get-only role can list pods but no longer exec. Grant get and create on the streaming subresources, in a separate role, because exec is shell access: environment variables, mounted files, and commands with the container permissions.',
    workedExample: {
      title: 'A streaming rule that works on both transports',
      language: 'yaml',
      code: [
        '- apiGroups: [""]',
        '  resources: ["pods/exec", "pods/attach", "pods/portforward"]',
        '  verbs: ["get", "create"]',
        '# check without a running pod:',
        '# kubectl auth can-i create pods --subresource=exec -n dev --as=<subject>',
      ].join('\n'),
      takeaway: 'A rule for pods never covers pods/exec; name the subresource and include create.',
    },
    checks: [
      {
        id: 'cka-1-6-streaming-subresources-q1',
        prompt: 'A Role has get, list and watch on pods and pods/exec. On a 1.37 cluster, kubectl exec is Forbidden. Which change fixes it narrowly?',
        options: [
          {
            id: 'a',
            label: 'Add create to the pods/exec rule.',
            correct: true,
            explanation: 'Correct. The API server checks create on exec for both SPDY and WebSocket requests while the gate is on.',
          },
          {
            id: 'b',
            label: 'Bind the edit ClusterRole in the namespace.',
            correct: false,
            explanation: 'edit would work but also grants Secrets and writes the user does not need.',
          },
        ],
      },
    ],
    parentAnchor: 'testing-and-debugging-permissions',
    parentSectionTitle: 'Testing and Debugging Permissions',
    labId: CKA_MODULE_1_6_LAB_ID,
    labUrl: CKA_MODULE_1_6_LAB_URL,
    sources: [AUTHORIZATION, RBAC_RESOURCES, FEATURE_GATES],
  },
];

export const CKA_MODULE_1_6_PACK: DailyPack = {
  id: 'cka-module-1.6',
  title: 'CKA RBAC',
  subtitle:
    'Eight 3–5 minute units from CKA Module 1.6 — the authorizer chain, rule anatomy, binding scope, ServiceAccount tokens, built-in roles and aggregation, escalation guards, can-i diagnosis, and streaming subresources.',
  parentModulePath: CKA_MODULE_1_6_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_6_PARENT_TITLE,
  labId: CKA_MODULE_1_6_LAB_ID,
  labUrl: CKA_MODULE_1_6_LAB_URL,
  units: CKA_MODULE_1_6_UNITS,
};
