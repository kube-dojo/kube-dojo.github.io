#!/usr/bin/env bash
# Lab pilot runner: CKA Module 5.1 hands-on exercise, Setup through Task 5
# and Cleanup, on a fresh kind cluster.
#
# Usage: scripts/labs/cka-5.1-methodology.sh [--check-only] WORK_DIR
#
# The runner extracts the module's own Bash blocks at run time
# (extract_lab_blocks.py) and sources them in ONE Bash session, as the module
# tells a learner to run them. It keeps no copy of the lab commands. After
# each step it asserts the result the module states for that step; every
# assertion carries the module sentence it comes from and the expected value
# must appear inside that sentence. The drift check (all of --check-only)
# fails before any cluster exists when a sentence, the block layout or the
# pinned node image no longer matches the module.
#
# Environment:
#   LAB_PILOT_BREAK      "none" (the default when unset or empty) or
#                        "task4-selector-typo": the negative control rewrites
#                        one learner command, Task 4's selector patch, to the
#                        typo app=broken-ap before it runs. Any other value is
#                        refused with exit 2.
#   GITHUB_STEP_SUMMARY  optional; the result tables are appended to it.
#
# Exit status: 0 every assertion passed and Cleanup proved its result;
# 1 a lab step or Cleanup assertion failed; 2 the module drifted from what
# this runner expects, a tool is missing or the input is invalid.
#
# No `set -e`/`set -u`: the module's blocks run in a plain Bash session, the
# way a learner runs them, so every status here is checked explicitly.
# Assertions take the status of the [[ ]] test right before them:
# shellcheck disable=SC2319

LAB_ID=cka-5.1-methodology
ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd) || exit 2
MODULE_REL=src/content/docs/k8s/cka/part5-troubleshooting/module-5.1-methodology.md
MODULE=$ROOT/$MODULE_REL
PINS=$ROOT/docs/pins/kubernetes.yaml

CHECK_ONLY=false
if [[ ${1:-} == --check-only ]]; then CHECK_ONLY=true; shift; fi
if [[ $# -ne 1 || -z $1 ]]; then
  echo "usage: $0 [--check-only] WORK_DIR" >&2; exit 2
fi
WORK=$1
BREAK=${LAB_PILOT_BREAK:-none}
case $BREAK in
  none|task4-selector-typo) ;;
  *) echo "LAB_PILOT_BREAK='$BREAK' is not one of: none, task4-selector-typo" >&2; exit 2 ;;
esac
for tool in python3 grep sed awk; do
  command -v "$tool" >/dev/null || { echo "required tool '$tool' not found" >&2; exit 2; }
done
mkdir -p -- "$WORK" || exit 2
BLOCKS=$WORK/blocks LOGS=$WORK/logs
rm -rf -- "$BLOCKS" "$LOGS" && mkdir -p -- "$BLOCKS" "$LOGS" || exit 2

# ---------------------------------------------------------------------------
# Layout the runner expects: "section|block number" for every bash block of
# the Hands-On Exercise, in order. Task 6 is extracted but not run (outside
# the pilot's approved scope).
EXPECTED_LAYOUT=(
  "Setup|1" "Setup|2"
  "Task 1: Observe the Current State|1" "Task 1: Observe the Current State|2"
  "Task 2: Isolate the First Failing Layer|1" "Task 2: Isolate the First Failing Layer|2"
  "Task 3: Repair the Confirmed Startup Blockers|1" "Task 3: Repair the Confirmed Startup Blockers|2"
  "Task 4: Validate the Service Path|1" "Task 4: Validate the Service Path|2" "Task 4: Validate the Service Path|3"
  "Task 5: Diagnose a Repeated Container Exit|1" "Task 5: Diagnose a Repeated Container Exit|2" "Task 5: Diagnose a Repeated Container Exit|3"
  "Task 6: Diagnose a Pending Pod|1" "Task 6: Diagnose a Pending Pod|2" "Task 6: Diagnose a Pending Pod|3"
  "Cleanup|1"
)
NEGATIVE_FROM='{"selector":{"app":"broken-app"}}'
NEGATIVE_TO='{"selector":{"app":"broken-ap"}}'

