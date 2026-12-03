/**
 * Daily Dojo pack: six units derived from CKA Module 3.4 (Ingress),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'cka-3.4-ingress';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-3.4-ingress';

const INGRESS_CONCEPT = {
  title: 'Kubernetes Docs: Ingress',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
};
const INGRESS_CONTROLLERS = {
  title: 'Kubernetes Docs: Ingress Controllers',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/',
};
const INGRESS_CLASS = {
  title: 'Kubernetes Docs: IngressClass',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class',
};
const INGRESS_PATH_TYPES = {
  title: 'Kubernetes Docs: Ingress Path Types',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#path-types',
};
const INGRESS_TLS = {
  title: 'Kubernetes Docs: Ingress TLS',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const GATEWAY_MIGRATION = {
  title: 'Gateway API: Migrating from Ingress',
  url: 'https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cka-3-4-resource-vs-controller',
    number: 1,
    title: 'Ingress Resource vs. Ingress Controller',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'An Ingress object is a desired-state Layer 7 routing document stored in the Kubernetes API, not a running proxy. An Ingress controller watches Ingress, Service, EndpointSlice, Secret, and IngressClass objects, configures its proxy, and exposes that proxy through its own Service. Without a running controller, the API server still accepts valid Ingress YAML, but nothing accepts external HTTP traffic or populates the ADDRESS column.',
    workedExample: {
      title: 'Separate control plane from data plane',
      language: 'text',
      code: [
        'Client -> Controller Service (LoadBalancer/NodePort)',
        '       -> Ingress Controller proxy (reads Ingress rules)',
        '       -> Backend Service (ClusterIP) -> EndpointSlices -> Pods',
      ].join('\n'),
      takeaway:
        'A single Ingress controller can front many HTTP Services by host and path instead of provisioning one LoadBalancer Service per app.',
    },
    checks: [
      {
        id: 'cka-3-4-resource-vs-controller-q1',
        prompt: 'You apply a valid networking.k8s.io/v1 Ingress to a cluster with no Ingress controller installed. What happens?',
        options: [
          {
            id: 'a',
            label: 'The API server stores the Ingress, but its ADDRESS stays empty and no traffic is routed.',
            correct: true,
            explanation: 'Correct. Only a running Ingress controller reconciles the resource and updates its status.',
          },
          {
            id: 'b',
            label: 'The API server rejects the manifest until a controller Deployment exists.',
            correct: false,
            explanation: 'Schema validation succeeds without a controller; the resource simply has no active reconciler.',
          },
          {
            id: 'c',
            label: 'kube-proxy automatically turns the Ingress rules into HTTP proxy routes.',
            correct: false,
            explanation: 'kube-proxy handles Service networking, not Layer 7 Ingress HTTP routing.',
          },
        ],
      },
    ],
    parentAnchor: 'ingress-architecture-and-responsibility-boundaries',
    parentSectionTitle: 'Ingress Architecture and Responsibility Boundaries',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT, INGRESS_CONTROLLERS],
  },
  {
    id: 'cka-3-4-controller-and-class',
    number: 2,
    title: 'IngressClass, Frozen API, and Retired Controllers',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Keep two statuses separate. The networking.k8s.io/v1 Ingress API is frozen: it remains GA with no plans for removal, receives no new features, and Kubernetes recommends Gateway API for new platforms. Separately, the community kubernetes/ingress-nginx controller was retired in March 2026 with no further security patches, so clusters running it need migration to Gateway API or a maintained controller. Always set spec.ingressClassName explicitly; since Kubernetes 1.36, kubectl get ingressclass marks any default class with (default), and multiple default classes cause admission rejection for classless Ingresses.',
    workedExample: {
      title: 'Inspect available classes and controller pods',
      language: 'bash',
      code: [
        'kubectl get ingressclass',
        'kubectl get pods -n projectcontour',
        'kubectl get svc -n projectcontour',
      ].join('\n'),
      takeaway:
        'Setting spec.ingressClassName explicitly prevents a route from being ignored or claimed by the wrong controller in multi-controller clusters.',
    },
    checks: [
      {
        id: 'cka-3-4-controller-and-class-q1',
        prompt: 'A cluster runs both a public and an internal Ingress controller. Why should every Ingress set spec.ingressClassName explicitly?',
        options: [
          {
            id: 'a',
            label: 'An omitted class can be ignored, claimed by the wrong default, or rejected when multiple defaults exist.',
            correct: true,
            explanation: 'Correct. Explicit ingressClassName binds the Ingress unambiguously to the intended controller.',
          },
          {
            id: 'b',
            label: 'Because the networking.k8s.io/v1 Ingress API was removed in favor of Gateway API.',
            correct: false,
            explanation: 'Ingress v1 is frozen, not removed; it remains GA while receiving no new features.',
          },
        ],
      },
    ],
    parentAnchor: 'controllers-ingressclass-and-the-post-retirement-landscape',
    parentSectionTitle: 'Controllers, IngressClass, and the Post-Retirement Landscape',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CLASS, INGRESS_CONTROLLERS, GATEWAY_MIGRATION],
  },
  {
    id: 'cka-3-4-path-matching-precedence',
    number: 3,
    title: 'Path Types and Longest-Path Precedence',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Every HTTP path rule sets pathType: Exact matches only that literal path (/api matches /api, not /api/users), Prefix matches path elements (/api matches /api and /api/users), and ImplementationSpecific delegates matching to the controller and reduces portability. Rules are not evaluated as a top-to-bottom list: Kubernetes uses longest-path precedence, and if an Exact and a Prefix rule tie for the longest match, Exact wins.',
    workedExample: {
      title: 'Combine Exact and Prefix rules under one host',
      language: 'yaml',
      code: [
        'paths:',
        '- path: /api/v1',
        '  pathType: Exact',
        '  backend: { service: { name: api-v1, port: { number: 80 } } }',
        '- path: /api',
        '  pathType: Prefix',
        '  backend: { service: { name: api-service, port: { number: 80 } } }',
      ].join('\n'),
      takeaway:
        'A request to /api/v1 hits api-v1, while /api/v1/users falls back to the /api Prefix rule because /api/v1 is Exact.',
    },
    checks: [
      {
        id: 'cka-3-4-path-matching-precedence-q1',
        prompt: 'An Ingress defines / with pathType: Prefix (frontend) and /api with pathType: Exact (api-svc). Where does /api/users route?',
        options: [
          {
            id: 'a',
            label: 'To frontend, because /api uses Exact and does not match child paths.',
            correct: true,
            explanation: 'Correct. Exact matches only /api; use pathType: Prefix when child paths like /api/users must match.',
          },
          {
            id: 'b',
            label: 'To api-svc, because /api is longer than /.',
            correct: false,
            explanation: 'Longest-path precedence only compares rules that actually match the request path.',
          },
        ],
      },
    ],
    parentAnchor: 'designing-path-and-host-routing',
    parentSectionTitle: 'Designing Path and Host Routing',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_PATH_TYPES, INGRESS_CONCEPT],
  },
  {
    id: 'cka-3-4-host-and-service-port',
    number: 4,
    title: 'Virtual Hosts and Backend Service Ports',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Host-based routing inspects the HTTP Host header to pick a rule block before evaluating paths, so /api under app.example.com is separate from /api under admin.example.com. When testing without DNS, send curl -H "Host: app.example.com" so the controller sees the intended host. Each backend points to a Service name and exposed Service port in the same namespace—not the Pod container targetPort.',
    workedExample: {
      title: 'Check Service port vs. container targetPort',
      language: 'text',
      code: [
        'Deployment containerPort: 8080',
        'Service web-service:      port: 80 -> targetPort: 8080',
        'Ingress backend:          service.name: web-service, port.number: 80',
      ].join('\n'),
      takeaway:
        'If the Ingress backend names port 8080 instead of Service port 80, routing fails even when the Pods are healthy.',
    },
    checks: [
      {
        id: 'cka-3-4-host-and-service-port-q1',
        prompt: 'A Deployment listens on containerPort 8080 behind a Service exposing port 80. Which port belongs in the Ingress backend?',
        options: [
          {
            id: 'a',
            label: 'Port 80, the port exposed by the backend Service.',
            correct: true,
            explanation: 'Correct. An Ingress backend targets the Service port, which maps onward to the Pod targetPort.',
          },
          {
            id: 'b',
            label: 'Port 8080, because Ingress connects directly to Pod container ports without reading Services.',
            correct: false,
            explanation: 'The Ingress spec references a Service port in the same namespace, not a raw container port.',
          },
        ],
      },
      {
        id: 'cka-3-4-host-and-service-port-q2',
        prompt: 'Your Ingress rule sets host: api.example.com, and DNS is not configured in the lab. How should you test it with curl?',
        options: [
          {
            id: 'a',
            label: 'Pass -H "Host: api.example.com" to the controller address.',
            correct: true,
            explanation: 'Correct. Virtual-host matching evaluates the HTTP Host header.',
          },
          {
            id: 'b',
            label: 'Curl the controller IP without a Host header; the first rule always matches.',
            correct: false,
            explanation: 'Without the matching Host header, host-scoped rules do not match the request.',
          },
        ],
      },
    ],
    parentAnchor: 'reading-ingress-manifests-under-exam-pressure',
    parentSectionTitle: 'Reading Ingress Manifests Under Exam Pressure',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT],
  },
  {
    id: 'cka-3-4-tls-termination-namespace',
    number: 5,
    title: 'TLS Termination, Secrets, and Annotations',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Standard Ingress terminates HTTPS at the controller using a kubernetes.io/tls Secret and forwards plain HTTP to the backend Service. That Secret must live in the same namespace as the Ingress, and its certificate SAN must match the hosts listed under spec.tls[].hosts. Behaviors outside the frozen v1 schema—such as timeouts, retries, or URL rewrites—rely on controller-specific annotations or CRDs, whereas Gateway API standardizes rewrites via HTTPRoute URLRewrite (Extended support).',
    workedExample: {
      title: 'Create a TLS Secret and bind it in the same namespace',
      language: 'bash',
      code: [
        'kubectl create secret tls example-tls --cert=tls.crt --key=tls.key',
        '# Ingress in the same namespace:',
        '# spec.tls: [{ hosts: [example.com], secretName: example-tls }]',
      ].join('\n'),
      takeaway:
        'A TLS Secret in another namespace cannot be referenced by an Ingress; clients will see a fallback certificate or TLS error.',
    },
    checks: [
      {
        id: 'cka-3-4-tls-termination-namespace-q1',
        prompt: 'An Ingress in namespace production references secretName: example-tls, which was created in default. What is the fix?',
        options: [
          {
            id: 'a',
            label: 'Create or mirror the kubernetes.io/tls Secret inside namespace production.',
            correct: true,
            explanation: 'Correct. Ingress TLS Secret references are strictly namespaced to the Ingress namespace.',
          },
          {
            id: 'b',
            label: 'Write secretName: default/example-tls in spec.tls.',
            correct: false,
            explanation: 'The Ingress spec.tls[].secretName field does not support cross-namespace references.',
          },
        ],
      },
    ],
    parentAnchor: 'tls-termination-and-controller-specific-behavior',
    parentSectionTitle: 'TLS Termination and Controller-Specific Behavior',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_TLS, GATEWAY_MIGRATION],
  },
  {
    id: 'cka-3-4-diagnose-address-404-503',
    number: 6,
    title: 'Diagnose No Address, 404, and 503',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Walk Ingress failures along the request path instead of editing YAML blindly. No ADDRESS points to controller health, ingressClassName mismatch, or missing load-balancer allocation. A controller 404 points to unmatched host, path, or pathType (while a backend 404 means the app received a path it did not recognize). A 503 means the route matched, but the backend Service has no ready EndpointSlices.',
    workedExample: {
      title: 'Follow the shortest diagnostic sequence',
      language: 'bash',
      code: [
        'kubectl get ingress && kubectl describe ingress my-ingress',
        'kubectl get ingressclass',
        'kubectl get svc,endpointslices',
        'kubectl logs -n projectcontour -l app.kubernetes.io/component=contour',
      ].join('\n'),
      takeaway:
        'No address -> controller/class; 404 -> host/path match (or backend path); 503 -> Service port, selector, or Pod readiness.',
    },
    checks: [
      {
        id: 'cka-3-4-diagnose-address-404-503-q1',
        prompt: 'An Ingress has an ADDRESS and matches /api, but requests return 503 Service Unavailable. What should you inspect next?',
        options: [
          {
            id: 'a',
            label: 'The backend Service name/port, EndpointSlices, and Pod readiness.',
            correct: true,
            explanation: 'Correct. A 503 indicates the route matched, but no ready backend endpoints are available.',
          },
          {
            id: 'b',
            label: 'Change pathType from Prefix to ImplementationSpecific.',
            correct: false,
            explanation: 'The route already matched; editing pathType will not create ready backend endpoints.',
          },
        ],
      },
    ],
    parentAnchor: 'diagnosing-ingress-routing-failures',
    parentSectionTitle: 'Diagnosing Ingress Routing Failures',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT, ENDPOINT_SLICES],
  },
];

export const CKA_MODULE_3_4_PACK: DailyPack = {
  id: 'cka-module-3.4',
  title: 'CKA Ingress',
  subtitle: 'Six 3–5 minute units on Ingress controllers, IngressClass, path/host routing, TLS Secrets, and 404/503 debugging.',
  parentModulePath: '/k8s/cka/part3-services-networking/module-3.4-ingress/',
  parentModuleTitle: 'Module 3.4: Ingress',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
