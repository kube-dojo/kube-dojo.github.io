/**
 * Daily Dojo pack: seven units derived from CKS Module 4.5 (Pod-to-Pod Encryption: Cilium & Istio),
 * renewed for Kubernetes 1.37 (#4080). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

const LAB_ID = 'Local kind lab';
const LAB_URL = '/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/#hands-on-exercise';

const NETWORK_POLICIES = {
  title: 'Kubernetes Docs: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};
const CLUSTER_NETWORKING = {
  title: 'Kubernetes Docs: Cluster Networking',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/networking/',
};
const FIELD_SELECTORS = {
  title: 'Kubernetes Docs: Field Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/',
};
const ISTIO_SECURITY = {
  title: 'Istio v1.32 Docs: Security Concepts',
  url: 'https://istio.io/v1.32/docs/concepts/security/',
};
const ISTIO_PEER_AUTH = {
  title: 'Istio v1.32 Docs: PeerAuthentication Reference',
  url: 'https://istio.io/v1.32/docs/reference/config/security/peer_authentication/',
};
const ISTIO_SIDECAR = {
  title: 'Istio v1.32 Docs: Installing the Sidecar',
  url: 'https://istio.io/v1.32/docs/setup/additional-setup/sidecar-injection/',
};
const ISTIO_MIGRATION = {
  title: 'Istio v1.32 Docs: Mutual TLS Migration',
  url: 'https://istio.io/v1.32/docs/tasks/security/authentication/mtls-migration/',
};
const ISTIO_DEST_RULE = {
  title: 'Istio v1.32 Docs: DestinationRule Reference',
  url: 'https://istio.io/v1.32/docs/reference/config/networking/destination-rule/',
};
const ISTIO_DEBUG = {
  title: 'Istio v1.32 Docs: Debugging Envoy and Istiod',
  url: 'https://istio.io/v1.32/docs/ops/diagnostic-tools/proxy-cmd/',
};
const ISTIO_AMBIENT = {
  title: 'Istio v1.32 Docs: Ambient Mode Overview',
  url: 'https://istio.io/v1.32/docs/ambient/overview/',
};
const CILIUM_ENCRYPTION = {
  title: 'Cilium v1.20 Docs: Transparent Encryption Overview',
  url: 'https://docs.cilium.io/en/v1.20/security/network/encryption/',
};
const CILIUM_WIREGUARD = {
  title: 'Cilium v1.20 Docs: WireGuard Transparent Encryption',
  url: 'https://docs.cilium.io/en/v1.20/security/network/encryption-wireguard/',
};
const CILIUM_IPSEC = {
  title: 'Cilium v1.20 Docs: IPsec Transparent Encryption',
  url: 'https://docs.cilium.io/en/v1.20/security/network/encryption-ipsec/',
};
const CILIUM_ENCRYPT_STATUS = {
  title: 'Cilium v1.20 Docs: cilium-dbg encrypt status',
  url: 'https://docs.cilium.io/en/v1.20/cmdref/cilium-dbg_encrypt_status/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cks-4-5-networkpolicy-vs-encryption',
    number: 1,
    title: 'NetworkPolicy Controls Reachability, Never Encryption',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Kubernetes Pod-to-Pod traffic travels in plaintext by default, even when external Ingress TLS and kube-apiserver HTTPS are configured. A common CKS trap is assuming a strict NetworkPolicy encrypts traffic: NetworkPolicy operates strictly at OSI Layers 3 and 4 (IP, protocol, port) and explicitly provides no TLS or encryption. Pair NetworkPolicy for segmentation with a transport-encryption layer—Istio mTLS (service mesh) or Cilium transparent encryption (CNI kernel WireGuard or IPsec)—for confidentiality and integrity in transit.',
    workedExample: {
      title: 'Separate L3/L4 segmentation from in-transit encryption',
      language: 'text',
      code: [
        'NetworkPolicy          -> Allow/deny L3/L4 sockets (NO TLS, NO encryption)',
        'Cilium WireGuard/IPsec -> Kernel-level transparent cross-node packet encryption',
        'Istio mTLS             -> Proxy-to-proxy TLS + SPIFFE workload identity (incl. same-node)',
      ].join('\n'),
      takeaway:
        'Blocking unauthorized Pods with NetworkPolicy shrinks the blast radius, but allowed HTTP packets still cross node links in cleartext without CNI or mesh encryption.',
    },
    checks: [
      {
        id: 'cks-4-5-networkpolicy-vs-encryption-q1',
        prompt: 'You apply a default-deny NetworkPolicy in namespace billing and allow only app: checkout on TCP 8080. Does this encrypt Pod-to-Pod traffic to billing?',
        options: [
          {
            id: 'a',
            label: 'No; NetworkPolicy only filters L3/L4 reachability and provides no TLS or packet encryption.',
            correct: true,
            explanation: 'Correct. Add Istio mTLS or Cilium WireGuard/IPsec to encrypt allowed traffic on the wire.',
          },
          {
            id: 'b',
            label: 'Yes; once ingress is isolated, the CNI automatically wraps allowed TCP flows in TLS.',
            correct: false,
            explanation: 'NetworkPolicy isolation never enables encryption automatically.',
          },
        ],
      },
    ],
    parentAnchor: 'why-this-module-matters',
    parentSectionTitle: 'Why This Module Matters',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NETWORK_POLICIES, CLUSTER_NETWORKING],
  },
  {
    id: 'cks-4-5-istio-sidecar-spiffe-mtls',
    number: 2,
    title: 'Istio Sidecar mTLS, SPIFFE Identity, and Ambient Mode',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'In Istio sidecar mode, an Envoy proxy intercepts outbound (:15001) and inbound (:15006) traffic while the Istio agent obtains short-lived X.509 certificates from istiod CA carrying the workload\'s SPIFFE ID (spiffe://cluster.local/ns/<ns>/sa/<sa>) over SDS. Both sidecars complete an mTLS handshake (TLS 1.2+ AEAD) and check secure naming to confirm the server certificate\'s ServiceAccount is authorized for that Service. Because each Pod terminates mTLS in its own proxy, even same-node Pod-to-Pod traffic is encrypted. In ambient mode, per-node ztunnel handles L4 mTLS over HBONE without sidecars.',
    workedExample: {
      title: 'Follow an Istio sidecar mTLS connection',
      language: 'text',
      code: [
        'App A --(localhost)--> Envoy A (:15001)',
        '  <== mTLS (TLS 1.2+ + SPIFFE X.509 + Secure Naming) ==>',
        'Envoy B (:15006) --(localhost)--> App B',
      ].join('\n'),
      takeaway:
        'Sidecar mTLS encrypts traffic transparently without application code changes and authenticates each peer\'s Kubernetes ServiceAccount.',
    },
    checks: [
      {
        id: 'cks-4-5-istio-sidecar-spiffe-mtls-q1',
        prompt: 'What does Istio\'s secure naming check prevent during the mTLS handshake?',
        options: [
          {
            id: 'a',
            label: 'A compromised Pod with a valid mesh certificate for another ServiceAccount impersonating the target Service.',
            correct: true,
            explanation: 'Correct. Client Envoy verifies that the server certificate\'s SPIFFE ServiceAccount identity is authorized to run the target Service.',
          },
          {
            id: 'b',
            label: 'Pods on the same node from using Envoy sidecars.',
            correct: false,
            explanation: 'Same-node meshed Pods still communicate through their sidecars with mTLS.',
          },
        ],
      },
    ],
    parentAnchor: 'how-sidecar-mode-establishes-mtls',
    parentSectionTitle: 'How Sidecar Mode Establishes mTLS',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ISTIO_SECURITY, ISTIO_AMBIENT],
  },
  {
    id: 'cks-4-5-istio-injection-peerauth',
    number: 3,
    title: 'Sidecar Injection, PeerAuthentication Precedence, and Conflicts',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Labeling a namespace istio-injection=enabled acts only at Pod creation time—roll existing Deployments and verify 2/2 READY before enforcing mTLS. PeerAuthentication (security.istio.io/v1) sets server-side mTLS with narrowest-scope-wins precedence: Workload > Namespace > Mesh (istio-system). Watch three traps: root-namespace policies in istio-system silently ignore spec.selector; portLevelMtls requires spec.selector and matches the container port (not the Service port); and a legacy DestinationRule with tls.mode: DISABLE forces meshed clients to send plaintext to a STRICT server.',
    workedExample: {
      title: 'Roll workloads into the mesh and enforce namespace STRICT mTLS',
      language: 'bash',
      code: [
        'kubectl label namespace payments istio-injection=enabled --overwrite',
        'kubectl rollout restart deployment -n payments',
        'kubectl get pods -n payments            # verify 2/2 READY',
        'kubectl get destinationrule,peerauthentication -A',
      ].join('\n'),
      takeaway:
        'Leaving PERMISSIVE mode in place lets unmeshed Pods send plaintext with no authentication or authorization checks by default—migrate callers first, then switch to STRICT.',
    },
    checks: [
      {
        id: 'cks-4-5-istio-injection-peerauth-q1',
        prompt: 'You label namespace payments istio-injection=enabled and apply namespace PeerAuthentication mode: STRICT, yet an unmeshed Pod still gets HTTP 200 from api.payments. What is the first thing to check?',
        options: [
          {
            id: 'a',
            label: 'Whether the existing Pods in payments are still 1/1 READY without an istio-proxy sidecar and need a rollout restart.',
            correct: true,
            explanation: 'Correct. Automatic sidecar injection runs at Pod creation time, so pre-existing 1/1 Pods do not enforce PeerAuthentication.',
          },
          {
            id: 'b',
            label: 'Whether spec.selector was added to a mesh-wide PeerAuthentication in istio-system.',
            correct: false,
            explanation: 'Root-namespace PeerAuthentication policies in istio-system ignore workload selectors.',
          },
        ],
      },
      {
        id: 'cks-4-5-istio-injection-peerauth-q2',
        prompt: 'After switching orders to STRICT, a meshed 2/2 client fails when calling orders-api. What conflicting resource often causes this?',
        options: [
          {
            id: 'a',
            label: 'A DestinationRule setting trafficPolicy.tls.mode: DISABLE for orders-api, forcing the client sidecar to send plaintext.',
            correct: true,
            explanation: 'Correct. DestinationRule controls client TLS; remove the DISABLE override or set ISTIO_MUTUAL.',
          },
          {
            id: 'b',
            label: 'A PeerAuthentication with mode: UNSET on the client workload.',
            correct: false,
            explanation: 'PeerAuthentication governs incoming server-side traffic, not client outbound TLS.',
          },
        ],
      },
    ],
    parentAnchor: 'enabling-sidecar-injection',
    parentSectionTitle: 'Enabling Sidecar Injection',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ISTIO_SIDECAR, ISTIO_PEER_AUTH, ISTIO_DEST_RULE],
  },
  {
    id: 'cks-4-5-istio-verify-mtls',
    number: 4,
    title: 'Prove Istio STRICT mTLS Behaviorally and with istioctl',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Never assume mTLS is active because kubectl apply succeeded. Establish a PERMISSIVE baseline where both a meshed (2/2) and an unmeshed (1/1) client return 200, apply STRICT, and re-run both: the meshed client must keep returning 200 while the unmeshed plaintext request must fail (for example, connection reset by peer / curl exit 56). Corroborate with istioctl proxy-status (SYNCED), istioctl proxy-config secret (workload cert + ROOTCA), istioctl analyze, and—on controlled echo fixtures behind a trusted sidecar—the X-Forwarded-Client-Cert header (never trust XFCC alone without a sanitizing proxy).',
    workedExample: {
      title: 'Verify STRICT enforcement and inspect Envoy xDS/certificates',
      language: 'bash',
      code: [
        'istioctl proxy-status',
        'istioctl proxy-config secret deployment/billing.payments',
        'istioctl analyze -n payments',
        'kubectl exec -n legacy deploy/client -c curl -- curl -sS http://billing.payments',
      ].join('\n'),
      takeaway:
        'Running both a positive meshed check and a negative unmeshed check proves STRICT rejects plaintext without breaking legitimate mesh traffic.',
    },
    checks: [
      {
        id: 'cks-4-5-istio-verify-mtls-q1',
        prompt: 'Why is observing an X-Forwarded-Client-Cert header at an arbitrary backend not standalone proof of mTLS?',
        options: [
          {
            id: 'a',
            label: 'An unencrypted client can forge the HTTP header unless a trusted sanitizing proxy (like a STRICT sidecar) controls it.',
            correct: true,
            explanation: 'Correct. Use XFCC only as corroborating evidence alongside STRICT plaintext rejection and proxy/wire checks.',
          },
          {
            id: 'b',
            label: 'Because Istio only injects X-Forwarded-Client-Cert when PeerAuthentication is set to DISABLE.',
            correct: false,
            explanation: 'Istio sidecars inject XFCC when terminating mTLS on HTTP traffic.',
          },
        ],
      },
    ],
    parentAnchor: 'verifying-istio-mtls-is-really-active',
    parentSectionTitle: 'Verifying Istio mTLS Is Really Active',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ISTIO_MIGRATION, ISTIO_DEBUG],
  },
  {
    id: 'cks-4-5-cilium-wireguard-invariants',
    number: 5,
    title: 'Cilium WireGuard: Auto Keys, Same-Node Scope, and Strict Mode',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Cilium WireGuard automates key management: each cilium-agent generates a key-pair, creates cilium_wg0 on UDP port 51871 (must be open between nodes), and publishes its public key in the CiliumNode network.cilium.io/wg-pub-key annotation. Two invariants matter on CKS: same-node Pod-to-Pod traffic is intentionally NOT encrypted, and initial packets to an undiscovered remote Pod IP can leak unless mitigated with Cilium egress policy or strictMode (egress strictMode covers IPv4 pod CIDR only; ingress strictMode is WireGuard-only and drops cleartext at the receiver). Opt-in beta nodeEncryption auto-exempts control-plane nodes to prevent reboot key-update deadlock.',
    workedExample: {
      title: 'Enable Cilium WireGuard encryption via Helm',
      language: 'bash',
      code: [
        'helm upgrade --install cilium cilium/cilium --version 1.20.5 \\',
        '  --namespace kube-system \\',
        '  --set encryption.enabled=true \\',
        '  --set encryption.type=wireguard',
      ].join('\n'),
      takeaway:
        'Never clear node-encryption-opt-out-labels on control-plane nodes—a rebooted worker with a fresh WireGuard key must reach kube-apiserver to publish its new public key.',
    },
    checks: [
      {
        id: 'cks-4-5-cilium-wireguard-invariants-q1',
        prompt: 'A tcpdump capture on worker-2 shows plaintext HTTP between two Pods both scheduled on worker-2 in a Cilium WireGuard cluster. Is WireGuard broken?',
        options: [
          {
            id: 'a',
            label: 'No; Cilium intentionally skips same-node Pod-to-Pod encryption. Test across two different nodes, or layer Istio mTLS if same-node encryption is required.',
            correct: true,
            explanation: 'Correct. Both Cilium WireGuard and IPsec encrypt cross-node Pod traffic only by design.',
          },
          {
            id: 'b',
            label: 'Yes; WireGuard encrypts every Pod-to-Pod flow including co-located Pods unless strictMode is disabled.',
            correct: false,
            explanation: 'Same-node traffic never enters cilium_wg0 by design in Cilium.',
          },
        ],
      },
    ],
    parentAnchor: 'cilium-wireguard-transparent-encryption',
    parentSectionTitle: 'Cilium WireGuard Transparent Encryption',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CILIUM_ENCRYPTION, CILIUM_WIREGUARD],
  },
  {
    id: 'cks-4-5-cilium-ipsec-keys-rotation',
    number: 6,
    title: 'Cilium IPsec: Per-Tunnel Keys (+) and Safe Rotation',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Cilium IPsec uses Linux kernel XFRM/ESP (default when encryption.enabled=true omits a type) and requires a cilium-ipsec-keys Secret in Cilium\'s namespace (kube-system). Always append "+" to the numeric KEYID (e.g., 3+ rfc4106(gcm(aes)) <hex> 128) so Cilium derives per-tunnel keys—legacy global keys were deprecated in v1.16 (GHSA-pwqm-x5x6-5586). Rotate keys by incrementing KEYID monotonically (1–15, wrapping 15->1) without changing the key in place (which triggers XfrmInStateProtoError drops). IPsec does not support CNI chaining or Host Policies, and expects 2 Keys in use per remote node per IP family (up to 4 during rotation).',
    workedExample: {
      title: 'Create a per-tunnel Cilium IPsec key Secret in kube-system',
      language: 'bash',
      code: [
        'kubectl create -n kube-system secret generic cilium-ipsec-keys \\',
        '  --from-literal=keys="3+ rfc4106(gcm(aes)) $(dd if=/dev/urandom count=20 bs=1 2>/dev/null | xxd -p -c 64) 128"',
      ].join('\n'),
      takeaway:
        'Never rotate IPsec keys during a Cilium upgrade or downgrade, and always place cilium-ipsec-keys in kube-system.',
    },
    checks: [
      {
        id: 'cks-4-5-cilium-ipsec-keys-rotation-q1',
        prompt: 'Why must Cilium IPsec key IDs carry the "+" suffix (e.g., 3+), and what breaks if you replace key bytes without incrementing the key ID?',
        options: [
          {
            id: 'a',
            label: '"+" enables per-tunnel derived keys (replacing deprecated global keys), and reusing the same KEYID triggers XfrmInStateProtoError drops.',
            correct: true,
            explanation: 'Correct. Increment KEYID monotonically (1–15) while keeping "+" so old and new keys coexist cleanly during rollout.',
          },
          {
            id: 'b',
            label: '"+" enables WireGuard fallback, and reusing KEYID automatically flushes old XFRM states without drops.',
            correct: false,
            explanation: '"+" controls IPsec per-tunnel key derivation, and replacing a key under the same KEYID causes SPI/key mismatches.',
          },
        ],
      },
    ],
    parentAnchor: 'cilium-ipsec-transparent-encryption',
    parentSectionTitle: 'Cilium IPsec Transparent Encryption',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CILIUM_IPSEC],
  },
  {
    id: 'cks-4-5-verify-cilium-and-choose',
    number: 7,
    title: 'Verify Cilium Peers vs. Handshakes and Pick the Right Layer',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Inspect Cilium encryption per node by selecting the agent Pod with --field-selector spec.nodeName=<node> (not an arbitrary ds/cilium Pod) and running cilium-dbg encrypt status. Number of peers equals (cluster nodes - 1) configured peers: 0 peers indicates a CiliumNode wg-pub-key registration problem, whereas a firewall blocking UDP 51871 breaks handshakes even when peers are registered—verify last-handshake-time via cilium-dbg debuginfo and correlate cilium_wg0 (decoding VXLAN UDP 8472 in tunnel mode, or Pod IPs in native mode) with underlay UDP 51871 captures. Choose Cilium for low-overhead cross-node encryption and Istio for SPIFFE identity and same-node mTLS.',
    workedExample: {
      title: 'Check a specific node\'s Cilium agent encryption state',
      language: 'bash',
      code: [
        'CILIUM_POD=$(kubectl -n kube-system get pod -l k8s-app=cilium \\',
        '  --field-selector spec.nodeName=worker-1 -o jsonpath=\'{.items[0].metadata.name}\')',
        'kubectl -n kube-system exec "$CILIUM_POD" -- cilium-dbg encrypt status',
        'kubectl -n kube-system exec "$CILIUM_POD" -- cilium-dbg debuginfo --output json | jq .encryption',
      ].join('\n'),
      takeaway:
        'Configured peers alone do not prove live packet encryption—correlate cross-node test traffic on cilium_wg0 and underlay UDP 51871 (or ESP for IPsec).',
    },
    checks: [
      {
        id: 'cks-4-5-verify-cilium-and-choose-q1',
        prompt: 'On a 4-node WireGuard cluster, cilium-dbg encrypt status on worker-1 prints "Interface: cilium_wg0" and "Number of peers: 0". What problem class does that signal first?',
        options: [
          {
            id: 'a',
            label: 'Peer registration/discovery—check CiliumNode network.cilium.io/wg-pub-key annotations and whether other agents restarted with WireGuard enabled.',
            correct: true,
            explanation: 'Correct. Number of peers counts configured peers (expect N-1 = 3); a UDP 51871 firewall blocks handshakes even when peers are registered.',
          },
          {
            id: 'b',
            label: 'All 3 remote peers completed handshakes and were removed from the pending list.',
            correct: false,
            explanation: 'Configured remote nodes remain listed in Number of peers (3 on a 4-node cluster).',
          },
        ],
      },
    ],
    parentAnchor: 'comparison-and-decision-framework-istio-vs-cilium-vs-networkpolicy',
    parentSectionTitle: 'Comparison and Decision Framework: Istio vs Cilium vs NetworkPolicy',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CILIUM_ENCRYPT_STATUS, CILIUM_WIREGUARD, FIELD_SELECTORS],
  },
];

export const CKS_MODULE_4_5_PACK: DailyPack = {
  id: 'cks-module-4.5',
  title: 'CKS Pod-to-Pod Encryption',
  subtitle: 'Seven 3–5 minute units on NetworkPolicy boundaries, Istio mTLS and PeerAuthentication, Cilium WireGuard and IPsec, and wire-level verification.',
  parentModulePath: '/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/',
  parentModuleTitle: 'Module 4.5: Pod-to-Pod Encryption (Cilium & Istio)',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
