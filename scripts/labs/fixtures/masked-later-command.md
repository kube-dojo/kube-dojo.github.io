# Lab proof fixture: a failure masked by a later command

Test data for `scripts/labs/lab_proof.py`, not a lesson. Negative control: the
proof must fail at Task 1. The failed AND list is followed on the same line by
a command that succeeds, so the block exits 0 and an ERR trap never runs.

## Hands-On Exercise

### Setup

```bash
fixture_ready=true
```

### Task 1: A step that fails before a later success

```bash
false && echo unreachable; echo later-pass
```

### Task 2: Runs only after Task 1 passes

```bash
echo "task 2 ran with fixture_ready=$fixture_ready"
```
