# Lab proof fixture: positive control

Test data for `scripts/labs/lab_proof.py`, not a lesson. The pytest suite and
the `harness-positive` control of `.github/workflows/lab-pilot.yml` run it, and
the proof must pass. It needs no cluster. It carries shell state across
blocks (a directory, a function, an alias, a background job and `$?`) and has
one expected failure that the proof requires by its error text.

## Hands-On Exercise

### Setup

```bash
fixture_dir=$(mktemp -d "${TMPDIR:-/tmp}/lab-proof-fixture.XXXXXX") &&
  cd "$fixture_dir" &&
  printf 'ready\n' > state.txt
fixture_note() {
  printf 'note: %s\n' "$1"
}
alias fixture_ls='ls -1'
```

### Task 1: Use the shell state from Setup

```bash
[[ $(<state.txt) == ready ]] && fixture_note "state carried over"
fixture_ls
sleep 0.2 & fixture_bg=$!
cat <<EOF > config.txt &&
mode=practice
EOF
  grep -qx 'mode=practice' config.txt && echo "config written"; echo "same line runs too"
wait "$fixture_bg" && echo "background job finished"
```

### Task 2: Read a file that does not exist

The command must fail and name the missing file.

```bash
cat ./missing-lab-file
echo "exit status was $?"
```

Expected output:

```text
cat: ./missing-lab-file: No such file or directory
exit status was 1
```

### Cleanup

```bash
cd / && rm -rf -- "$fixture_dir" && unset fixture_dir fixture_bg && unset -f fixture_note && unalias fixture_ls
```