# ---------------------------------------------------------------------------
# Assertions: id, step, module sentence ("-" = harness check with no module
# sentence), expected value (must occur inside the sentence, "-" = none).
declare -a ORDER=()
declare -A STEP QUOTE VAL LINE RESULT OBS
def() {
  ORDER+=("$1"); STEP[$1]=$2; QUOTE[$1]=$3; VAL[$1]=$4; RESULT[$1]=NOT-RUN; OBS[$1]=""
}
def P-1 Preflight "kind v0.33.0" "v0.33.0"
def P-2 Preflight "recorded in \`docs/pins/kubernetes.yaml\`" "-"
def S-1 Setup "the block printed the \`LAB_DIR=...\` and \`LAB_CLUSTER=...\` lines" "-"
def S-2 Setup "kind reported the cluster ready" "-"
def S-3 Setup "\`namespace/troubleshoot created\` appeared" "namespace/troubleshoot created"
def S-4 Setup "\`lab version\` shows a server version of \`v1.37.0\`" "v1.37.0"
def S-5 Setup "creates the cluster from the \`kindest/node:v1.37.0\` image pinned by digest" "kindest/node:v1.37.0"
def S-6 Setup "-" "-"
def T1-1 "Task 1" "Confirmed whether pods were created by the deployment." "-"
def T1-2 "Task 1" "Confirmed whether the pods reached \`Running\` and \`Ready\`." "-"
def T1-3 "Task 1" "Confirmed whether the service has endpoints." "-"
def T1-4 "Task 1" "Identified the most recent warning Events without changing any object." "-"
def T2-1 "Task 2" "the Deployment uses \`nginx:latestt\`" "nginx:latestt"
def T2-2 "Task 2" "Recorded the observed mount symptom and its relation to the missing \`nginx-config\`, or noted that the observation is still pending." "nginx-config"
def T3-1 "Task 3" "lab set image deployment/broken-app app=nginx:1.27" "nginx:1.27"
def T3-2 "Task 3" "Created the missing ConfigMap in the same namespace as the pod." "-"
def T3-3 "Task 3" "Confirmed the deployment pods are \`Running\` and ready before moving to service validation." "-"
def T4-1 "Task 4" "the Service selects \`app: broken-api\` instead of \`app: broken-app\`" "broken-api"
def T4-2 "Task 4" "Patched the service selector to \`app: broken-app\`." "broken-app"
def T4-3 "Task 4" "Confirmed the service has endpoints after the patch, and that their \`Ready\` condition is \`true\`." "true"
def T4-4 "Task 4" "The configured response is \`ok\` from nginx through the Service." "ok"
def T5-1 "Task 5" "Recorded actual Pod/container state and a previous termination with exit code \`1\`" "1"
def T5-2 "Task 5" "echo \"booting\"; sleep 30; echo \"configured failure\"; exit 1" "configured failure"
def T5-3 "Task 5" "Retrieved the last exit code with JSONPath." "-"
def C-1 Cleanup "echo \"Removed kind cluster \$LAB_CLUSTER and \$LAB_DIR.\"" "Removed kind cluster"
def C-2 Cleanup "confirms that kind no longer lists it" "-"
def C-3 Cleanup "only then removes the kubeconfig file and the empty directory" "-"
def C-4 Cleanup "It never touches another kind cluster or your usual kubeconfig." "-"

FAILED_STEP="" STEP_FAILED=0 CUR_STEP=""
declare -a STEP_ERRORS=()

verdict() { # id status(0=pass) observed
  OBS[$1]=$3
  if [[ $2 == 0 ]]; then RESULT[$1]=PASS; else
    RESULT[$1]=FAIL; STEP_FAILED=1
    STEP_ERRORS+=("$1 (${QUOTE[$1]}): observed $3")
  fi
}
record() { RESULT[$1]=RECORDED; OBS[$1]=$2; }
begin_step() { CUR_STEP=$1; STEP_FAILED=0; STEP_ERRORS=(); echo "=== $1"; }
end_step() { # returns 1 and names the step when one of its assertions failed
  (( STEP_FAILED == 0 )) && return 0
  FAILED_STEP=$CUR_STEP
  local e
  for e in "${STEP_ERRORS[@]}"; do
    echo "::error title=Lab step failed: $CUR_STEP::$e"
  done
  return 1
}
# Bounded wait on an observable condition: await SECONDS COMMAND...
# The wait never runs past LAB_DEADLINE, and a probe that succeeds only after
# the deadline does not count.
LAB_DEADLINE=$((SECONDS + 86400))
await() {
  local deadline=$((SECONDS + $1)); shift
  (( deadline > LAB_DEADLINE )) && deadline=$LAB_DEADLINE
  while :; do
    if "$@"; then (( SECONDS <= deadline )); return; fi
    (( SECONDS >= deadline )) && return 1
    sleep 2
  done
}
# Assertion probes: kubectl through the module's lab helper, each request
# bounded so a stuck API call cannot outlast the deadline.
probe() { lab --request-timeout=20s "$@"; }
oneline() { tr '\n' ' ' | sed 's/[[:space:]]\{1,\}/ /g; s/ $//' | cut -c1-400; }

# ---------------------------------------------------------------------------
# Drift check: block layout, assertion sentences, node image pin.
drift=0
drift_fail() { echo "::error title=Lab text drift::$1"; drift=1; }

python3 -I "$ROOT/scripts/labs/extract_lab_blocks.py" "$MODULE" "$BLOCKS" >/dev/null || exit 2
declare -A BLOCK_FILE BLOCK_LINE
i=0
while IFS=$'\t' read -r seq section k name first; do
  if [[ ${EXPECTED_LAYOUT[$i]:-} != "$section|$k" ]]; then
    drift_fail "block $seq is '$section|$k' (module line $first); expected '${EXPECTED_LAYOUT[$i]:-<none>}'"
  fi
  BLOCK_FILE["$section|$k"]=$BLOCKS/$name BLOCK_LINE["$section|$k"]=$first
  i=$((i + 1))
