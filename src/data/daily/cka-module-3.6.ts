/**
 * Daily Dojo pack: eight units derived from CKA Module 3.6 (Network Policies),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_6_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.6-network-policies/';
export const CKA_MODULE_3_6_PARENT_TITLE = 'Module 3.6: Network Policies';
export const CKA_MODULE_3_6_LAB_ID = 'cka-3.6-network-policies';
export const CKA_MODULE_3_6_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.6-network-policies';

const NETWORK_POLICIES = {
  title: 'Kubernetes Docs: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const NP_ISOLATION = {
  title: 'Kubernetes Docs: The two sorts of pod isolation',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#the-two-sorts-of-pod-isolation',
};
const NP_DEFAULT_POLICIES = {
  title: 'Kubernetes Docs: Network Policies, default policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#default-policies',
};
const NP_TO_FROM = {
  title: 'Kubernetes Docs: Behavior of to and from selectors',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors',
};
const NP_PORT_RANGE = {
  title: 'Kubernetes Docs: Targeting a range of ports',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#targeting-a-range-of-ports',
};
const NP_NAMESPACE_NAME = {
  title: 'Kubernetes Docs: Targeting a Namespace by its name',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#targeting-a-namespace-by-its-name',
};
const NP_POD_LIFECYCLE = {
  title: 'Kubernetes Docs: Network Policies, pod lifecycle',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/#pod-lifecycle',
};
const NETWORK_POLICY_API = {
  title: 'Kubernetes API Reference: NetworkPolicy',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/networking/network-policy-v1/',
};
const DECLARE_NETWORK_POLICY = {
  title: 'Kubernetes Docs: Declare Network Policy',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/declare-network-policy/',
};
const DNS_FOR_SERVICES = {
  title: 'Kubernetes Docs: DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};
const DNS_DEBUGGING = {
  title: 'Kubernetes Docs: Debugging DNS Resolution',
  url: 'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/',
};
const KUBECTL_EXEC = {
  title: 'kubectl reference: kubectl exec',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/',
};

export const CKA_MODULE_3_6_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-6-isolation-per-direction',
    number: 1,
    title: 'Isolation Starts When a Policy Selects a Pod for a Direction',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Every pod starts non-isolated: with no NetworkPolicy selecting it, all inbound and outbound traffic is allowed. A pod becomes isolated for ingress only when some policy selects it with Ingress in policyTypes, and isolated for egress only when some policy selects it with Egress. The two directions are independent, so an ingress-only policy leaves egress wide open. Once a pod is isolated for a direction, a flow is allowed only if at least one policy that selects the pod allows it; policies add up, and there is no deny rule that beats an allow. Two exceptions are part of the API: traffic to and from the node where the pod runs is always allowed, and a pod cannot block access to itself. A policy lives in a namespace and selects pods only in that namespace.',
    workedExample: {
      title: 'Which direction is isolated?',
      language: 'yaml',
      code: [
        '# Selects app=web for INGRESS only.',
        '# Inbound traffic to app=web: denied (no ingress rules).',
        '# Outbound traffic from app=web: still allowed (no egress isolation).',
        'apiVersion: networking.k8s.io/v1',
        'kind: NetworkPolicy',
        'metadata:',
        '  name: isolate-ingress',
        'spec:',
        '  podSelector:',
        '    matchLabels:',
        '      app: web',
        '  policyTypes:',
        '  - Ingress',
      ].join('\n'),
      takeaway:
        'Ask two separate questions for every pod: is anything selecting it for ingress, and is anything selecting it for egress?',
    },
    checks: [
      {
        id: 'cka-3-6-isolation-per-direction-q1',
        prompt:
          'Policy A allows frontend pods to reach app=api. Policy B, in the same namespace, allows monitoring pods to reach app=api. You delete policy A. Who can still reach app=api?',
        options: [
          {
            id: 'a',
            label: 'Nobody, because deleting a policy re-applies the default deny to the pods it selected.',
            correct: false,
            explanation: 'Policy B still selects app=api for ingress, so the pod stays isolated and B still allows monitoring.',
          },
          {
            id: 'b',
            label: 'Monitoring pods, because policy B still selects app=api and still allows them.',
            correct: true,
            explanation:
              'Correct. Policies are additive: the allowed set is the union of every policy that selects the pod for that direction.',
          },
          {
            id: 'c',
            label: 'Everyone, because the pod is non-isolated again once policy A is gone.',
            correct: false,
            explanation: 'The pod is non-isolated only when no policy at all selects it for ingress, and B still does.',
          },
        ],
      },
    ],
    parentAnchor: 'networkpolicy-mental-model',
    parentSectionTitle: 'NetworkPolicy Mental Model',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_ISOLATION, NETWORK_POLICIES],
  },
  {
    id: 'cka-3-6-empty-shapes',
    number: 2,
    title: 'Empty List, Empty Rule, Empty Selector',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Three empty shapes decide most default-deny questions. A root podSelector of {} selects every pod in the policy namespace. An ingress or egress list that is missing or empty, with that direction in policyTypes, means the selected pods are isolated with nothing allowed: that is default-deny. A list holding one empty rule, written ingress: [{}] or egress: [{}], is the opposite: one rule with no peer or port limits, so it allows everything for that direction. policyTypes has its own trap. If you omit it or leave it empty, the API server always infers Ingress and adds Egress only when the policy has at least one egress rule. A deny-all egress policy has no egress rules, whether it leaves out the egress field or writes egress: [], so without an explicit policyTypes: [Egress] it becomes an ingress policy and leaves egress open.',
    workedExample: {
      title: 'Deny-all versus allow-all, side by side',
      language: 'yaml',
      code: [
        '# Default-deny ingress for every pod in the namespace',
        'spec:',
        '  podSelector: {}',
        '  policyTypes: [Ingress]',
        '',
        '# Allow all ingress for every pod in the namespace',
        'spec:',
        '  podSelector: {}',
        '  policyTypes: [Ingress]',
        '  ingress:',
        '  - {}',
      ].join('\n'),
      takeaway:
        'Always write policyTypes explicitly, and read a pair of braces inside a rule list as "allow everything", never as "deny".',
    },
    checks: [
      {
        id: 'cka-3-6-empty-shapes-q1',
        prompt:
          'A manifest meant to block all egress has podSelector: {} and no egress field, and it omits policyTypes. What does it do?',
        options: [
          {
            id: 'a',
            label: 'It blocks all egress, because a missing egress list means no egress is allowed.',
            correct: false,
            explanation:
              'Without policyTypes, Egress is inferred only when the policy has at least one egress rule, so egress is not isolated at all.',
          },
          {
            id: 'b',
            label: 'It isolates every pod for ingress and leaves egress open.',
            correct: true,
            explanation:
              'Correct. The API server defaults policyTypes to [Ingress] for a policy with no egress rules. Add policyTypes: [Egress].',
          },
          {
            id: 'c',
            label: 'The API server rejects it because policyTypes is required.',
            correct: false,
            explanation: 'policyTypes is optional; the server fills in a default, which is exactly why the trap is silent.',
          },
        ],
      },
    ],
    parentAnchor: 'default-deny-and-allow-rules',
    parentSectionTitle: 'Default-Deny and Allow Rules',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_DEFAULT_POLICIES, NETWORK_POLICY_API],
  },
  {
    id: 'cka-3-6-peer-selectors',
    number: 3,
    title: 'Who Is the Peer? from: [] Versus podSelector: {}',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Inside a rule, the from list (ingress) or to list (egress) names the peers. A missing or empty list matches every source or destination, including other namespaces and external IPs; kubectl describe prints From: <any> (traffic not restricted by source). A peer of podSelector: {} is much narrower: every pod in the policy\'s own namespace, and nothing else. A namespaceSelector matches namespace labels, never names typed as strings; to pick one namespace by name, use the immutable kubernetes.io/metadata.name label that the control plane sets on every namespace. An ipBlock matches CIDR ranges and is meant for cluster-external addresses, because pod IPs change. Each except entry must be a strict subset of the cidr, or the API server rejects the policy.',
    workedExample: {
      title: 'Three peers, three different sets',
      language: 'yaml',
      code: [
        'ingress:',
        '- from: []                      # any source at all',
        '- from:',
        '  - podSelector: {}             # any pod in THIS namespace',
        '- from:',
        '  - namespaceSelector:',
        '      matchLabels:',
        '        kubernetes.io/metadata.name: monitoring   # every pod in namespace monitoring',
      ].join('\n'),
      takeaway:
        'An empty peer list is a wildcard; an empty pod selector is same-namespace only. Confirm the peer set with kubectl describe.',
    },
    checks: [
      {
        id: 'cka-3-6-peer-selectors-q1',
        prompt:
          'A policy uses namespaceSelector with matchLabels env: production, and it matches nothing. The namespace is called production. What is the likely cause?',
        options: [
          {
            id: 'a',
            label: 'The namespace has no env: production label; namespace selectors match labels, not names.',
            correct: true,
            explanation:
              'Correct. Check kubectl get namespace production --show-labels, then add the label or select kubernetes.io/metadata.name.',
          },
          {
            id: 'b',
            label: 'namespaceSelector only works with matchExpressions, not matchLabels.',
            correct: false,
            explanation: 'Both forms are ordinary label selectors; matchLabels is fine.',
          },
          {
            id: 'c',
            label: 'The CNI caches namespace names and needs a restart.',
            correct: false,
            explanation: 'Selectors read labels from the API; nothing in the plugin maps a namespace name to env: production.',
          },
        ],
      },
    ],
    parentAnchor: 'selectors-logic-and-ports',
    parentSectionTitle: 'Selectors, Logic, and Ports',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_TO_FROM, NP_NAMESPACE_NAME],
  },
  {
    id: 'cka-3-6-ports-and-ranges',
    number: 4,
    title: 'Ports, Protocols, Named Ports, and endPort',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A rule with peers but no ports allows every port from those peers; a rule with ports but no peers allows those ports from any source. Each port entry has three fields. protocol is TCP, UDP or SCTP (SCTP rules need a plugin that supports them) and defaults to TCP, which is why a DNS rule must list UDP as well as TCP for port 53. port is a number or a named port that matches a containerPort name on the destination pod. endPort turns a numeric port into an inclusive range; it must be greater than or equal to port, and the API server rejects it when port is missing or named. endPort has been stable since Kubernetes 1.25, but enforcing a range is still up to the network plugin, so test a range rule before relying on it.',
    workedExample: {
      title: 'A range and a named port',
      language: 'yaml',
      code: [
        'ports:',
        '- protocol: TCP',
        '  port: 32000',
        '  endPort: 32768      # 32000-32768 inclusive',
        '- port: http-metrics  # containerPort name; protocol defaults to TCP',
        '',
        '# kubectl describe shows:',
        '#   To Port Range: 32000-32768/TCP',
        '#   To Port: http-metrics/TCP',
      ].join('\n'),
      takeaway: 'Omitted protocol means TCP; a range needs a numeric port; describe shows how the server stored it.',
    },
    checks: [
      {
        id: 'cka-3-6-ports-and-ranges-q1',
        prompt: 'Which port entry does the API server reject?',
        options: [
          {
            id: 'a',
            label: 'port: 8080 with endPort: 8090',
            correct: false,
            explanation: 'Valid: a numeric port with an endPort that is greater, allowing 8080 to 8090 inclusive.',
          },
          {
            id: 'b',
            label: 'port: http with endPort: 8090',
            correct: true,
            explanation: 'Correct. endPort may not be specified when port is a named (non-numeric) port.',
          },
          {
            id: 'c',
            label: 'protocol: UDP with port: 53 and no endPort',
            correct: false,
            explanation: 'Valid: a single UDP port, which is half of a normal DNS rule.',
          },
        ],
      },
    ],
    parentAnchor: 'selectors-logic-and-ports',
    parentSectionTitle: 'Selectors, Logic, and Ports',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_PORT_RANGE, NETWORK_POLICY_API],
  },
  {
    id: 'cka-3-6-and-versus-or',
    number: 5,
    title: 'One Peer Item Means AND, Two Items Mean OR',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The dash decides the logic. Two selectors in one peer item, podSelector and namespaceSelector together, mean AND: the source must carry the pod label and live in a namespace with the namespace label. The same two selectors written as separate items, each with its own dash, mean OR: any pod with that label in the policy namespace, or any pod at all in the matching namespace. Across rules and across policies, any match allows the flow. Between two isolated pods there are two decisions: the source pod\'s egress policies must allow the destination, and the destination pod\'s ingress policies must allow the source. Replies on a connection that both sides allowed need no extra rule. When a flow fails, check both sides before you rewrite either policy.',
    workedExample: {
      title: 'Spot the AND',
      language: 'yaml',
      code: [
        '# AND: prometheus pods that live in namespace monitoring',
        '- from:',
        '  - podSelector:',
        '      matchLabels: {app: prometheus}',
        '    namespaceSelector:',
        '      matchLabels: {kubernetes.io/metadata.name: monitoring}',
        '',
        '# OR: prometheus pods here, or ANY pod in monitoring',
        '- from:',
        '  - podSelector:',
        '      matchLabels: {app: prometheus}',
        '  - namespaceSelector:',
        '      matchLabels: {kubernetes.io/metadata.name: monitoring}',
      ].join('\n'),
      takeaway: 'Count the dashes under from or to: one dash for both selectors is AND, two dashes is OR.',
    },
    checks: [
      {
        id: 'cka-3-6-and-versus-or-q1',
        prompt:
          'The api pods allow ingress from app=backend. The backend pods have an egress policy that allows only DNS. Can backend reach api?',
        options: [
          {
            id: 'a',
            label: 'Yes, because the api ingress policy explicitly allows backend.',
            correct: false,
            explanation: 'Ingress on the destination is only half of the decision; the backend is isolated for egress.',
          },
          {
            id: 'b',
            label: 'No, because the backend egress policies do not allow api as a destination.',
            correct: true,
            explanation:
              'Correct. A flow between isolated pods needs the source egress and the destination ingress to both allow it.',
          },
        ],
      },
    ],
    parentAnchor: 'and-or-and-multi-rule-evaluation',
    parentSectionTitle: 'AND, OR, and Multi-Rule Evaluation',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_TO_FROM, NETWORK_POLICIES],
  },
  {
    id: 'cka-3-6-dns-egress',
    number: 6,
    title: 'Egress Lockdown Breaks DNS First',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Isolating a pod for egress blocks everything it sends, including its DNS queries. On kubeadm and kind clusters those queries go to the kube-dns Service in kube-system, whose CoreDNS pods carry the label k8s-app: kube-dns. So after an egress lockdown, a Service name fails before any connection starts, while a direct pod IP that another rule allows can still work. The canonical fix is a narrow DNS allow: one to item that combines namespaceSelector kubernetes.io/metadata.name: kube-system with podSelector k8s-app: kube-dns, on port 53 for both UDP and TCP. The rule names the CoreDNS pods, not the Service IP, because NetworkPolicy selects pods. Then add the application destination as its own rule. Test name resolution and the data path separately, so you know which permission is missing.',
    workedExample: {
      title: 'The DNS allow rule',
      language: 'yaml',
      code: [
        'egress:',
        '- to:',
        '  - namespaceSelector:',
        '      matchLabels:',
        '        kubernetes.io/metadata.name: kube-system',
        '    podSelector:',
        '      matchLabels:',
        '        k8s-app: kube-dns',
        '  ports:',
        '  - protocol: UDP',
        '    port: 53',
        '  - protocol: TCP',
        '    port: 53',
      ].join('\n'),
      takeaway:
        'DNS allowed but the app still fails? The data path is a second permission: add an egress rule for the destination too.',
    },
    checks: [
      {
        id: 'cka-3-6-dns-egress-q1',
        prompt:
          'After an egress lockdown, a pod can reach the database by pod IP but not as db-service, and nslookup db-service times out from that pod while it answers from a pod with no egress policy. What is the narrowest fix?',
        options: [
          {
            id: 'a',
            label: 'Add egress: [{}] to the pod so all outbound traffic works again.',
            correct: false,
            explanation: 'That reopens every destination and undoes the lockdown you meant to create.',
          },
          {
            id: 'b',
            label: 'Allow UDP and TCP 53 to the k8s-app: kube-dns pods in kube-system, in one to item.',
            correct: true,
            explanation:
              'Correct. The lookup works from an unrestricted pod, so CoreDNS and the record are healthy; only this pod\'s DNS traffic is blocked. Direct IP alone could not show that.',
          },
          {
            id: 'c',
            label: 'Allow TCP 53 to any namespace, since protocol defaults cover UDP.',
            correct: false,
            explanation: 'protocol defaults to TCP only, so UDP DNS stays blocked, and any namespace is broader than needed.',
          },
        ],
      },
    ],
    parentAnchor: 'egress-dns-and-external-destinations',
    parentSectionTitle: 'Egress, DNS, and External Destinations',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [DNS_FOR_SERVICES, DNS_DEBUGGING, DECLARE_NETWORK_POLICY],
  },
  {
    id: 'cka-3-6-prove-enforcement',
    number: 7,
    title: 'Prove Enforcement Before You Debug Selectors',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The API server stores any valid NetworkPolicy, whether or not the network plugin enforces it. So when a policy seems to do nothing, first prove that the plugin enforces policy. kind\'s default plugin, kindnet, enforces standard NetworkPolicy through its embedded kube-network-policies controller, but it fails open: if that controller cannot be created, kindnet logs a line ending skipping network policies and filters nothing, and a failure later in its startup is logged without that line. So the log is a hint; a path that worked before a deny-all policy and is blocked after it is the proof. Enforcement is also asynchronous, and whether a change affects an already open connection is up to the implementation, so retest with a new connection after each change. Read the client exit status with a short timeout, not just its output: a blocked connection exits non-zero, but so does a missing tool or a failed kubectl call. A negative test counts only after the same command succeeded before the policy, and only next to a positive control showing that the destination is still up.',
    workedExample: {
      title: 'Check the plugin, then test one new connection',
      language: 'bash',
      code: [
        'kubectl -n kube-system get daemonset kindnet',
        'kubectl -n kube-system logs daemonset/kindnet | grep -i "skipping network policies"',
        '# (no output expected)',
        '',
        'kubectl exec frontend -- wget -q -O /dev/null -T 2 http://10.244.0.12/; echo "exit $?"',
        '# exit 0: allowed     non-zero: blocked, OR a tool or kubectl failure',
      ].join('\n'),
      takeaway: 'Plugin first, then a fresh connection with a timeout, then compare with a baseline that succeeded.',
    },
    checks: [
      {
        id: 'cka-3-6-prove-enforcement-q1',
        prompt:
          'You apply a deny-all ingress policy and every connection still succeeds. kubectl describe shows the policy selecting the right pods. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'Whether the network plugin enforces NetworkPolicy and its policy controller started.',
            correct: true,
            explanation: 'Correct. A stored policy proves nothing about the dataplane; confirm enforcement before editing YAML.',
          },
          {
            id: 'b',
            label: 'Whether the policy needs an explicit deny rule to override the default allow.',
            correct: false,
            explanation: 'NetworkPolicy has no deny rules; a selected pod with no allowed sources is already denied.',
          },
        ],
      },
    ],
    parentAnchor: 'cni-enforcement-and-debugging',
    parentSectionTitle: 'CNI Enforcement and Debugging',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [NP_POD_LIFECYCLE, NETWORK_POLICIES, KUBECTL_EXEC],
  },
  {
    id: 'cka-3-6-traffic-matrix',
    number: 8,
    title: 'Design With a Traffic Matrix and Negative Tests',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Before writing YAML, list protected destinations down one side, sources across the top, and the port in each allowed cell. Every allowed cell should point to exactly one policy; every blank cell must stay blocked. Write one small policy per protected destination, with the root podSelector naming the destination, and a one-sentence contract such as "database pods accept TCP 5432 only from app pods". Then test both kinds of cell: an allowed path that succeeds and an unintended path that fails, such as web to database. A passing negative test proves that no wildcard, copied selector or older additive policy has reopened the path. Rollout order matters too. Deny-all first gives protection with a possible short outage. Allows are not neutral either: the first policy that selects a pod for a direction isolates it, so put every required flow for that pod in place together, or stage and verify each step.',
    workedExample: {
      title: 'A three-tier matrix',
      language: 'text',
      code: [
        'destination \\ source   frontend   backend    database',
        'frontend                -          blocked    blocked',
        'backend                 TCP 80     -          blocked',
        'database                blocked    TCP 80     -',
        '',
        'Positive tests: frontend->backend, backend->database',
        'Negative tests: database->backend, frontend->database',
      ].join('\n'),
      takeaway: 'A policy is validated only when an intended path works AND an unintended path stays blocked.',
    },
    checks: [
      {
        id: 'cka-3-6-traffic-matrix-q1',
        prompt:
          'Frontend reaches backend after your new policy, but frontend can also reach the database, which the matrix marks blocked. What do you inspect first?',
        options: [
          {
            id: 'a',
            label: 'Other policies that select the database pods, because one of them may allow the frontend.',
            correct: true,
            explanation:
              'Correct. Policies are additive, so a broader allow elsewhere wins; then check labels and enforcement.',
          },
          {
            id: 'b',
            label: 'The frontend-to-backend policy, because it must be leaking to the database.',
            correct: false,
            explanation:
              'A policy whose root podSelector names backend pods cannot allow traffic to database pods; look at what selects the database.',
          },
        ],
      },
    ],
    parentAnchor: 'decision-framework',
    parentSectionTitle: 'Decision Framework',
    labId: CKA_MODULE_3_6_LAB_ID,
    labUrl: CKA_MODULE_3_6_LAB_URL,
    sources: [DECLARE_NETWORK_POLICY, NETWORK_POLICIES],
  },
];

export const CKA_MODULE_3_6_PACK: DailyPack = {
  id: 'cka-module-3.6',
  title: 'CKA Network Policies',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.6 — isolation per direction, empty shapes and policyTypes, peers and ports, AND versus OR, DNS egress, proving enforcement, and traffic-matrix design.',
  parentModulePath: CKA_MODULE_3_6_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_6_PARENT_TITLE,
  labId: CKA_MODULE_3_6_LAB_ID,
  labUrl: CKA_MODULE_3_6_LAB_URL,
  units: CKA_MODULE_3_6_UNITS,
};
