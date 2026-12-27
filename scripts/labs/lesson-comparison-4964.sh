#!/usr/bin/env bash
# Measurement for #4964 on a disposable GitHub runner. Never run on a learner cluster.
set -euo pipefail
case "${1:?expected ckad or cks}" in
  ckad)
    page=src/content/docs/k8s/ckad/part1-design-build/module-1.1-container-images.md
    digest=c0578882a17e85bfd8fa706569c084c11a26096a39494c0aa9b03e429d294ccb
    expected=38 ;;
  cks)
    page=src/content/docs/k8s/cks/part1-cluster-setup/module-1.1-network-policies.md
    digest=3be2d544b7d7335b0325645b778ea6547349d5fd35f74ecc0d15b3c570180cf9
    expected=20 ;;
  *) exit 2 ;;
esac
printf '%s  %s\n' "$digest" "$page" | sha256sum --check --strict
work=$(mktemp -d "${RUNNER_TEMP:?}/sample-$1.XXXXXXXX")
# Retain line numbers, here-documents, pipelines and shell operators. Apply
# standalone solution manifests at the point where the learner sees them.
awk '
  /^## / { lab = ($0 == "## Hands-On Exercise") }
  lab && /^\x60\x60\x60$/ {
    if (mode == "yaml") { print "END_MANIFEST"; mode=""; next }
    mode=""
  }
  lab && /^\x60\x60\x60bash$/ { mode="bash"; print ""; next }
  lab && /^\x60\x60\x60yaml$/ {
    mode="yaml"; print "kubectl apply -f - <<\x27END_MANIFEST\x27"; next
  }
  { print (lab && mode ? $0 : "") }
' "$page" > "$work/steps.sh"
bash -n "$work/steps.sh"
[[ $(grep -Ec '^(kubectl |cat <<)' "$work/steps.sh") == "$expected" ]]
if [[ ${2:-} == --check ]]; then exit 0; fi
[[ ${GITHUB_ACTIONS:-} == true && ${GITHUB_HEAD_REF:-} == codex/cto-kdsample1-lab ]]
export KUBECONFIG="$work/config"
name="sample-$1"
trap 'kind delete cluster --name "$name" --kubeconfig "$KUBECONFIG"' EXIT
kind create cluster --name "$name" --wait 120s --kubeconfig "$KUBECONFIG" \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
kubectl version
kubectl wait --for=condition=Ready pod -n kube-system -l k8s-app=kube-dns --timeout=120s
# Record the real exit status even when a lesson pipes output or handles failure.
kubectl() {
  local rc=0
  command kubectl "$@" || rc=$?
  printf '\nL%s kubectl %s exit=%d seconds=%d\n' "${BASH_LINENO[0]}" "$1" "$rc" "$SECONDS" | tee -a "$work/results" >&2
  return "$rc"
}
# Some connections are expected to fail. Observe every command through cleanup.
export work
export -f kubectl
SECONDS=0
bash -o pipefail "$work/steps.sh"
count=$(grep -c '^L' "$work/results")
printf '%s observed %d/%d calls in %d seconds\n' "$1" "$count" "$expected" "$SECONDS"
[[ $count == "$expected" ]]
