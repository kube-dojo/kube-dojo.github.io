/**
 * Daily Dojo pack: six units derived from CKAD Module 5.2 (Ingress),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'ckad-5.2-ingress';
const LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-5.2-ingress';

const INGRESS_CONCEPT = {
  title: 'Kubernetes Docs: Ingress',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
};
const INGRESS_CONTROLLERS = {
  title: 'Kubernetes Docs: Ingress Controllers',
  url: 'https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/',
};
const ENDPOINT_SLICES = {
  title: 'Kubernetes Docs: EndpointSlices',
  url: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
};
const TLS_SECRETS = {
  title: 'Kubernetes Docs: TLS Secrets',
  url: 'https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets',
};
const INGRESS_CLASS_API = {
  title: 'Kubernetes API Reference: IngressClass v1',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/networking/ingress-class-v1/',
};
const CREATE_INGRESS = {
  title: 'Kubernetes Docs: kubectl create ingress',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_ingress/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ckad-5-2-routing-contract-endpointslices',
    number: 1,
    title: 'Ingress Contract, Services, and EndpointSlices',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Creating an Ingress resource alone has no effect until an Ingress controller reconciles it. Each rule points to a same-namespace Service, and the controller reads that Service\'s EndpointSlices (labeled kubernetes.io/service-name=<svc>) to discover Pod addresses—build the EndpointSlice habit because the older v1 Endpoints API is deprecated in v1.33+. Inspect EndpointSlices with -o yaml to see all three conditions (ready, serving, terminating), since table output hides conditions and describe shows only Ready.',
    workedExample: {
      title: 'Inspect all EndpointSlice conditions behind a Service',
      language: 'bash',
      code: [
        'kubectl get endpointslices -l kubernetes.io/service-name=my-service',
        'kubectl get endpointslices -l kubernetes.io/service-name=my-service -o yaml',
      ].join('\n'),
      takeaway:
        'A controller returns 503 when no backend endpoint is serving and non-terminating, even if the Ingress YAML is valid.',
    },
    checks: [
      {
        id: 'ckad-5-2-routing-contract-endpointslices-q1',
        prompt: 'Why does kubectl get endpointslices -l kubernetes.io/service-name=api -o yaml help more than the default table when debugging a 503?',
        options: [
          {
            id: 'a',
            label: 'The full YAML shows ready, serving, and terminating conditions, which the table view omits.',
            correct: true,
            explanation: 'Correct. Reading all three conditions reveals terminating or non-serving backends behind the 503.',
          },
          {
            id: 'b',
            label: 'Because EndpointSlices store the Ingress host and TLS Secret rules.',
            correct: false,
            explanation: 'Host and TLS rules live on the Ingress resource; EndpointSlices track backend Pod endpoints.',
          },
        ],
      },
    ],
    parentAnchor: 'ingress-as-a-routing-contract',
    parentSectionTitle: 'Ingress as a Routing Contract',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT, ENDPOINT_SLICES],
  },
  {
    id: 'ckad-5-2-path-types-and-hosts',
    number: 2,
    title: 'Segment-Wise Prefix, Exact, and Host Routing',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Ingress evaluates the Host header and URL path. Prefix matches path segments, not raw substrings—so /api matches /api, /api/, and /api/users, not /apix. Exact matches only the exact string (/api does not match /api/ or /api/users). ImplementationSpecific delegates interpretation to the controller and hurts portability. When multiple paths match, Kubernetes favors the longest matching path before considering path type.',
    workedExample: {
      title: 'Compare Prefix segment matching and longest-path precedence',
      language: 'yaml',
      code: [
        'paths:',
        '- path: /api',
        '  pathType: Prefix',
        '  backend: { service: { name: api-v1, port: { number: 80 } } }',
        '- path: /api/v2',
        '  pathType: Prefix',
        '  backend: { service: { name: api-v2, port: { number: 80 } } }',
      ].join('\n'),
      takeaway:
        'Requests for /api/v2/users match api-v2 because /api/v2 is the longer matching path.',
    },
    checks: [
      {
        id: 'ckad-5-2-path-types-and-hosts-q1',
        prompt: 'An Ingress has path: /api with pathType: Prefix. Does it match /apix under standard Kubernetes segment-wise Prefix semantics?',
        options: [
          {
            id: 'a',
            label: 'No; Prefix matches on path elements, so /api matches /api and /api/users, not /apix.',
            correct: true,
            explanation: 'Correct. Segment-wise prefix matching prevents /api from matching unrelated sibling prefixes like /apix.',
          },
          {
            id: 'b',
            label: 'Yes; Prefix performs a raw substring check from the start of the URL.',
            correct: false,
            explanation: 'Kubernetes defines Prefix as element-wise path-segment matching, not raw string prefixing.',
          },
        ],
      },
    ],
    parentAnchor: 'path-matching-and-routing-rules',
    parentSectionTitle: 'Path Matching and Routing Rules',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT],
  },
  {
    id: 'ckad-5-2-default-backend-service-port',
    number: 3,
    title: 'Default Backends and Service Port Mapping',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'spec.defaultBackend catches requests that match no host or path rule; use it deliberately for a clear fallback rather than hiding typos behind a generic success page. In every backend block, port.number must match the Service\'s exposed port—not the Pod container\'s targetPort. If a Service exposes port 80 and maps to targetPort 8080, referencing 8080 in the Ingress breaks the Service lookup.',
    workedExample: {
      title: 'Point defaultBackend and rules at the exposed Service port',
      language: 'yaml',
      code: [
        'spec:',
        '  defaultBackend:',
        '    service:',
        '      name: default-service',
        '      port:',
        '        number: 80',
      ].join('\n'),
      takeaway:
        'Always verify Service port vs. targetPort before blaming the Pod when an Ingress returns 503.',
    },
    checks: [
      {
        id: 'ckad-5-2-default-backend-service-port-q1',
        prompt: 'Your Service exposes port: 80 with targetPort: 8080. You write port.number: 8080 in the Ingress backend and get errors. Why?',
        options: [
          {
            id: 'a',
            label: 'The Ingress backend must reference the Service\'s exposed port (80), not the Pod targetPort (8080).',
            correct: true,
            explanation: 'Correct. The controller resolves the backend port through the Service definition.',
          },
          {
            id: 'b',
            label: 'Ingress backends only support port 443 unless spec.defaultBackend is omitted.',
            correct: false,
            explanation: 'Ingress backends can use any port the target Service exposes.',
          },
        ],
      },
    ],
    parentAnchor: 'path-matching-and-routing-rules',
    parentSectionTitle: 'Path Matching and Routing Rules',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT],
  },
  {
    id: 'ckad-5-2-tls-secrets-sni',
    number: 4,
    title: 'TLS Termination, SNI, and Namespace Scope',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Standard Ingress terminates HTTPS at the controller using a kubernetes.io/tls Secret created with kubectl create secret tls. Because spec.tls[].secretName has no namespace field, the Secret must live in the same namespace as the Ingress. The hostname in spec.tls[].hosts must align with the rule host and the certificate SAN; SNI lets one controller address serve multiple HTTPS hostnames with their matching certificates. Edge termination alone does not encrypt controller-to-Pod traffic.',
    workedExample: {
      title: 'Create a TLS Secret and map the matching host',
      language: 'bash',
      code: [
        'kubectl create secret tls my-tls-secret \\',
        '  --cert=path/to/tls.crt \\',
        '  --key=path/to/tls.key',
      ].join('\n'),
      takeaway:
        'Separate TLS errors (certificate warning before any HTTP response) from routing errors (valid TLS followed by 404 or 503).',
    },
    checks: [
      {
        id: 'ckad-5-2-tls-secrets-sni-q1',
        prompt: 'A browser completes the HTTPS handshake with the expected certificate, then receives HTTP 404 from the controller. Which layer should you inspect next?',
        options: [
          {
            id: 'a',
            label: 'The Ingress host and path rules rather than the TLS Secret.',
            correct: true,
            explanation: 'Correct. A clean certificate proves TLS succeeded; a controller 404 points to host or path matching.',
          },
          {
            id: 'b',
            label: 'Regenerate the kubernetes.io/tls Secret with a different private key.',
            correct: false,
            explanation: 'TLS already succeeded before HTTP routing returned 404.',
          },
        ],
      },
    ],
    parentAnchor: 'tls-termination-and-https-boundaries',
    parentSectionTitle: 'TLS Termination and HTTPS Boundaries',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT, TLS_SECRETS],
  },
  {
    id: 'ckad-5-2-ingressclass-and-retirement',
    number: 5,
    title: 'Explicit IngressClass and Ingress NGINX Retirement',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Set spec.ingressClassName explicitly instead of the deprecated kubernetes.io/ingress.class annotation. Since Kubernetes 1.36, kubectl get ingressclass appends (default) for display only—put the bare class name (such as traefik) in spec.ingressClassName. The networking.k8s.io/v1 Ingress API is frozen (no plans to remove; Gateway API recommended), while the community kubernetes/ingress-nginx controller was retired on March 24, 2026 (separate from F5\'s NGINX Ingress Controller). Audit clusters with kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx and avoid installing it for new work.',
    workedExample: {
      title: 'Discover classes and create an Ingress imperatively',
      language: 'bash',
      code: [
        'kubectl get ingressclass',
        'kubectl create ingress my-ingress --class=traefik \\',
        '  --rule="host.example.com/path=service:port"',
      ].join('\n'),
      takeaway:
        'Controller-specific annotations (like legacy nginx.ingress.kubernetes.io/*) are not portable across controllers; verify what the active controller supports.',
    },
    checks: [
      {
        id: 'ckad-5-2-ingressclass-and-retirement-q1',
        prompt: 'kubectl get ingressclass prints "traefik (default)" in the NAME column. What value belongs in spec.ingressClassName?',
        options: [
          {
            id: 'a',
            label: 'traefik — the (default) suffix is display-only.',
            correct: true,
            explanation: 'Correct. Kubernetes 1.36+ prints (default) for visibility, while the object name remains traefik.',
          },
          {
            id: 'b',
            label: 'traefik (default), copied verbatim from the NAME column.',
            correct: false,
            explanation: 'Including the display marker breaks the IngressClass reference.',
          },
        ],
      },
    ],
    parentAnchor: 'ingressclass-and-controller-specific-behavior',
    parentSectionTitle: 'IngressClass and Controller-Specific Behavior',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CLASS_API, INGRESS_CONTROLLERS, CREATE_INGRESS],
  },
  {
    id: 'ckad-5-2-debug-request-path',
    number: 6,
    title: 'Debug the Request Path in Order',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Follow the request from edge to Pod: confirm a controller claimed the Ingress and populated status.loadBalancer.ingress, verify Host header and path matching, verify the backend Service name and exposed port, and inspect EndpointSlices and Pod readiness. Use kubectl describe ingress first because it shows rules, backends, address, class, and events together. Remember that controller Pod namespaces and labels come from the CONTROLLER column of kubectl get ingressclass, not a hardcoded ingress-nginx namespace.',
    workedExample: {
      title: 'Check Ingress status, backend endpoints, and controller logs',
      language: 'bash',
      code: [
        'kubectl describe ingress my-ingress',
        'kubectl get endpointslices -l kubernetes.io/service-name=my-service -o yaml',
        'kubectl logs -n traefik -l app.kubernetes.io/name=traefik',
      ].join('\n'),
      takeaway:
        'Test with explicit curl host, path, and scheme instead of browser caches or redirects so every observation isolates one layer.',
    },
    checks: [
      {
        id: 'ckad-5-2-debug-request-path-q1',
        prompt: 'kubectl get ingress shows an empty ADDRESS after you apply a valid manifest. Which question comes first?',
        options: [
          {
            id: 'a',
            label: 'Is an Ingress controller running and matching this IngressClass?',
            correct: true,
            explanation: 'Correct. An empty address means no controller has claimed and published the route yet.',
          },
          {
            id: 'b',
            label: 'Does the backend application return 200 on its /healthz endpoint?',
            correct: false,
            explanation: 'Backend health does not prevent a controller from claiming the Ingress and publishing its address.',
          },
        ],
      },
    ],
    parentAnchor: 'debugging-the-request-path',
    parentSectionTitle: 'Debugging the Request Path',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INGRESS_CONCEPT, ENDPOINT_SLICES],
  },
];

export const CKAD_MODULE_5_2_PACK: DailyPack = {
  id: 'ckad-module-5.2',
  title: 'CKAD Ingress',
  subtitle: 'Six 3–5 minute units on Ingress routing contracts, path matching, TLS Secrets, IngressClass, and request-path debugging.',
  parentModulePath: '/k8s/ckad/part5-networking/module-5.2-ingress/',
  parentModuleTitle: 'Module 5.2: Ingress',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
