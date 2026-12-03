/**
 * Daily Dojo pack: seven units derived from CKS Module 1.3 (Ingress Security),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cks-1.3-ingress-security';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cks-1.3-ingress-security';

const INGRESS_CONCEPT = {
  title: 'Kubernetes Docs: Ingress',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
};
const INGRESS_CONTROLLERS = {
  title: 'Kubernetes Docs: Ingress Controllers',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/',
};
const GATEWAY_CONCEPT = {
  title: 'Kubernetes Docs: Gateway API',
  url: 'https://kubernetes.io/docs/concepts/services-networking/gateway/',
};
const GATEWAY_TLS = {
  title: 'Gateway API: TLS',
  url: 'https://gateway-api.sigs.k8s.io/guides/tls/',
};
const GATEWAY_REDIRECT = {
  title: 'Gateway API: HTTP Redirects and Rewrites',
  url: 'https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/',
};
const GATEWAY_HEADERS = {
  title: 'Gateway API: HTTP Header Modifier',
  url: 'https://gateway-api.sigs.k8s.io/guides/http-header-modifier/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes Docs: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const SECURITY_CONTEXT = {
  title: 'Kubernetes Docs: Configure a Security Context',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cks-1-3-retirement-and-audit',
    number: 1,
    title: 'Audit Retired Ingress NGINX and Raw Snippets',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Community Ingress NGINX (kubernetes/ingress-nginx) reached end-of-life in March 2026 with no further releases or CVE security patches, even though existing Deployments keep running and images stay downloadable. Its retirement also highlighted the danger of raw proxy injection via -snippet annotations (configuration-snippet, server-snippet). Audit clusters first, and migrate to Gateway API (gateway.networking.k8s.io/v1) or an actively maintained Ingress controller.',
    workedExample: {
      title: 'Audit for retired Ingress NGINX pods and default classes',
      language: 'bash',
      code: [
        'kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx',
        'kubectl get ingressclass',
      ].join('\n'),
      takeaway:
        'A healthy-looking Ingress NGINX deployment is an unpatched internet-facing proxy; plan migration off it rather than keeping it for new work.',
    },
    checks: [
      {
        id: 'cks-1-3-retirement-and-audit-q1',
        prompt: 'Why is an existing kubernetes/ingress-nginx Deployment still a security risk even if its Pods are Ready and serving HTTPS?',
        options: [
          {
            id: 'a',
            label: 'Maintenance ended in March 2026, so it receives no further CVE fixes or security releases.',
            correct: true,
            explanation: 'Correct. Running containers keep serving traffic while remaining exposed to newly disclosed vulnerabilities.',
          },
          {
            id: 'b',
            label: 'Because Kubernetes 1.37 removed the networking.k8s.io/v1 Ingress API.',
            correct: false,
            explanation: 'Ingress v1 is frozen and remains GA; the retired component is the community ingress-nginx controller.',
          },
        ],
      },
    ],
    parentAnchor: 'ingress-nginx-retirement-and-the-shift-to-gateway-api',
    parentSectionTitle: 'Ingress NGINX Retirement and the Shift to Gateway API',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONTROLLERS, GATEWAY_CONCEPT],
  },
  {
    id: 'cks-1-3-controller-neutral-tls',
    number: 2,
    title: 'Controller-Neutral Ingress TLS Contract',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The networking.k8s.io/v1 Ingress TLS contract requires a kubernetes.io/tls Secret (keys tls.crt and tls.key) in the same namespace as the Ingress, with a certificate DNS Subject Alternative Name (SAN) matching the hostname. TLS does not work on the default rule: spec.tls[].hosts must explicitly match spec.rules[].host. Remember that HTTP-to-HTTPS redirects, HSTS, minimum TLS versions, and cipher lists are absent from the Ingress schema and vary by controller.',
    workedExample: {
      title: 'Match spec.tls hosts to spec.rules host',
      language: 'yaml',
      code: [
        'spec:',
        '  ingressClassName: traefik',
        '  tls:',
        '  - hosts: [myapp.example.com]',
        '    secretName: myapp-tls',
        '  rules:',
        '  - host: myapp.example.com',
      ].join('\n'),
      takeaway:
        'Standard Ingress terminates TLS at the edge and forwards plaintext HTTP to the backend Service unless you add backend or in-cluster encryption.',
    },
    checks: [
      {
        id: 'cks-1-3-controller-neutral-tls-q1',
        prompt: 'You add spec.tls to a networking.k8s.io/v1 Ingress, but omit host from spec.rules[0]. Why does TLS fail to bind to that rule?',
        options: [
          {
            id: 'a',
            label: 'TLS does not apply to a default rule; spec.tls[].hosts must explicitly match spec.rules[].host.',
            correct: true,
            explanation: 'Correct. Both spec.tls[].hosts and spec.rules[].host must declare the matching hostname.',
          },
          {
            id: 'b',
            label: 'Because Ingress requires an Opaque Secret with ca.crt instead of kubernetes.io/tls.',
            correct: false,
            explanation: 'Standard Ingress TLS uses a kubernetes.io/tls Secret containing tls.crt and tls.key.',
          },
        ],
      },
    ],
    parentAnchor: 'controller-neutral-ingress-tls-and-certificate-trust',
    parentSectionTitle: 'Controller-Neutral Ingress TLS and Certificate Trust',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT],
  },
  {
    id: 'cks-1-3-gateway-cross-ns-trust',
    number: 3,
    title: 'Gateway API Listeners, allowedRoutes, and ReferenceGrant',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'In a shared-Gateway layout where the Gateway lives in an operator namespace and routes plus TLS Secrets live in an app namespace, two separate cross-namespace controls are required. First, Gateway listeners default to allowedRoutes.namespaces.from: Same, so the operator must permit the app namespace (for example with from: Selector) and each HTTPRoute must set parentRefs[].namespace. Second, a ReferenceGrant in the Secret\'s namespace must authorize the Gateway to read that specific Secret—always set spec.to[].name so you do not expose every Secret in the namespace.',
    workedExample: {
      title: 'Authorize a single cross-namespace TLS Secret with ReferenceGrant',
      language: 'yaml',
      code: [
        'apiVersion: gateway.networking.k8s.io/v1',
        'kind: ReferenceGrant',
        'metadata: { name: allow-edge-gateway-tls-secret, namespace: production }',
        'spec:',
        '  from: [{ group: gateway.networking.k8s.io, kind: Gateway, namespace: edge-gateway }]',
        '  to: [{ group: "", kind: Secret, name: myapp-tls }]',
      ].join('\n'),
      takeaway:
        'ReferenceGrant authorizes cross-namespace Secret reads (missing -> RefNotPermitted), while allowedRoutes controls route attachment (rejected -> NotAllowedByListeners).',
    },
    checks: [
      {
        id: 'cks-1-3-gateway-cross-ns-trust-q1',
        prompt: 'You create a ReferenceGrant in namespace production for Gateway/edge-gateway, yet your HTTPRoute in production shows NotAllowedByListeners. What is missing?',
        options: [
          {
            id: 'a',
            label: 'The shared Gateway listener still defaults to allowedRoutes.namespaces.from: Same instead of permitting production.',
            correct: true,
            explanation: 'Correct. ReferenceGrant authorizes cross-namespace Secret references, not cross-namespace route attachment.',
          },
          {
            id: 'b',
            label: 'You must omit spec.to[].name in ReferenceGrant so it covers HTTPRoutes too.',
            correct: false,
            explanation: 'Omitting spec.to[].name widens Secret exposure to all Secrets in the namespace and still does not allow route attachment.',
          },
        ],
      },
    ],
    parentAnchor: 'https-listeners-and-certificaterefs',
    parentSectionTitle: 'HTTPS Listeners and `certificateRefs`',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GATEWAY_CONCEPT, GATEWAY_TLS],
  },
  {
    id: 'cks-1-3-typed-redirects-headers',
    number: 4,
    title: 'Typed Redirects and Security Headers in HTTPRoute',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Gateway API replaces raw proxy snippets with typed HTTPRoute filters. RequestRedirect enforces HTTP-to-HTTPS redirects (statusCode: 301 is Core; scheme: https is Extended feature HTTPRouteSchemeRedirect), and ResponseHeaderModifier sets headers such as Strict-Transport-Security, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Content-Security-Policy (Extended feature HTTPRouteResponseHeaderModification). Because controllers omitting an Extended feature are not guaranteed to reject the route in status, verify your controller\'s conformance report and test externally with curl -I.',
    workedExample: {
      title: 'Enforce 301 HTTPS redirect without raw snippets',
      language: 'yaml',
      code: [
        'rules:',
        '- filters:',
        '  - type: RequestRedirect',
        '    requestRedirect:',
        '      scheme: https',
        '      statusCode: 301',
      ].join('\n'),
      takeaway:
        'Check controller conformance for Extended filters and verify the 301 Location and response headers externally with curl -I.',
    },
    checks: [
      {
        id: 'cks-1-3-typed-redirects-headers-q1',
        prompt: 'Why should you verify HTTP-to-HTTPS RequestRedirect and ResponseHeaderModifier with your controller conformance report and curl -I?',
        options: [
          {
            id: 'a',
            label: 'Both rely on Extended Gateway API features, and status alone may not guarantee enforcement if a controller omits them.',
            correct: true,
            explanation: 'Correct. Confirm Extended support in the conformance report and verify the live response headers externally.',
          },
          {
            id: 'b',
            label: 'Because Gateway API strips RequestRedirect filters unless allow-snippet-annotations is true.',
            correct: false,
            explanation: 'Typed Gateway API filters replace raw snippet annotations and never require snippet injection.',
          },
        ],
      },
    ],
    parentAnchor: 'typed-http-to-https-redirect-and-security-headers-with-httproute',
    parentSectionTitle: 'Typed HTTP-to-HTTPS Redirect and Security Headers with `HTTPRoute`',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GATEWAY_REDIRECT, GATEWAY_HEADERS],
  },
  {
    id: 'cks-1-3-frontend-mtls-backend-tls',
    number: 5,
    title: 'Frontend mTLS and Upstream BackendTLSPolicy',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Gateway API configures frontend client certificate validation on the Gateway under spec.tls.frontend (Extended feature GatewayFrontendClientCertificateValidation) rather than per route, mitigating HTTP/2 and TLS connection coalescing bypasses. Store the trusted client CA under key ca.crt in a ConfigMap and keep mode: AllowValidOnly so missing or invalid client certs fail at the handshake. To encrypt the upstream Gateway-to-Service hop, attach a BackendTLSPolicy targeting the backend Service with its validation hostname and CA ConfigMap.',
    workedExample: {
      title: 'Require trusted partner client certificates on a Gateway',
      language: 'yaml',
      code: [
        'spec:',
        '  tls:',
        '    frontend:',
        '      default:',
        '        validation:',
        '          mode: AllowValidOnly',
        '          caCertificateRefs:',
        '          - { kind: ConfigMap, group: "", name: partner-client-ca }',
      ].join('\n'),
      takeaway:
        'Missing or expired client certificates fail during the edge TLS handshake before the backend application logs any request.',
    },
    checks: [
      {
        id: 'cks-1-3-frontend-mtls-backend-tls-q1',
        prompt: 'Why does Gateway API scope frontend client certificate validation at the Gateway/port level instead of per HTTPRoute?',
        options: [
          {
            id: 'a',
            label: 'To mitigate HTTP/2 and TLS connection coalescing where one connection could bypass per-route client cert checks.',
            correct: true,
            explanation: 'Correct. Port- and Gateway-level scoping prevents unverified connections from being reused for protected hostnames.',
          },
          {
            id: 'b',
            label: 'Because ConfigMaps cannot be referenced from namespaces that contain HTTPRoutes.',
            correct: false,
            explanation: 'The scoping decision is a transport security mitigation against connection coalescing, not a namespace limit.',
          },
        ],
      },
    ],
    parentAnchor: 'frontend-client-certificate-validation-in-gateway-api',
    parentSectionTitle: 'Frontend Client Certificate Validation in Gateway API',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GATEWAY_TLS, GATEWAY_CONCEPT],
  },
  {
    id: 'cks-1-3-sensitive-paths-rate-limits',
    number: 6,
    title: 'Isolate Sensitive Paths and Trust Only Known Proxies',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Deleting an explicit /metrics route does not hide /metrics if a catch-all PathPrefix: / still forwards to the same backend port serving metrics, and edge deny-regexes are fragile against path normalization differences. Bind operational endpoints (/metrics, /debug) onto a separate internal-only backend port and Service (never referenced by public routes) or route only explicit public prefixes such as /api. For per-IP rate limiting (HTTP 429), trust X-Forwarded-For only from known load balancer hops so attackers cannot spoof IPs and users are not collapsed onto one LB IP.',
    workedExample: {
      title: 'Check edge exposure and rate-limit identity boundaries',
      language: 'text',
      code: [
        'Public HTTPRoute:   PathPrefix /api -> myapp Service:80 -> Pod:8080',
        'Internal Service:   myapp-metrics:9090 -> Pod:9090 (/metrics never routed publicly)',
        'Rate limiting:      trust X-Forwarded-For ONLY from known upstream load balancers',
      ].join('\n'),
      takeaway:
        'Always verify externally that https://<host>/metrics is unreachable, and do not rely on deprecated X-XSS-Protection instead of CSP.',
    },
    checks: [
      {
        id: 'cks-1-3-sensitive-paths-rate-limits-q1',
        prompt: 'Your app serves /api and /metrics on port 8080 behind a public HTTPRoute matching PathPrefix: /. You delete the separate /metrics route. Is /metrics now safe from public access?',
        options: [
          {
            id: 'a',
            label: 'No; the catch-all / prefix still forwards /metrics to port 8080 unless you isolate /metrics to an internal port or narrow the public prefix.',
            correct: true,
            explanation: 'Correct. Separate operational endpoints onto an internal-only port/Service or route only explicit public prefixes.',
          },
          {
            id: 'b',
            label: 'Yes; Gateway API blocks /metrics automatically whenever no route names /metrics.',
            correct: false,
            explanation: 'A catch-all PathPrefix: / matches every path on that host, including /metrics.',
          },
        ],
      },
    ],
    parentAnchor: 'security-headers-rate-limits-and-sensitive-paths',
    parentSectionTitle: 'Security Headers, Rate Limits, and Sensitive Paths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GATEWAY_HEADERS, INGRESS_CONCEPT],
  },
  {
    id: 'cks-1-3-backend-isolation-hardening',
    number: 7,
    title: 'Backend NetworkPolicy and Controller Hardening',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Edge TLS and mTLS protect nothing if a compromised in-cluster pod calls the backend Service directly over plaintext. Pair edge policy with a NetworkPolicy on an enforcing CNI allowing backend Pod ingress (at the Pod containerPort, not Service port) only from verified edge controller namespace and pod labels. Remember three semantics: NetworkPolicies are additive (audit every policy selecting the backend), local-node traffic is always allowed, and hostNetwork behavior is CNI-dependent. Harden the controller Deployment too: runAsNonRoot, allowPrivilegeEscalation: false, capabilities.drop: ["ALL"], readOnlyRootFilesystem: true, and unprivileged ports (8080/8443).',
    workedExample: {
      title: 'Restrict backend ingress to the edge controller on containerPort',
      language: 'yaml',
      code: [
        'ingress:',
        '- from:',
        '  - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: edge-gateway } }',
        '    podSelector: { matchLabels: { app.kubernetes.io/name: traefik } }',
        '  ports: [{ protocol: TCP, port: 8080 }]',
      ].join('\n'),
      takeaway:
        'Test both negatively (non-controller pod blocked) and positively (edge path succeeds), and verify strict TLS with openssl s_client -verify_hostname -verify_return_error.',
    },
    checks: [
      {
        id: 'cks-1-3-backend-isolation-hardening-q1',
        prompt: 'You apply a strict NetworkPolicy allowing only the edge controller to reach app=myapp, yet another pod in the namespace can still reach myapp. What should you audit first?',
        options: [
          {
            id: 'a',
            label: 'Whether the CNI enforces NetworkPolicy and whether another NetworkPolicy in the namespace adds broader allow rules.',
            correct: true,
            explanation: 'Correct. NetworkPolicies combine additively, and a non-enforcing CNI accepts manifests without blocking traffic.',
          },
          {
            id: 'b',
            label: 'Whether spec.tls is enabled on the Ingress object.',
            correct: false,
            explanation: 'Ingress TLS does not block direct pod-to-Service traffic inside the cluster.',
          },
        ],
      },
    ],
    parentAnchor: 'backend-isolation-and-controller-hardening',
    parentSectionTitle: 'Backend Isolation and Controller Hardening',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NETWORK_POLICIES, SECURITY_CONTEXT],
  },
];

export const CKS_MODULE_1_3_PACK: DailyPack = {
  id: 'cks-module-1.3',
  title: 'CKS Ingress Security',
  subtitle: 'Seven 3–5 minute units on Ingress NGINX retirement, controller-neutral TLS, Gateway API security, mTLS, NetworkPolicy isolation, and controller hardening.',
  parentModulePath: '/k8s/cks/part1-cluster-setup/module-1.3-ingress-security/',
  parentModuleTitle: 'Module 1.3: Ingress Security',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
