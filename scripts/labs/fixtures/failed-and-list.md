# Lab proof fixture: a failed AND list

Test data for `scripts/labs/lab_proof.py`, not a lesson. Negative control: the
proof must fail at Task 1. Its only statement is an AND list whose middle
command fails. The list exits 1, but Bash runs neither errexit nor an ERR trap
for a failed command before the last `&&`, which is how a block like this
passed a hosted lab proof before the shared harness existed.

## Hands-On Exercise

### Setup

```bash
fixture_lines=$(printf 'a\nb\n')
```

### Task 1: Count the lines

```bash
fixture_count=$(wc -l <<<"$fixture_lines") &&
  [[ $fixture_count -eq 3 ]] &&
  echo "found three lines"
```

### Task 2: Runs only after Task 1 passes

```bash
echo "task 2 ran"
```
