/**
 * Daily Dojo packs that were published and are withdrawn (docs/daily-dojo/pack-spec.md, rule G2).
 * Each record is copied from the deleted pack file, which stays in Git history. /daily/<id>/ serves a
 * notice that links the lesson, and the hub answers an old /daily/#<id> link with the same notice, so
 * no published Daily Dojo URL returns 404. A rebuilt pack keeps its id and leaves this list in the same
 * change that registers it in registry.ts; an id is never both registered and withdrawn.
 */
import type { DailyWithdrawnPack } from './types';

export const DAILY_WITHDRAWN_PACKS: readonly DailyWithdrawnPack[] = [
  { id: 'cka-module-1.1', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.1-control-plane/' },
  { id: 'cka-module-1.2', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.2-extension-interfaces/' },
  { id: 'cka-module-1.3', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.3-helm/' },
  { id: 'cka-module-1.4', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.4-kustomize/' },
  { id: 'cka-module-1.5', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.5-crds-operators/' },
  { id: 'cka-module-1.6', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.6-rbac/' },
  { id: 'cka-module-1.7', parentModulePath: '/k8s/cka/part1-cluster-architecture/module-1.7-kubeadm/' },
  { id: 'cka-module-2.3', parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.3-daemonsets-statefulsets/' },
  { id: 'cka-module-2.4', parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.4-jobs-cronjobs/' },
  { id: 'cka-module-2.5', parentModulePath: '/k8s/cka/part2-workloads-scheduling/module-2.5-resource-management/' },
  { id: 'cka-module-3.1', parentModulePath: '/k8s/cka/part3-services-networking/module-3.1-services/' },
  { id: 'cka-module-3.2', parentModulePath: '/k8s/cka/part3-services-networking/module-3.2-endpoints/' },
  { id: 'cka-module-3.3', parentModulePath: '/k8s/cka/part3-services-networking/module-3.3-dns/' },
  { id: 'cka-module-3.4', parentModulePath: '/k8s/cka/part3-services-networking/module-3.4-ingress/' },
  { id: 'cka-module-3.5', parentModulePath: '/k8s/cka/part3-services-networking/module-3.5-gateway-api/' },
  { id: 'cka-module-3.6', parentModulePath: '/k8s/cka/part3-services-networking/module-3.6-network-policies/' },
  { id: 'cka-module-3.7', parentModulePath: '/k8s/cka/part3-services-networking/module-3.7-cni/' },
  { id: 'cka-module-3.8', parentModulePath: '/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/' },
  { id: 'cka-module-5.1', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.1-methodology/' },
  { id: 'cka-module-5.2', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.2-application-failures/' },
  { id: 'cka-module-5.3', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.3-control-plane/' },
  { id: 'cka-module-5.4', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.4-worker-nodes/' },
  { id: 'cka-module-5.5', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.5-networking/' },
  { id: 'cka-module-5.6', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.6-services/' },
  { id: 'cka-module-5.7', parentModulePath: '/k8s/cka/part5-troubleshooting/module-5.7-logging-monitoring/' },
  { id: 'ckad-module-2.5', parentModulePath: '/k8s/ckad/part2-deployment/module-2.5-workload-resources/' },
  { id: 'ckad-module-4.1', parentModulePath: '/k8s/ckad/part4-environment/module-4.1-configmaps/' },
  { id: 'ckad-module-4.2', parentModulePath: '/k8s/ckad/part4-environment/module-4.2-secrets/' },
  { id: 'ckad-module-4.3', parentModulePath: '/k8s/ckad/part4-environment/module-4.3-resources/' },
  { id: 'ckad-module-4.4', parentModulePath: '/k8s/ckad/part4-environment/module-4.4-securitycontext/' },
  { id: 'ckad-module-4.5', parentModulePath: '/k8s/ckad/part4-environment/module-4.5-serviceaccounts/' },
  { id: 'ckad-module-4.6', parentModulePath: '/k8s/ckad/part4-environment/module-4.6-crds/' },
  { id: 'ckad-module-4.7', parentModulePath: '/k8s/ckad/part4-environment/module-4.7-auth-and-admission/' },
  { id: 'ckad-module-5.2', parentModulePath: '/k8s/ckad/part5-networking/module-5.2-ingress/' },
  { id: 'cks-module-1.3', parentModulePath: '/k8s/cks/part1-cluster-setup/module-1.3-ingress-security/' },
  { id: 'cks-module-2.4', parentModulePath: '/k8s/cks/part2-cluster-hardening/module-2.4-kubernetes-upgrades/' },
  { id: 'cks-module-4.5', parentModulePath: '/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/' },
  { id: 'cks-module-5.4', parentModulePath: '/k8s/cks/part5-supply-chain-security/module-5.4-admission-controllers/' },
  { id: 'git-deep-dive-interactive-rebasing', parentModulePath: '/prerequisites/git-deep-dive/module-3-interactive-rebasing/' },
  { id: 'git-deep-dive-undo-recovery', parentModulePath: '/prerequisites/git-deep-dive/module-4-undo-recovery/' },
  { id: 'kubernetes-basics-module-1.5', parentModulePath: '/prerequisites/kubernetes-basics/module-1.5-services/' },
  { id: 'philosophy-why-kubernetes-won', parentModulePath: '/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/' },
];
