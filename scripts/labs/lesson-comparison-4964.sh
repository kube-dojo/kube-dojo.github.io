#!/usr/bin/env bash
# Held CI observation for #4964. No access to an existing cluster.
set -euo pipefail
page=src/content/docs/k8s/cks/part1-cluster-setup/module-1.1-network-policies.md
digest=b33e264315b1f9c86499aa4d0230555d838cbba2c66240bb366b81dee1ac6810
printf '%s  %s\n' "$digest" "$page" | sha256sum --check --strict
work=$(mktemp -d "$TMPDIR/cks.XXXXXXXX")
# Retain the page's Bash verbatim, wrapping just the calls for exit/output checks.
awk -v dir="$work" '
  /^\x60\x60\x60yaml$/ {yaml=1; next}
  /^\x60\x60\x60bash$/ {shell=1; next}
  /^\x60\x60\x60$/ {yaml=shell=0; next}
  yaml && /^apiVersion:/ {out="policy-" ++count}
  yaml && /^ingress:/ && fragment {out="peer-" ++peer; fragment=0}
  yaml && /^# (AND|OR):/ {fragment=1}
  yaml && /^encryption:/ {out="values"}
  yaml && /^---$/ {next}
  yaml && !/^#/ {print > (dir "/" out)}
  shell && /^probe / {print "observe " NR " " $0; next}
  shell {print}
  END {if (count!=13 || peer!=2) exit 2}
' "$page" > "$work/steps.sh"
bash -n "$work/steps.sh"
[[ $(grep -c '^observe ' "$work/steps.sh") == 15 ]]
[[ $(grep -c '^kind: NetworkPolicy' "$work/steps.sh") == 5 ]]
check_backend() {
  jq -e --arg name "$1" '[.items[].endpoints[] | [.targetRef.name,.conditions.ready]] == [[$name,true]]'
}
if [[ ${1:-} == --check ]]; then
  for f in "$work"/policy-* "$work"/peer-* "$work"/values; do head -1 "$f"; done
  exit 0
fi
[[ ${GITHUB_ACTIONS:-} == true && ${GITHUB_HEAD_REF:-} == codex/cto-kdfix-cks1-lab ]]
export KUBECONFIG="$work/config"
name=cks-4964
cleanup() {
  kind delete cluster --name "$name" --kubeconfig "$KUBECONFIG" || exit 1
  clusters=$(kind get clusters) || exit 1
  if grep -Fxq "$name" <<< "$clusters"; then exit 1; fi
  echo 'Confirmed cluster removed'
}
trap cleanup EXIT
kind create cluster --name "$name" --kubeconfig "$KUBECONFIG" --wait 120s \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
kubectl version
kubectl wait --for=condition=Ready pod -n kube-system -l k8s-app=kube-dns --timeout=120s
for ns in production secure app; do kubectl create namespace "$ns"; done
for file in "$work"/policy-*; do kubectl apply -f "$file"; done
for peer in 1 2; do
  {
    echo 'apiVersion: networking.k8s.io/v1'
    echo 'kind: NetworkPolicy'
    echo "metadata: {name: peer-$peer, namespace: secure}"
    echo 'spec:'
    echo '  podSelector: {}'
    sed 's/^/  /' "$work/peer-$peer"
  } | kubectl apply -f -
done
# This is a Helm value example, not a second network plugin to install.
curl -fsSL https://helm.cilium.io/cilium-1.20.6.tgz -o "$work/chart.tgz"
echo "f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a  $work/chart.tgz" | sha256sum -c -
helm template cilium "$work/chart.tgz" --namespace kube-system --kube-version 1.37.0 -f "$work/values" |
  grep -E 'enable-wireguard: "true"'
observe() {
  local line=$1 rc output deadline=$((SECONDS+30))
  shift
  if [[ $line == 697 ]]; then
    for svc in api db; do
      kubectl get endpointslices -n exercise -l "kubernetes.io/service-name=$svc" -o json | check_backend "$svc"
    done
  fi
  while :; do
    rc=0
    output=$("$@" 2>&1) || rc=$?
    printf 'L%s %s exit=%d\n%s\n' "$line" "$*" "$rc" "$output"
    case "$line" in
      731|732|772|811|843|886)
        if [[ $rc == 28 && $output == *Trying* && $output == *'curl: (28)'* && $output != *Connected* ]]; then return 0; fi
        [[ $rc == 0 ]] || return 1 ;;
      697|698|699|700|771|809|810|842|885)
        if [[ $rc == 0 && $output == *'HTTP 200'* ]]; then return 0; fi
        [[ $rc == 28 || $rc == 7 ]] || return 1 ;;
      *) return 2 ;;
    esac
    (( SECONDS < deadline )) || return 1
    sleep 1
  done
}
set -x
source "$work/steps.sh"
set +x
echo '13 policies, 2 peer fragments, 1 Helm rendering, 5 exercise applies and 15 probes verified'
