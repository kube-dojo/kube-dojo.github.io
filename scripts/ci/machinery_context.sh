#!/usr/bin/env bash
# Agent deployment needs a hook interpreter even on a clean runner. Mirror
# the release's consumer probe (Cut._consumer_env) using the verified wheel.
set -euo pipefail

version=$1
wheel=$2
digest=$(sha256sum "$wheel")
scratch=$(mktemp -d "$RUNNER_TEMP/machinery.XXXXXXXX")
context="$scratch/context.json"

# Only the state role is used. No service or separate checkout is needed.
jq -n --arg root "$GITHUB_WORKSPACE" --arg scratch "$scratch" \
    --arg version "$version" --arg digest "${digest%% *}" '
  ($root + "/.venv/bin/python") as $py |
  {schema: "machinery.host.v1", state_root: $scratch,
   runtime: {python: $py, lu_machinery: $version, wheel_sha256: $digest},
   repos: {machinery: $root}, products: {consumer: {repo: "machinery", python: $py}},
   default_product: "consumer", private_tools: {},
   cto: {workspace: $scratch, starter: ($scratch + "/unused"), config_dir: $scratch},
   selector_file: ($scratch + "/unused-selector"), monitor_url: "http://127.0.0.1"}
' > "$context"
LU_HOST_CONTEXT="$context" .venv/bin/python -I -m lu_machinery.host_context check --role state
printf 'LU_HOST_CONTEXT=%s\n' "$context" >> "$GITHUB_ENV"
