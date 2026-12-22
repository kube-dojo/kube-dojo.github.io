---
title: "Part 3: Network Security, Observability & Mock Exam"
sidebar:
  order: 40
  label: "Part 3: Security & Observability"
---
Part 3 covers the last two domains of the CKNE curriculum: **Network Security and Policy** (25% of the exam) and **Observability** (15%). It ends with a timed rehearsal of the whole exam. The earlier parts made traffic arrive. This part decides which traffic may arrive, who can read it on the way, and how you find out what it did.

The exam runs Kubernetes {{exam-version ckne}}. The modules assume the skills from [Part 1](/k8s/ckne/part1-core-service-operations/), above all Services, DNS and the Gateway API. Where an existing KubeDojo lesson already teaches a topic, a module links to it and spends its own time on what the CKNE adds.

## Modules

| # | Module | Competencies | Time | Status |
|---|--------|--------------|------|--------|
| 3.1 | [Network Policies, Gateway TLS, Encryption & Pod AuthN/AuthZ](module-3.1-gateway-tls-encryption-and-pod-authn-authz/) | Securing traffic with network policies; node and Pod level encryption; TLS certificates for the Gateway API; Pod-level authentication and authorization | 60-75 min | Published |
| 3.2 | [Network Observability: Metrics, End-to-End Tracing & Traffic Auditing](module-3.2-network-metrics-tracing-and-traffic-auditing/) | Network health metrics; end-to-end tracing; auditing traffic with logs | 60-75 min | Published |
| 3.3 | CKNE Full Mock Exam | All 22 competencies, timed | - | Unpublished |

Module 3.3 is not published yet. Until it is, use the [study map on the track hub](/k8s/ckne/#study-map) to rehearse by domain.

## Before you start

- [CKA 3.6: Network Policies](/k8s/cka/part3-services-networking/module-3.6-network-policies/) for selectors, default deny and DNS egress.
- [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) for `Gateway`, `HTTPRoute`, `ReferenceGrant` and status conditions.
- [cert-manager](/platform/toolkits/infrastructure-networking/platforms/module-7.3-cert-manager/) for issuers and certificates.
- [Istio Security & Troubleshooting](/k8s/ica/module-1.3-istio-security-troubleshooting/) for sidecars, mTLS and authorization policies.
- [PromQL Deep Dive](/k8s/pca/module-1.1-promql-deep-dive/) for `rate`, `sum by` and `histogram_quantile`.
- [Istio Observability](/k8s/ica/module-1.4-istio-observability/) for the `Telemetry` resource and its scopes.

The labs of Modules 3.1 and 3.2 run on a local kind cluster and are proved end to end by the repository's lab harness.