done <"$BLOCKS/index.tsv"
(( i == ${#EXPECTED_LAYOUT[@]} )) || drift_fail "module has $i hands-on bash blocks; expected ${#EXPECTED_LAYOUT[@]}"

hands_on_start=$(grep -n '^## Hands-On Exercise' "$MODULE" | head -n1 | cut -d: -f1)
hands_on_end=$(awk -v s="$hands_on_start" 'NR > s && /^## / { print NR - 1; exit }' "$MODULE")
[[ -n $hands_on_end ]] || hands_on_end=$(wc -l <"$MODULE")
# Preflight P-1 quotes the Setup prose about kind; it lives in the section too.
for id in "${ORDER[@]}"; do
  q=${QUOTE[$id]} v=${VAL[$id]}
  [[ $q == - ]] && { LINE[$id]=-; continue; }
  if [[ $v != - && $q != *"$v"* ]]; then drift_fail "$id: value '$v' is not inside its sentence"; fi
  n=$(grep -nF -- "$q" "$MODULE" | cut -d: -f1 |
      awk -v s="$hands_on_start" -v e="$hands_on_end" '$1 >= s && $1 <= e { print; exit }')
  if [[ -z $n ]]; then drift_fail "$id: sentence not found in the Hands-On Exercise: $q"; LINE[$id]=missing
  else LINE[$id]=$n; fi
done

setup_file=${BLOCK_FILE["Setup|1"]}
module_image=$(grep -o 'kindest/node:[^[:space:]]*' "$setup_file" 2>/dev/null | head -n1)
pinned_image=$(sed -n 's/^  "1\.37": "\(kindest\/node:[^"]*\)"$/\1/p' "$PINS")
if [[ -z $module_image || $module_image != "$pinned_image" ]]; then
  drift_fail "P-2: Setup image '$module_image' differs from docs/pins/kubernetes.yaml 1.37 '$pinned_image'"
  verdict P-2 1 "module=$module_image pin=$pinned_image"
else
  verdict P-2 0 "$module_image"
fi

task4_patch=${BLOCK_FILE["Task 4: Validate the Service Path|2"]}
if [[ $(grep -cF -- "$NEGATIVE_FROM" "$task4_patch" 2>/dev/null) != 1 ]]; then
  drift_fail "negative control: Task 4 patch block no longer contains '$NEGATIVE_FROM' exactly once"
fi

if (( drift )); then echo "Drift check FAILED; nothing was run." >&2; exit 2; fi
echo "Drift check passed: ${#EXPECTED_LAYOUT[@]} blocks, ${#ORDER[@]} assertions bound to the module, image $module_image."
$CHECK_ONLY && { for id in "${ORDER[@]}"; do printf '%s\t%s\t%s\t%s\n' "$id" "${STEP[$id]}" "${LINE[$id]}" "${QUOTE[$id]}"; done; exit 0; }

for tool in kind kubectl docker; do
  command -v "$tool" >/dev/null || { echo "required tool '$tool' not found" >&2; exit 2; }
done

# ---------------------------------------------------------------------------
# Negative control: break one learner step (never in the default run).
if [[ $BREAK == task4-selector-typo ]]; then
  patched=$(<"$task4_patch")
  printf '%s\n' "${patched/"$NEGATIVE_FROM"/"$NEGATIVE_TO"}" >"$task4_patch" || exit 2
  echo "NEGATIVE CONTROL: Task 4 selector patch rewritten to $NEGATIVE_TO"
fi

# ---------------------------------------------------------------------------
# Run one module block in this shell. Sets BLOCK_RC, BLOCK_LOG, BLOCK_FAILS
# (each failing simple command with its module line).
RUN_SEQ=0
declare -a BLOCK_FAILS=()
_block_err() { # status file-line function
  # Only failures of the block's own commands (top level of the sourced
  # file), not the trailing status of `source` itself in run_block.
  [[ $3 == source ]] || return 0
  local text
  text=$(sed -n "${2}p" "$CUR_BLOCK" | sed 's/^[[:space:]]*//')
  BLOCK_FAILS+=("exit $1 at module line $((CUR_BLOCK_FIRST + $2 - 1)): $text")
}
run_block() { # layout-key label
  CUR_BLOCK=${BLOCK_FILE[$1]} CUR_BLOCK_FIRST=${BLOCK_LINE[$1]}
  RUN_SEQ=$((RUN_SEQ + 1))
  BLOCK_LOG=$LOGS/$(printf '%02d' "$RUN_SEQ")-$(basename "$CUR_BLOCK" .sh).log
  BLOCK_FAILS=()
  echo "::group::$2 (module line $CUR_BLOCK_FIRST)"
  sed 's/^/$ /' "$CUR_BLOCK"
  echo "--- output"
  trap '_block_err $? "$LINENO" "${FUNCNAME[0]:-}"' ERR
  # shellcheck source=/dev/null  # the module block, extracted at run time
  source "$CUR_BLOCK" </dev/null >"$BLOCK_LOG" 2>&1
  BLOCK_RC=$?
  trap - ERR
  # A block's status is its last command's. Bash 5.2 does not run the ERR
  # trap inside the sourced file when that last command is a failing
  # function call (such as `lab exec ...`), so name it here.
  if [[ $BLOCK_RC != 0 ]]; then
    local last end
    last=$(awk 'NF { n = NR } END { print n }' "$CUR_BLOCK")
    end=$((CUR_BLOCK_FIRST + last - 1))
    [[ " ${BLOCK_FAILS[*]} " == *"module line $end:"* ]] ||
      BLOCK_FAILS+=("exit $BLOCK_RC from the block's last command, ending at module line $end: $(sed -n "${last}p" "$CUR_BLOCK" | sed 's/^[[:space:]]*//')")
  fi
  cat "$BLOCK_LOG"
  echo "--- exit $BLOCK_RC; failed commands: ${#BLOCK_FAILS[@]}"
  printf '  %s\n' "${BLOCK_FAILS[@]}"
  echo "::endgroup::"
}
block_ok() { [[ $BLOCK_RC == 0 && ${#BLOCK_FAILS[@]} == 0 ]]; }
block_summary() { echo "exit $BLOCK_RC; ${BLOCK_FAILS[*]:-no failed command}"; }
last_line() { awk 'NF { l = $0 } END { print l }' "$BLOCK_LOG"; }

# ---------------------------------------------------------------------------
begin_step Preflight
kind_version=$(kind version 2>&1)
[[ $kind_version == "kind ${VAL[P-1]} "* ]]; s=$?; verdict P-1 "$s" "$kind_version"
PRE_CLUSTERS_RAW=$(kind get clusters 2>/dev/null); PRE_KIND_RC=$?
PRE_CLUSTERS=$(sort <<<"$PRE_CLUSTERS_RAW")
kubeconfig_state() { if [[ -e $HOME/.kube/config ]]; then sha256sum <"$HOME/.kube/config" | cut -d' ' -f1; else echo absent; fi; }
PRE_KUBECONFIG=$(kubeconfig_state)
NODE_IMAGE_USED=unknown
end_step

step_setup() {
  begin_step "Setup"
  run_block "Setup|1" "Setup: create the lab cluster"
  SAVED_DIR=${LAB_DIR:-} SAVED_CLUSTER=${LAB_CLUSTER:-}
  grep -qE '^LAB_DIR=/' "$BLOCK_LOG" && grep -qE '^LAB_CLUSTER=cka-method-' "$BLOCK_LOG" &&
    [[ -n $SAVED_DIR && -n $SAVED_CLUSTER ]]
  s=$?; verdict S-1 "$s" "LAB_DIR=${SAVED_DIR:-unset} LAB_CLUSTER=${SAVED_CLUSTER:-unset}"
  [[ ${LAB_CREATED:-} == true ]] && kind get clusters 2>/dev/null | grep -qx -- "$SAVED_CLUSTER"
  s=$?; verdict S-2 "$s" "LAB_CREATED=${LAB_CREATED:-unset}; kind clusters: $(kind get clusters 2>/dev/null | oneline)"
  grep -qx -- "${VAL[S-3]}" "$BLOCK_LOG"
  s=$?; verdict S-3 "$s" "$(grep -m1 'namespace/' "$BLOCK_LOG" || echo 'no namespace line')"
  grep -qx -- "Server Version: ${VAL[S-4]}" "$BLOCK_LOG"
  s=$?; verdict S-4 "$s" "$(grep -m1 '^Server Version' "$BLOCK_LOG" || echo 'no Server Version line')"
  if [[ -n $SAVED_CLUSTER ]]; then
    local ref id digests
    ref=$(docker inspect --format '{{.Config.Image}}' "$SAVED_CLUSTER-control-plane" 2>/dev/null)
    id=$(docker inspect --format '{{.Image}}' "$SAVED_CLUSTER-control-plane" 2>/dev/null)
    digests=$(docker image inspect --format '{{join .RepoDigests " "}}' "$id" 2>/dev/null)
    NODE_IMAGE_USED="$ref (repo digests: ${digests:-none})"
  fi
  [[ " ${digests:-} " == *" kindest/node@${module_image##*@} "* ]]
  s=$?; verdict S-5 "$s" "node container image: $NODE_IMAGE_USED"
  end_step || return 1
  run_block "Setup|2" "Setup: apply the fault manifest"
  block_ok; s=$?; verdict S-6 "$s" "$(block_summary); $(oneline <"$BLOCK_LOG")"
  end_step
}

step_task1() {
  begin_step "Task 1: Observe the Current State"
  run_block "Task 1: Observe the Current State|1" "Task 1: observe"
  local t1_block; block_ok; t1_block=$?
  local replicas
  replicas=$(probe get deploy broken-app -o jsonpath='{.spec.replicas}')
  REPLICAS=$replicas
  owned_pods() { probe get pods -l app=broken-app -o jsonpath='{range .items[*]}{.metadata.ownerReferences[0].kind}{"\n"}{end}' | grep -cx ReplicaSet; }
  pods_created() { [[ -n $replicas && $(owned_pods) == "$replicas" ]]; }
  await 60 pods_created
  verdict T1-1 $(( $? | t1_block )) "spec.replicas=$replicas; pods owned by a ReplicaSet: $(owned_pods); Task 1 block: $(block_summary)"
  local states
  states=$(probe get pods -l app=broken-app -o jsonpath='{range .items[*]}{.metadata.name} phase={.status.phase} ready={.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}')
  [[ -n $states && $states != *ready=True* ]]
  s=$?; verdict T1-2 "$s" "not Ready as the scenario predicts: $(oneline <<<"$states")"
  slice_exists() { probe get endpointslices -l kubernetes.io/service-name=broken-app -o name | grep -q .; }
  await 60 slice_exists; local have_slice=$?
  local eps eps_rc
  eps=$(probe get endpointslices -l kubernetes.io/service-name=broken-app -o jsonpath='{range .items[*]}{range .endpoints[*]}{.addresses[0]}{"\n"}{end}{end}')
  eps_rc=$?
  [[ $have_slice == 0 && $eps_rc == 0 && -z $eps ]]
  s=$?; verdict T1-3 "$s" "EndpointSlice present=$([[ $have_slice == 0 ]] && echo yes || echo no); endpoints: ${eps:-none} (read exit $eps_rc)"
  pod_warnings() { probe get events --field-selector type=Warning -o jsonpath='{range .items[*]}{.involvedObject.name} {.reason}{"\n"}{end}' | grep '^broken-app-'; }
  await 90 pod_warnings >/dev/null
  local warn_rc=$? gen
  gen=$(probe get deploy broken-app -o jsonpath='{.metadata.generation}')
  [[ $warn_rc == 0 && $gen == 1 ]]
  s=$?; verdict T1-4 "$s" "warning Events: $(pod_warnings | sort | uniq -c | oneline); deployment generation=$gen (unchanged)"
  run_block "Task 1: Observe the Current State|2" "Task 1: check"
  if ! block_ok || ! grep -qE '^broken-app[[:space:]]+1[[:space:]]+2[[:space:]]+<none>[[:space:]]*$' "$BLOCK_LOG" ||
     ! grep -q 'map\[app:broken-api\]' "$BLOCK_LOG" || ! grep -q 'Warning' "$BLOCK_LOG"; then
    STEP_FAILED=1; STEP_ERRORS+=("Task 1 check block failed: $(block_summary)")
  fi
  end_step
}

step_task2() {
  begin_step "Task 2: Isolate the First Failing Layer"
  run_block "Task 2: Isolate the First Failing Layer|1" "Task 2: describe one pod"
  local b; block_ok && [[ -n ${POD_NAME:-} ]]; b=$?
  local img
  img=$(probe get pod "${POD_NAME:-none}" -o jsonpath='{.spec.containers[0].image}' 2>&1)
  [[ $b == 0 && $img == "${VAL[T2-1]}" ]]
  s=$?; verdict T2-1 "$s" "POD_NAME=${POD_NAME:-unset}; pod image=$img; Task 2 block: $(block_summary)"
  pod_events() { probe get events --field-selector "involvedObject.name=${POD_NAME:-none},type=Warning" -o jsonpath='{range .items[*]}{.reason}: {.message}{"\n"}{end}'; }
  mount_seen() { pod_events | grep -q "^FailedMount: .*${VAL[T2-2]}"; }
  local mount image_events
  if await 30 mount_seen; then mount="observed: $(pod_events | grep -m1 '^FailedMount' | oneline)"
  else mount="still pending after 30s"; fi
  image_events=$(pod_events | grep -E '^(Failed|BackOff|ErrImagePull|ImagePullBackOff|InspectFailed):' | oneline)
  record T2-2 "mount symptom $mount; image Events on the 1.37 run: ${image_events:-none observed}"
  run_block "Task 2: Isolate the First Failing Layer|2" "Task 2: check"
  if ! block_ok || ! grep -qxF "POD_NAME=$POD_NAME" "$BLOCK_LOG" ||
     ! grep -qE "^${POD_NAME}[[:space:]]+nginx:latestt[[:space:]]+nginx-config[[:space:]]*\$" "$BLOCK_LOG"; then
    STEP_FAILED=1; STEP_ERRORS+=("Task 2 check block failed: $(block_summary)")
  fi
  end_step
}

step_task3() {
  begin_step "Task 3: Repair the Confirmed Startup Blockers"
  run_block "Task 3: Repair the Confirmed Startup Blockers|1" "Task 3: supplied startup repairs"
  local b; block_ok; b=$?
  local img
  img=$(probe get deploy broken-app -o jsonpath='{.spec.template.spec.containers[0].image}')
  [[ $img == "${VAL[T3-1]}" ]]
  s=$?; verdict T3-1 "$s" "deployment image=$img"
  local cm
  cm=$(probe get configmap nginx-config -o jsonpath='{.metadata.namespace} {.data.default\.conf}' 2>&1)
  [[ $cm == "troubleshoot server {"* ]]
  s=$?; verdict T3-2 "$s" "$(oneline <<<"$cm" | cut -c1-120)"
  ready_pods() { probe get pods -l app=broken-app -o jsonpath='{range .items[*]}{.metadata.name}|{.metadata.deletionTimestamp}|{.status.phase}|{.status.conditions[?(@.type=="Ready")].status}|{.spec.containers[0].image}{"\n"}{end}' |
    awk -F'|' -v img="${VAL[T3-1]}" '$2 == "" && $3 == "Running" && $4 == "True" && $5 == img' | wc -l; }
  all_ready() { [[ $(ready_pods) == "$REPLICAS" && $(probe get deploy broken-app -o jsonpath='{.status.readyReplicas}') == "$REPLICAS" ]]; }
  await 60 all_ready
  verdict T3-3 $(( $? | b )) "Running+Ready pods on ${VAL[T3-1]}: $(ready_pods)/$REPLICAS; Task 3 block (rollout status): $(block_summary)"
  run_block "Task 3: Repair the Confirmed Startup Blockers|2" "Task 3: check"
  if ! block_ok || ! grep -qE '^broken-app[[:space:]]+[0-9]+[[:space:]]+[0-9]+[[:space:]]+2[[:space:]]+2[[:space:]]+2[[:space:]]+nginx:1\.27[[:space:]]*$' "$BLOCK_LOG" ||
     [[ $(grep -cE '^broken-app-[^[:space:]]+ /=ok /ready=ready$' "$BLOCK_LOG") -ne 2 ]]; then
    STEP_FAILED=1; STEP_ERRORS+=("Task 3 check block failed: $(block_summary)")
  fi
  end_step
}

step_task4() {
  begin_step "Task 4: Validate the Service Path"
  run_block "Task 4: Validate the Service Path|1" "Task 4: inspect Service, EndpointSlices, labels"
  local b; block_ok; b=$?
  local sel wrong right
  sel=$(probe get svc broken-app -o jsonpath='{.spec.selector.app}')
  local wrong_list wrong_rc
  wrong_list=$(probe get pods -l "app=${VAL[T4-1]}" -o name); wrong_rc=$?
  wrong=$(grep -c . <<<"$wrong_list")
  right=$(probe get pods -l app=broken-app -o name | grep -c .)
  [[ $b == 0 && $sel == "${VAL[T4-1]}" && $wrong_rc == 0 && $wrong == 0 && $right -gt 0 ]]
  s=$?; verdict T4-1 "$s" "original selector app=$sel matches $wrong pods (read exit $wrong_rc); app=broken-app pods: $right; inspect block: $(block_summary)"
  end_step || return 1
  run_block "Task 4: Validate the Service Path|2" "Task 4: patch selector and request through the Service"
  local b2; block_ok; b2=$?
  sel=$(probe get svc broken-app -o jsonpath='{.spec.selector}')
  [[ $sel == "{\"app\":\"${VAL[T4-2]}\"}" ]]
  s=$?; verdict T4-2 "$s" "selector after the patch: $sel"
  ready_eps() { probe get endpointslices -l kubernetes.io/service-name=broken-app -o jsonpath='{range .items[*]}{range .endpoints[*]}{.addresses[0]}|{.conditions.ready}{"\n"}{end}{end}'; }
  eps_ready() { local e; e=$(ready_eps); [[ $(grep -c "|${VAL[T4-3]}\$" <<<"$e") == "$REPLICAS" && $(grep -c . <<<"$e") == "$REPLICAS" ]]; }
  await 30 eps_ready
  s=$?; verdict T4-3 "$s" "endpoints (address|ready): $(ready_eps | oneline); expected $REPLICAS ready"
  [[ $b2 == 0 ]] && grep -qx -- "${VAL[T4-4]}" "$BLOCK_LOG"
  s=$?; verdict T4-4 "$s" "response from http://broken-app:8080/: '$(last_line)'; patch block: $(block_summary)"
  if (( STEP_FAILED == 0 )); then
    run_block "Task 4: Validate the Service Path|3" "Task 4: check"
    if ! block_ok || ! grep -q 'map\[app:broken-app\]' "$BLOCK_LOG" ||
       ! grep -q 'true,true' "$BLOCK_LOG" || ! grep -qxF 'ok' "$BLOCK_LOG"; then
      STEP_FAILED=1; STEP_ERRORS+=("Task 4 check block failed: $(block_summary)")
    fi
  fi
  end_step
}

step_task5() {
  begin_step "Task 5: Diagnose a Repeated Container Exit"
  run_block "Task 5: Diagnose a Repeated Container Exit|1" "Task 5: create crash-pod"
  local applied; block_ok; applied=$?
  # The module: logs --previous may fail before a restart has supplied that
  # history; "record the current state and repeat these observations later".
  # A round is complete when `logs --previous` printed the earlier instance's
  # lines and the JSONPath printed an exit code. kubectl can exit 0 while
  # printing "unable to retrieve container logs for containerd://<id>"
  # (no trailing newline) when the kubelet no longer has that instance.
  previous_shown() { grep -qx booting "$BLOCK_LOG" && grep -qx -- "${VAL[T5-2]}" "$BLOCK_LOG"; }
  jsonpath_value() {
    local l; l=$(last_line)
    if [[ $l =~ ^[0-9]+$ ]]; then echo "$l"
    elif [[ $l =~ ^unable\ to\ retrieve\ container\ logs\ for\ containerd://[0-9a-f]{64}([0-9]+)$ ]]; then
      echo "${BASH_REMATCH[1]}"
    fi
  }
  # The module: when that happens, "repeat these observations while
  # `lab get pod crash-pod` shows `RESTARTS` ... `Running`". After the first
  # observation each repeat waits (bounded) for a restarted, running instance.
  restarted_running() {
    [[ $(probe get pod crash-pod -o jsonpath='{.status.containerStatuses[0].restartCount}|{.status.containerStatuses[0].state.running.startedAt}') =~ ^[1-9][0-9]*\|.+ ]]
  }
  local attempt unavailable=0 waited=ok t5_end=$((SECONDS + 240))
  for attempt in 1 2 3 4; do
    if (( attempt > 1 )) && ! await $((t5_end - SECONDS)) restarted_running; then
      waited="no restarted Running instance before the Task 5 deadline (240s)"; break
    fi
    run_block "Task 5: Diagnose a Repeated Container Exit|2" "Task 5: observe crash-pod (attempt $attempt)"
    grep -q 'unable to retrieve container logs' "$BLOCK_LOG" && unavailable=$((unavailable + 1))
    block_ok && previous_shown && [[ -n $(jsonpath_value) ]] && break
  done
  local ec restarts
  ec=$(probe get pod crash-pod -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}')
  restarts=$(probe get pod crash-pod -o jsonpath='{.status.containerStatuses[0].restartCount}')
  [[ $applied == 0 && $ec == "${VAL[T5-1]}" && ${restarts:-0} -ge 1 ]]
  s=$?; verdict T5-1 "$s" "lastState.terminated.exitCode=$ec restartCount=$restarts after $attempt observation round(s); state $(probe get pod crash-pod --no-headers 2>&1 | oneline)"
  block_ok && previous_shown
  s=$?; verdict T5-2 "$s" "kubectl logs --previous: '$(grep -xE 'booting|configured failure' "$BLOCK_LOG" | oneline)'; it printed 'unable to retrieve container logs' in $unavailable of $attempt round(s); wait for Running: $waited; final round: $(block_summary)"
  [[ $(jsonpath_value) == "${VAL[T5-1]}" ]]
  s=$?; verdict T5-3 "$s" "JSONPath printed '$(jsonpath_value)' (last output line: $(last_line | cut -c1-120))"
  run_block "Task 5: Diagnose a Repeated Container Exit|3" "Task 5: check"
  if ! block_ok || ! grep -qE '^crash-pod[[:space:]]+[1-9][0-9]*[[:space:]]+Error[[:space:]]+1[[:space:]]*$' "$BLOCK_LOG" ||
     ! grep -qxF 'booting' "$BLOCK_LOG" || ! grep -qxF 'configured failure' "$BLOCK_LOG"; then
    STEP_FAILED=1; STEP_ERRORS+=("Task 5 check block failed: $(block_summary)")
  fi
  end_step
}

step_cleanup() {
  begin_step "Cleanup"
  run_block "Cleanup|1" "Cleanup: lab_cleanup"
  local b; block_ok; b=$?
  [[ $b == 0 ]] && grep -qxF -- "${VAL[C-1]} $SAVED_CLUSTER and $SAVED_DIR." "$BLOCK_LOG"
  s=$?; verdict C-1 "$s" "$(last_line); $(block_summary)"
  local clusters_now kind_rc listed ctr_names docker_rc containers
  clusters_now=$(kind get clusters 2>/dev/null); kind_rc=$?
  listed=$(grep -cx -- "$SAVED_CLUSTER" <<<"$clusters_now")
  ctr_names=$(docker ps -a --filter "label=io.x-k8s.kind.cluster=$SAVED_CLUSTER" --format '{{.Names}}'); docker_rc=$?
  containers=$(grep -c . <<<"$ctr_names")
  [[ $kind_rc == 0 && $docker_rc == 0 && $listed == 0 && $containers == 0 ]]
  s=$?; verdict C-2 "$s" "kind lists $SAVED_CLUSTER: $listed; its containers left: $containers (kind exit $kind_rc, docker exit $docker_rc)"
  [[ -n $SAVED_DIR && ! -e $SAVED_DIR ]] && ! declare -F lab >/dev/null &&
    [[ -z ${LAB_DIR+x} && -z ${LAB_CLUSTER+x} && -z ${LAB_CREATED+x} && -z ${LAB_READY+x} && -z ${LAB_DOCKER_HOST+x} && -z ${LAB_DOCKER_ID+x} ]]
  s=$?; verdict C-3 "$s" "run directory $SAVED_DIR exists: $([[ -e $SAVED_DIR ]] && echo yes || echo no); lab helper defined: $(declare -F lab >/dev/null && echo yes || echo no); LAB_* unset: $([[ -z ${LAB_DIR+x}${LAB_CLUSTER+x}${LAB_CREATED+x}${LAB_READY+x}${LAB_DOCKER_HOST+x}${LAB_DOCKER_ID+x} ]] && echo yes || echo no)"
  local post_clusters post_kubeconfig
  post_clusters=$(sort <<<"$clusters_now")
  post_kubeconfig=$(kubeconfig_state)
  [[ $PRE_KIND_RC == 0 && $kind_rc == 0 && $post_clusters == "$PRE_CLUSTERS" && $post_kubeconfig == "$PRE_KUBECONFIG" ]]
  s=$?; verdict C-4 "$s" "kind clusters before='${PRE_CLUSTERS:-none}' after='${post_clusters:-none}' (kind exit $PRE_KIND_RC/$kind_rc); ~/.kube/config before=$PRE_KUBECONFIG after=$post_kubeconfig"
  end_step
}

# ---------------------------------------------------------------------------
STARTED=$SECONDS
if [[ ${RESULT[P-1]} == PASS ]]; then
  # The job allows 15 minutes; keep Setup..Task 5 inside LAB_BUDGET seconds
  # so Cleanup and the summary always run (a typical run takes ~90s).
  LAB_BUDGET=540 LAB_DEADLINE=$((SECONDS + 540))
  within_budget() {
    (( SECONDS < LAB_DEADLINE )) && return 0
    FAILED_STEP=$1
    echo "::error title=Lab step failed: $1::lab time budget of ${LAB_BUDGET}s used up before this step"
    return 1
  }
  step_setup && within_budget "Task 1: Observe the Current State" && step_task1 &&
    within_budget "Task 2: Isolate the First Failing Layer" && step_task2 &&
    within_budget "Task 3: Repair the Confirmed Startup Blockers" && step_task3 &&
    within_budget "Task 4: Validate the Service Path" && step_task4 &&
    within_budget "Task 5: Diagnose a Repeated Container Exit" && step_task5
  LAB_FAILED_STEP=$FAILED_STEP
  # Cleanup runs whenever Setup ran, also after a failed step.
  step_cleanup
  CLEANUP_FAILED=$([[ $FAILED_STEP == Cleanup ]] && echo yes || echo no)
else
  FAILED_STEP=Preflight LAB_FAILED_STEP=Preflight CLEANUP_FAILED="not run"
  echo "::error title=Lab step failed: Preflight::P-1 kind version '${OBS[P-1]}' is not ${VAL[P-1]}"
fi
DURATION=$((SECONDS - STARTED))

if [[ -z $LAB_FAILED_STEP && $CLEANUP_FAILED == no ]]; then RESULT_TEXT=PASS; rc=0
else
  RESULT_TEXT="FAIL at ${LAB_FAILED_STEP:-Cleanup}"; rc=1
  [[ -n $LAB_FAILED_STEP && $CLEANUP_FAILED == yes ]] && RESULT_TEXT="$RESULT_TEXT; Cleanup also failed"
fi

md() { sed 's/|/\\|/g' <<<"$1"; }
{
  echo "## Lab pilot: $LAB_ID"
  echo
  echo "| Field | Value |"
  echo "| --- | --- |"
  echo "| Result | **$RESULT_TEXT** |"
  echo "| Lab | $LAB_ID: Hands-On Exercise, Setup, Tasks 1-5, Cleanup |"
  echo "| Module | \`$MODULE_REL\` |"
  echo "| Negative control | $BREAK$([[ $BREAK != none ]] && echo " (Task 4 selector patch rewritten to \`$NEGATIVE_TO\`)") |"
  echo "| Node image (module) | \`$module_image\` |"
  echo "| Node image (container) | \`$(md "$NODE_IMAGE_USED")\` |"
  echo "| kind | $(md "${OBS[P-1]}") |"
  echo "| kubectl client | $(kubectl version --client 2>/dev/null | head -n1) |"
  echo "| Lab run time | ${DURATION}s |"
  echo
  echo "| ID | Step | Module line | Module statement | Result | Observed |"
  echo "| --- | --- | --- | --- | --- | --- |"
  for id in "${ORDER[@]}"; do
    q=${QUOTE[$id]}; [[ $q == - ]] && q="(harness check: block exits 0 with no failed command)"
    [[ $id == P-2 ]] && q="$q: Setup image equals the 1.37 pin"
    printf '| %s | %s | %s | %s | %s | %s |\n' "$id" "${STEP[$id]}" "${LINE[$id]}" "$(md "$q")" \
      "${RESULT[$id]}" "$(md "${OBS[$id]}")"
  done
  echo
  echo "Not executed: Task 6 (Pending Pod) and the Part 4 worked example are outside this pilot; the learner"
  echo "reasoning items (hypotheses, explanations) are not machine-checkable. Every other lab is unverified."
} >"$WORK/summary.md"
cat "$WORK/summary.md"
[[ -n ${GITHUB_STEP_SUMMARY:-} ]] && cat "$WORK/summary.md" >>"$GITHUB_STEP_SUMMARY"
exit "$rc"
