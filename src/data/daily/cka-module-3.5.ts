/**
 * Daily Dojo pack: eight units derived from CKA Module 3.5 (Gateway API),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_3_5_PARENT_PATH = '/k8s/cka/part3-services-networking/module-3.5-gateway-api/';
export const CKA_MODULE_3_5_PARENT_TITLE = 'Module 3.5: Gateway API';
export const CKA_MODULE_3_5_LAB_ID = 'cka-3.5-gateway-api';
export const CKA_MODULE_3_5_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.5-gateway-api';

const K8S_GATEWAY = {
  title: 'Kubernetes Docs: Gateway API',
  url: 'https://kubernetes.io/docs/concepts/services-networking/gateway/',
};
const K8S_INGRESS = {
  title: 'Kubernetes Docs: Ingress',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
};
const CRD_MANAGEMENT = {
  title: 'Gateway API: CRD management',
  url: 'https://gateway-api.sigs.k8s.io/guides/crd-management/',
};
const VERSIONING = {
  title: 'Gateway API: Versioning',
  url: 'https://gateway-api.sigs.k8s.io/docs/concepts/versioning/',
};
const GATEWAYCLASS_TYPE = {
  title: 'Gateway API: GatewayClass',
  url: 'https://gateway-api.sigs.k8s.io/reference/api-types/gatewayclass/',
};
const GATEWAY_TYPE = {
  title: 'Gateway API: Gateway',
  url: 'https://gateway-api.sigs.k8s.io/reference/api-types/gateway/',
};
const HTTPROUTE_TYPE = {
  title: 'Gateway API: HTTPRoute',
  url: 'https://gateway-api.sigs.k8s.io/reference/api-types/httproute/',
};
const HTTP_ROUTING = {
  title: 'Gateway API: HTTP routing',
  url: 'https://gateway-api.sigs.k8s.io/guides/http-routing/',
};
const TRAFFIC_SPLITTING = {
  title: 'Gateway API: Traffic splitting',
  url: 'https://gateway-api.sigs.k8s.io/guides/traffic-splitting/',
};
const CONFORMANCE = {
  title: 'Gateway API: Conformance',
  url: 'https://gateway-api.sigs.k8s.io/docs/conformance/',
};
const REDIRECT_REWRITE = {
  title: 'Gateway API: HTTP redirects and rewrites',
  url: 'https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/',
};
const MULTIPLE_NS = {
  title: 'Gateway API: Cross-namespace routing',
  url: 'https://gateway-api.sigs.k8s.io/guides/multiple-ns/',
};
const REFERENCEGRANT_TYPE = {
  title: 'Gateway API: ReferenceGrant',
  url: 'https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/',
};

export const CKA_MODULE_3_5_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-3-5-roles-not-annotations',
    number: 1,
    title: 'Gateway API Splits Ownership That Ingress Fused',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Ingress is one object: host and path rules, the class, TLS, and every advanced behaviour a controller exposes through annotations. The Ingress API is frozen: it stays GA with no plans for removal, but it gets no new features, and the Kubernetes documentation recommends Gateway API instead. Gateway API is an add-on of CRDs, released outside Kubernetes, that splits the same job by role. The infrastructure provider owns the cluster-scoped GatewayClass, which names a controller. The cluster operator owns the Gateway: listeners, ports, hostnames, TLS and which namespaces may attach routes. Application developers own route objects (HTTPRoute, GRPCRoute, TLSRoute, TCPRoute, UDPRoute) that attach to a Gateway and point at Services. Header matching and weighted backends are typed fields, not annotations, so the intent is visible in the schema and in status.',
    workedExample: {
      title: 'Who edits what',
      language: 'text',
      code: [
        'GatewayClass  eg        controllerName: gateway.envoyproxy.io/gatewayclass-controller   (platform)',
        'Gateway       infra/web-gw    listener http:80, allowedRoutes: selected namespaces    (operator)',
        'HTTPRoute     team-a/shop     /api -> api-v1, X-Version: v2 -> api-v2                 (app team)',
      ].join('\n'),
      takeaway:
        'A canary or path change edits only the team\'s HTTPRoute; the shared listener and address stay untouched.',
    },
    checks: [
      {
        id: 'cka-3-5-roles-not-annotations-q1',
        prompt: 'An application team needs a 10 percent canary on a shared entry point. Which object should their change touch?',
        options: [
          {
            id: 'a',
            label: 'Their HTTPRoute, by setting backend weights.',
            correct: true,
            explanation: 'Correct. Weights are a route field, so the change stays inside the team\'s own object.',
          },
          {
            id: 'b',
            label: 'The shared Gateway, by adding an annotation for the controller.',
            correct: false,
            explanation: 'That couples every team to one infrastructure object and repeats the Ingress annotation problem.',
          },
          {
            id: 'c',
            label: 'The GatewayClass, because it selects the controller.',
            correct: false,
            explanation: 'The class only names the implementation; it holds no routing rules.',
          },
        ],
      },
    ],
    parentAnchor: 'part-1-gateway-api-vs-ingress',
    parentSectionTitle: 'Part 1: Gateway API vs Ingress',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [K8S_GATEWAY, K8S_INGRESS],
  },
  {
    id: 'cka-3-5-release-and-channel',
    number: 2,
    title: 'Ask the Cluster Which Release and Channel It Runs',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Kubernetes ships no Gateway API CRDs; the Gateway API project releases them on its own schedule, and each release supports the five most recent Kubernetes minors. Every release comes in two channels. Standard holds the GA and beta kinds and fields; Experimental adds alpha ones that can change or disappear. Recent releases moved TLSRoute and ListenerSet into Standard, gave ReferenceGrant a v1 version, and graduated TCPRoute and UDPRoute to v1, after which the Standard channel stopped serving their v1alpha2 form. So on an unfamiliar cluster, read before you write: kubectl api-resources --api-group=gateway.networking.k8s.io lists the kinds and only their preferred version, a CRD\'s spec.versions lists every version with its served flag, and each CRD carries bundle-version and channel annotations. Install CRDs with kubectl apply --server-side, pin the release your controller documents, and remember that a safe-upgrades admission policy refuses Experimental CRDs over Standard ones.',
    workedExample: {
      title: 'Two reads before any manifest',
      language: 'bash',
      code: [
        'kubectl api-resources --api-group=gateway.networking.k8s.io',
        '# NAME        SHORTNAMES  APIVERSION                    NAMESPACED  KIND',
        '# tcproutes               gateway.networking.k8s.io/v1  true        TCPRoute',
        "kubectl get crd gateways.gateway.networking.k8s.io -o jsonpath='{.metadata.annotations.gateway\\.networking\\.k8s\\.io/channel}'",
        '# standard',
        "kubectl get crd tcproutes.gateway.networking.k8s.io -o jsonpath='{range .spec.versions[*]}{.name}={.served} {end}'",
        '# v1=true v1alpha2=false',
      ].join('\n'),
      takeaway:
        'The CRD annotations and api-resources answer "what can this cluster store?" faster than any tutorial.',
    },
    checks: [
      {
        id: 'cka-3-5-release-and-channel-q1',
        prompt: 'A copied TCPRoute uses apiVersion gateway.networking.k8s.io/v1alpha2 and fails with "no matches for kind" on a current Standard-channel cluster. What is the right first fix?',
        options: [
          {
            id: 'a',
            label: 'Install the Experimental channel CRDs over the Standard ones.',
            correct: false,
            explanation: 'That changes the platform contract, and the safe-upgrades policy refuses it anyway.',
          },
          {
            id: 'b',
            label: 'Check the CRD\'s served versions, then write the manifest as gateway.networking.k8s.io/v1.',
            correct: true,
            explanation: 'Correct. TCPRoute is v1 in current Standard releases; v1alpha2 is no longer served there.',
          },
        ],
      },
    ],
    parentAnchor: 'part-2-installing-gateway-api',
    parentSectionTitle: 'Part 2: Installing Gateway API',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [CRD_MANAGEMENT, VERSIONING],
  },
  {
    id: 'cka-3-5-accepted-programmed',
    number: 3,
    title: 'Accepted and Programmed, Never Ready',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Every GatewayClass starts with the CRD default status Accepted Unknown, reason Pending, message "Waiting for controller". The controller whose name matches controllerName replaces it with True, or False with a reason such as InvalidParameters. A class that stays Unknown has no controller, so no Gateway of that class will ever work. A Gateway reports two conditions: Accepted (is the configuration valid?) and Programmed (has the controller generated configuration it expects the data plane to have ready soon?). What a controller checks before Programmed True is implementation-specific, so also read the ADDRESS column and send a request. Do not wait for Ready: the API reserves that condition for future use and tells implementations not to set it. A common local-cluster failure is Programmed False with reason AddressNotAssigned: with Envoy Gateway, the controller asked for a LoadBalancer Service and nothing assigned an IP. That is infrastructure, not routing, so fix the Service type or add a load balancer instead of editing routes.',
    workedExample: {
      title: 'Reading the two conditions',
      language: 'bash',
      code: [
        "kubectl get gateway demo-lb -n infra -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{\"\\n\"}{end}'",
        '# Accepted=True Accepted',
        '# Programmed=False AddressNotAssigned',
        'kubectl get gatewayclass',
        '# NAME   CONTROLLER                                      ACCEPTED   AGE',
        '# eg     gateway.envoyproxy.io/gatewayclass-controller   True       5m',
      ].join('\n'),
      takeaway: 'Read the class first, then the Gateway\'s Programmed reason, and only then the routes.',
    },
    checks: [
      {
        id: 'cka-3-5-accepted-programmed-q1',
        prompt: 'A Gateway on a kind cluster is Accepted but Programmed False with reason AddressNotAssigned, and its routes are accepted. What do you change?',
        options: [
          {
            id: 'a',
            label: 'The HTTPRoute path matches, because traffic is not arriving.',
            correct: false,
            explanation: 'The routes are accepted; the Gateway simply has no address for traffic to reach.',
          },
          {
            id: 'b',
            label: 'How the Gateway is exposed: a load balancer, or a ClusterIP or NodePort Service via the controller\'s parameters.',
            correct: true,
            explanation: 'Correct. AddressNotAssigned is an infrastructure signal about the Gateway\'s address.',
          },
          {
            id: 'c',
            label: 'Nothing: wait until the Gateway reports Ready True.',
            correct: false,
            explanation: 'Ready is reserved and not set by implementations, so that wait never ends.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-gatewayclass-and-gateway',
    parentSectionTitle: 'Part 3: GatewayClass and Gateway',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [GATEWAYCLASS_TYPE, GATEWAY_TYPE],
  },
  {
    id: 'cka-3-5-allowed-routes',
    number: 4,
    title: 'The Listener Decides Which Namespaces May Attach',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A route attaches to a Gateway through parentRefs, and the Gateway\'s listener decides whether to allow it. allowedRoutes.namespaces.from defaults to Same, so out of the box only routes in the Gateway\'s own namespace attach. All opens the listener to every namespace; Selector with a label selector opens it to chosen ones. A parentRefs entry defaults to the route\'s own namespace, so a route reaching a shared Gateway elsewhere must name the Gateway\'s namespace, and sectionName targets one listener. When the listener refuses, the route\'s status.parents entry reports Accepted False with reason NotAllowedByListeners. The fix belongs to whoever owns the Gateway (adjust the selector) or the namespace labels, not to the route\'s rules. An empty status.parents only says the route is attached nowhere: check that parentRefs exists, names a real Gateway (with its namespace), and that a running controller owns that Gateway\'s class.',
    workedExample: {
      title: 'Refused, then admitted by a label',
      language: 'bash',
      code: [
        "kubectl get httproute shop -n team-a -o jsonpath='{.status.parents[0].conditions[?(@.type==\"Accepted\")].reason}'",
        '# NotAllowedByListeners',
        'kubectl label namespace team-a gateway-access=true   # listener selects this label',
        "kubectl get httproute shop -n team-a -o jsonpath='{.status.parents[0].conditions[?(@.type==\"Accepted\")].reason}'",
        '# Accepted',
      ].join('\n'),
      takeaway: 'Attachment is the Gateway owner\'s decision, expressed on the listener and visible in route status.',
    },
    checks: [
      {
        id: 'cka-3-5-allowed-routes-q1',
        prompt: 'A Gateway in infra has a listener with no allowedRoutes. A team-a HTTPRoute names it with namespace: infra. What happens?',
        options: [
          {
            id: 'a',
            label: 'The route attaches, because the parentRef names the Gateway correctly.',
            correct: false,
            explanation: 'A correct parentRef is necessary but not enough; the listener must also allow the namespace.',
          },
          {
            id: 'b',
            label: 'The route is refused with NotAllowedByListeners, because the default is from: Same.',
            correct: true,
            explanation: 'Correct. Without allowedRoutes, only routes in infra may attach.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-gatewayclass-and-gateway',
    parentSectionTitle: 'Part 3: GatewayClass and Gateway',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [GATEWAY_TYPE, MULTIPLE_NS],
  },
  {
    id: 'cka-3-5-match-precedence',
    number: 5,
    title: 'The API, Not the Controller, Orders HTTPRoute Matches',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A rule with no matches defaults to PathPrefix /, so it catches everything that reaches the listener and hostname. When routes on a listener claim overlapping hostnames, the route with the more specific matching hostname (shop.example.com over *.example.com) wins first. Among the remaining rules, Gateway API fixes the order: an Exact path beats any prefix, a longer PathPrefix beats a shorter one, then a method match wins, then the most header matches, then the most query parameter matches. Remaining ties go to the oldest route, then namespace/name order, then the first rule in the list. Inside one matches entry, path and headers are ANDed. PathPrefix compares whole path elements: /api matches /api and /api/orders but not /apiary. Header names match case-insensitively. A request that matches no attached rule gets HTTP 404 from the Gateway. Exact and PathPrefix are Core; RegularExpression and its precedence are implementation-specific.',
    workedExample: {
      title: 'Same path, one header decides',
      language: 'yaml',
      code: [
        'rules:',
        '- matches: [{path: {type: PathPrefix, value: /api}, headers: [{name: X-Version, value: v2}]}]',
        '  backendRefs: [{name: api-v2, port: 80}]',
        '- matches: [{path: {type: PathPrefix, value: /api}}]',
        '  backendRefs: [{name: api-v1, port: 80}]',
        '- backendRefs: [{name: web, port: 80}]     # default PathPrefix /',
      ].join('\n'),
      takeaway: '/api with X-Version: v2 reaches api-v2, other /api requests reach api-v1, and /apiary falls through to web.',
    },
    checks: [
      {
        id: 'cka-3-5-match-precedence-q1',
        prompt: 'With the rules above, where does a request for /apiary go?',
        options: [
          {
            id: 'a',
            label: 'api-v1, because /apiary starts with the characters /api.',
            correct: false,
            explanation: 'PathPrefix matches path elements, and apiary is a different element from api.',
          },
          {
            id: 'b',
            label: 'web, through the default PathPrefix / rule.',
            correct: true,
            explanation: 'Correct. Only the catch-all rule matches /apiary.',
          },
          {
            id: 'c',
            label: 'Nowhere: the Gateway answers 404.',
            correct: false,
            explanation: 'The rule without matches defaults to PathPrefix /, which matches every path.',
          },
        ],
      },
    ],
    parentAnchor: 'part-4-httproute',
    parentSectionTitle: 'Part 4: HTTPRoute',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [HTTPROUTE_TYPE, HTTP_ROUTING],
  },
  {
    id: 'cka-3-5-weights',
    number: 6,
    title: 'Weights Split Requests; Replicas Only Add Capacity',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'Each backendRefs entry has a weight, default 1. A backend receives its weight divided by the sum of the weights in that rule, so 80 and 20 send about four requests in five to the first backend, and two backends with no weights split evenly. Weight 0 keeps a backend in the manifest while sending it nothing, which is a clean way to stage or pause a canary. The split is applied per request, so a sample of 100 requests lands near, not exactly on, the configured ratio. Replica counts do not change the split: a one-Pod canary at weight 50 gets half the requests regardless of the ten stable Pods next to it. Scale each Deployment for the traffic its weight sends it, watch per-backend metrics, and keep the revert (set the weight back to 0) ready.',
    workedExample: {
      title: 'Counting a weighted split',
      language: 'bash',
      code: [
        '# canary route: api-v1 weight 80, api-v2 weight 20; 100 requests from an in-cluster client',
        "kubectl exec client -n team-a -- sh -c 'for i in $(seq 1 100); do curl -fsS -H \"Host: canary.example.com\" http://$0/ || exit 1; echo; done' \"$ADDR\" | sort | uniq -c",
        '#   ~80 api-v1     (counts vary from run to run)',
        '#   ~20 api-v2',
      ].join('\n'),
      takeaway: 'Expect roughly 80/20; an exact 80/20 on a small sample would be a coincidence.',
    },
    checks: [
      {
        id: 'cka-3-5-weights-q1',
        prompt: 'A rule lists api-stable (weight 3) and api-canary (weight 1). Stable has 9 Pods, canary 1. What share of requests reaches the canary?',
        options: [
          {
            id: 'a',
            label: 'About 25 percent.',
            correct: true,
            explanation: 'Correct. 1 divided by (3 + 1); Pod counts do not enter the calculation.',
          },
          {
            id: 'b',
            label: 'About 10 percent, because it has one of ten Pods.',
            correct: false,
            explanation: 'That is the replica-count canary model; Gateway API weights override it.',
          },
        ],
      },
    ],
    parentAnchor: 'part-4-httproute',
    parentSectionTitle: 'Part 4: HTTPRoute',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [TRAFFIC_SPLITTING, HTTPROUTE_TYPE],
  },
  {
    id: 'cka-3-5-core-vs-extended',
    number: 7,
    title: 'Core Filters Work Everywhere; Extended Ones Need a Claim',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'HTTPRoute filters replace controller annotations, but each carries a support level. Core features must work on every conformant implementation: RequestHeaderModifier, RequestRedirect with status 301 or 302, path and header matching, and weights. Extended features behave identically wherever they are supported, but an implementation supports them only if its conformance report claims them: URLRewrite, RequestMirror, ResponseHeaderModifier, CORS, a redirect that changes the scheme, method and query parameter matching. ExtensionRef is implementation-specific. A rewrite changes only what the backend receives, so the client URL stays the same; a redirect has no backendRefs and tells the client to send a new request. Before you rely on an Extended filter, read the controller\'s conformance report, and test the real response rather than trusting that the route was accepted.',
    workedExample: {
      title: 'Rewrite versus redirect',
      language: 'text',
      code: [
        'URLRewrite ReplacePrefixMatch /old-api -> /new-api   (Extended)',
        '  client asks /old-api/users  ->  backend receives /new-api/users, client URL unchanged',
        'RequestRedirect hostname new.example.com, statusCode 301   (Core)',
        '  client asks /old-path       ->  301 Location: http://new.example.com/old-path',
      ].join('\n'),
      takeaway: 'Rewrites are invisible to the client; redirects are client-visible and can be cached.',
    },
    checks: [
      {
        id: 'cka-3-5-core-vs-extended-q1',
        prompt: 'A route uses a URLRewrite filter. What should you confirm before relying on it on a new controller?',
        options: [
          {
            id: 'a',
            label: 'Nothing: every Gateway API filter is Core.',
            correct: false,
            explanation: 'URLRewrite is Extended, so only implementations that claim it support it.',
          },
          {
            id: 'b',
            label: 'That the controller\'s conformance report claims the URL rewrite feature, then test it.',
            correct: true,
            explanation: 'Correct. Extended support is per implementation and is declared in its report.',
          },
        ],
      },
    ],
    parentAnchor: 'part-5-httproute-filters',
    parentSectionTitle: 'Part 5: HTTPRoute Filters',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [CONFORMANCE, REDIRECT_REWRITE],
  },
  {
    id: 'cka-3-5-referencegrant',
    number: 8,
    title: 'The Target Namespace Grants Cross-Namespace Backends',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An HTTPRoute may name a Service in another namespace only if that namespace consents with a ReferenceGrant, written as gateway.networking.k8s.io/v1 (v1beta1 is still served). The grant lives in the target namespace: from lists the source group, kind and namespace (HTTPRoute in team-a), and to lists what may be referenced (Service, ideally with name so only one Service is exposed). Without it, the route can still be Accepted by its parent, but ResolvedRefs is False with reason RefNotPermitted, and the Gateway answers HTTP 500 for requests to that backend; it never substitutes another backend. Do not confuse the two cross-namespace controls: allowedRoutes on the listener decides who may attach, ReferenceGrant decides what may be referenced, and the same grant mechanism covers a Gateway reading a TLS Secret in another namespace.',
    workedExample: {
      title: 'A grant scoped to one Service',
      language: 'yaml',
      code: [
        'apiVersion: gateway.networking.k8s.io/v1',
        'kind: ReferenceGrant',
        'metadata: {name: team-a-routes-to-catalog, namespace: team-b}',
        'spec:',
        '  from: [{group: gateway.networking.k8s.io, kind: HTTPRoute, namespace: team-a}]',
        '  to:   [{group: "", kind: Service, name: catalog}]',
      ].join('\n'),
      takeaway: 'Before the grant: ResolvedRefs False RefNotPermitted and HTTP 500. After it: ResolvedRefs True and the backend answers.',
    },
    checks: [
      {
        id: 'cka-3-5-referencegrant-q1',
        prompt: 'A route in team-a points at Service catalog in team-b and reports RefNotPermitted. Where must the ReferenceGrant be created?',
        options: [
          {
            id: 'a',
            label: 'In team-a, next to the route that needs access.',
            correct: false,
            explanation: 'A grant in the source namespace would let a team authorize itself; consent must come from the target.',
          },
          {
            id: 'b',
            label: 'In team-b, the namespace that owns the Service.',
            correct: true,
            explanation: 'Correct. The owner of the referenced object grants access.',
          },
        ],
      },
      {
        id: 'cka-3-5-referencegrant-q2',
        prompt: 'Until the grant exists, what does a client sending requests to that route receive?',
        options: [
          {
            id: 'a',
            label: 'HTTP 500 for requests that would have gone to the refused backend.',
            correct: true,
            explanation: 'Correct. The API requires a 500 for traffic to an invalid backend reference.',
          },
          {
            id: 'b',
            label: 'A response from the Gateway\'s default backend.',
            correct: false,
            explanation: 'Gateway API has no silent fallback; an invalid reference must fail visibly.',
          },
        ],
      },
    ],
    parentAnchor: 'part-7-cross-namespace-routing',
    parentSectionTitle: 'Part 7: Cross-Namespace Routing',
    labId: CKA_MODULE_3_5_LAB_ID,
    labUrl: CKA_MODULE_3_5_LAB_URL,
    sources: [REFERENCEGRANT_TYPE, MULTIPLE_NS],
  },
];

export const CKA_MODULE_3_5_PACK: DailyPack = {
  id: 'cka-module-3.5',
  title: 'CKA Gateway API',
  subtitle:
    'Eight 3–5 minute units from CKA Module 3.5 — the role split, release and channel checks, Accepted and Programmed status, listener attachment, match precedence, weights, Core versus Extended filters, and ReferenceGrant.',
  parentModulePath: CKA_MODULE_3_5_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_3_5_PARENT_TITLE,
  labId: CKA_MODULE_3_5_LAB_ID,
  labUrl: CKA_MODULE_3_5_LAB_URL,
  units: CKA_MODULE_3_5_UNITS,
};
