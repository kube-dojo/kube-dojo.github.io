#!/usr/bin/env bash
# Run independent checks at the same time inside one workflow step.
#
# Usage: bash scripts/ci/side_by_side.sh NAME COMMAND [NAME COMMAND]...
#
# Every check runs to its end, also when another one fails, and prints its whole
# output in one piece under its name when it ends. Exits 0 only when every check
# exited 0. (GitHub's own `parallel` steps do the same, but actionlint 1.7.12 in
# the fleet's security check refuses them.)
set -euo pipefail

if (($# == 0 || $# % 2 != 0)); then
  echo "usage: side_by_side.sh NAME COMMAND [NAME COMMAND]..." >&2
  exit 2
fi

logs=$(mktemp -d)
trap 'rm -rf -- "$logs"' EXIT
declare -A names=() output=()
started=$SECONDS
while (($# > 0)); do
  log=$logs/${#names[@]}
  bash -eo pipefail -c "$2" > "$log" 2>&1 < /dev/null &
  names[$!]=$1
  output[$!]=$log
  shift 2
done

failed=()
while ((${#names[@]} > 0)); do
  rc=0
  wait -n -p pid "${!names[@]}" || rc=$?
  name=${names[$pid]}
  unset "names[$pid]"
  echo "::group::$name: exit $rc after $((SECONDS - started)) s"
  cat -- "${output[$pid]}"
  echo "::endgroup::"
  if ((rc != 0)); then
    failed+=("$name")
    echo "::error title=$name::exit $rc; its output is in the group above"
  fi
done

if ((${#failed[@]} > 0)); then
  printf 'FAILED: %s\n' "${failed[@]}"
  exit 1
fi
