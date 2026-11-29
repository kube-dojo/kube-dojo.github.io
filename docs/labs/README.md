# Lab pilot: CKA Module 5.1 on kind

One GitHub Actions job, `.github/workflows/lab-pilot.yml`, runs the Hands-On
Exercise of `src/content/docs/k8s/cka/part5-troubleshooting/module-5.1-methodology.md`
(Setup, Tasks 1-5, Cleanup) on a fresh kind cluster from the pinned
`kindest/node:v1.37.0` image. It is not required and is not part of the CI
Gate. Only this lab has been run this way. Every other lab is unverified.

## Run it

Actions tab → **Lab pilot (CKA 5.1 on kind)** → *Run workflow* on `main`. Leave
`negative_control` at `none` for a normal run. The job also runs by itself when
a pull request or a push to `main` changes the workflow or `scripts/labs/`.

`negative_control: task4-selector-typo` changes one learner command before it
runs: the Task 4 selector patch gets the typo `app=broken-ap`. That run has to
fail at **Task 4: Validate the Service Path**, and Cleanup still has to pass.
This checks that the assertions can actually catch a broken step.

## Read the result

The run summary has two tables:

- **Lab pilot**: the overall result, the step that failed (if any), the node
  image (both the module's reference and the digest of the running
  container), the kind and kubectl versions, and one row per assertion. Each
  row gives the module line and the sentence the expected result comes from,
  PASS / FAIL / RECORDED, and what the cluster showed. RECORDED rows are the
  ones the module says to write down rather than require, such as whether the
  1.37 run showed `FailedMount` or image Events in Task 2.
- **Run record**: the tested commit, the PR head, the runner image, the queue
  time (job created to started) and the execution time.

The job log has one collapsible group per module block, showing the commands
exactly as they ran and their output.

## How it stays faithful to the module

`scripts/labs/extract_lab_blocks.py` pulls the module's Bash blocks at run time.
`scripts/labs/cka-5.1-methodology.sh` sources them in one Bash session, the way
the lesson tells a learner to, and keeps no copy of the commands. Before any
cluster exists, a drift check fails the job (exit 2) if any of these no longer
match the module: the block layout, the sentence each assertion quotes (its
expected value has to appear inside that sentence), or the Setup image
compared with `docs/pins/kubernetes.yaml`. When you edit the lab, run the
check on your own machine. It needs no cluster:

```bash
bash scripts/labs/cka-5.1-methodology.sh --check-only "$(mktemp -d)"
```

Not executed: Task 6, the Part 4 worked example, and the learner-reasoning
checklist items, which a machine cannot check.
