# Lab proofs on kind

`.github/workflows/lab-pilot.yml` (**Lab proofs on kind**) runs lab proofs on a
GitHub-hosted runner with the pinned kind `v0.33.0` and kubectl `v1.37.3`. It
is not a required check. It runs when you start it from the Actions tab and
when a pull request or a push to `main` changes the workflow or
`scripts/labs/`. Ten parallel jobs, **Lab proofs on kind (shard 1 of 10)**
to **(shard 10 of 10)**, share the positive harness fixture and the proof
files. `scripts/labs/shard_proofs.py` shares them out by measured time, so
every proof runs in exactly one shard and the shards end at about the same
time. A new proof needs no entry there. The log of each shard names the
proofs it ran. On the default Ubuntu 24.04 image, each successful lab shard uploads its
own `lab-run-v1-<attempt>-<job id>-<manifest digest>` artifact holding the
records of the proofs it ran; a page's lab record is in the artifact of the
shard that ran its proof. A run started with a control runs one shard. A pull
request runs only the proofs it changes, in fewer jobs; see
[What a pull request runs](#what-a-pull-request-runs). The jobs run two kinds
of proof:

- **The shared harness, for every lab proof.** `scripts/labs/lab_proof.py` runs
  a page's hands-on blocks from one proof file in `scripts/labs/proofs/`.
  The proof files are the index of these labs; a pull request adds its proof
  file and no line here. Print each proof with its page, and the pull requests
  that changed one proof:

  ```bash
  grep -o '"page": *"[^"]*"' scripts/labs/proofs/*.json
  git log --oneline -- scripts/labs/proofs/linux-2.2-cgroups.json
  ```

- **The CKA 5.1 pilot,** `scripts/labs/cka-5.1-methodology.sh`, which checks
  each result the module states against a quoted module sentence. It predates
  the harness and moves to it when its page is next changed. Shard 1 runs it.

## Run just the Linux proofs

In **Actions → Lab proofs on kind → Run workflow**, choose `main`, set
`runner` to `ubuntu-26.04` and `proofs` to `linux`, and leave `control` at
`none`. The ten shards share only `scripts/labs/proofs/linux-*.json`. A
control takes precedence over the proof selection.

Each **Run record** shows the runner label, image build, kernel, Docker and
coreutils versions. Ubuntu 26.04 artifacts start with `lab-run-ubuntu-26.04-v1-`
so the source receipt builder rejects them as Ubuntu 24.04 evidence.
Leave the defaults (`ubuntu-24.04`, `all`, `none`) for a full receipt run.

## What a pull request runs

The first job, **Select the lab proofs**, runs `scripts/labs/select_proofs.py`.
It compares the pull request's head with its merge base on `main`:

| The pull request changed | The run executes |
| --- | --- |
| Proof files in `scripts/labs/proofs/` | Those proofs and the positive harness fixture, one job per proof, at most ten |
| The CKA 5.1 script or page | Also the CKA 5.1 pilot |
| The workflow, the harness, a fixture or any other file in `scripts/labs/` | Every proof and the pilot |
| Something the job could not determine | Every proof and the pilot |

A push to `main` always runs the full set on Ubuntu 24.04. In every run, each lab
job first checks that every proof still matches its page, including the proofs
it does not run.

The summary of the selection job lists the selected proofs and why. The **Run
record** of each lab job names the proofs that job ran. A proof that is not
named there was not run: it has no summary table and no record in the
artifact, so do not report it as passed. A job that ran only the harness
fixture says that no lab proof ran, and uploads no artifact.

A newer push to the pull request cancels the run of the older head. When you
need the result of a head, such as a failing control, wait for its run to
finish before you push again.

## Try a block locally in the lesson box

To run a lesson block word for word — whatever single or double quotes, pipes, redirections, or expansions it contains — feed it to `bash -s` via a here-document with a quoted end word (`<<'LESSON_BLOCK'`):

```bash
python3 -I scripts/labs/lesson_box.py -- bash -s <<'LESSON_BLOCK'
bash -c 'printf hello | wc -c' > /work/pipeline.out
LESSON_BLOCK
```

For a block that reads from the terminal (stdin), or when reusing files across steps, put the block in a script file copied in via `--from FOLDER` and run `-- bash /work/step.sh`:

```bash
python3 -I scripts/labs/lesson_box.py --from /tmp/lesson-box-PREV -- bash /work/step.sh
rm -rf /tmp/lesson-box-PREV /tmp/lesson-box-NEXT
```

Use the inline form `python3 -I scripts/labs/lesson_box.py -- bash -c '...'` only for short one-liners that contain no single quotes; any literal single quote ends the outer argument and lets the host shell run pipes, redirections, or expansions outside the box.

Each run creates a fresh mode-`0700` directory under `/tmp` and binds only that directory as `/work`; `--from FOLDER` copies only plain files (preserving sparse holes) and directories with their mode bits (refusing links, sockets, pipes, devices, and any folder containing the new work directory by name) and never binds the caller's folder.
After the run, the new `/tmp/lesson-box-...` directory stays and its path is printed on stderr so you can inspect results or pass it to the next run with `--from`; the caller removes it when done (Ctrl+C during `--from` removes the partial directory and exits 130).
`/`, `/usr`, `/dev`, and the empty `/home`, `/root`, `/run`, `/var/lib/machinery` and `/mnt` stay read-only; `/tmp`, `/var/tmp` and `/dev/shm` are empty, writable ephemeral `tmpfs` mounts capped at 256 MiB each and discarded on exit.
Network, capabilities, extra file descriptors above 2 and the host environment are dropped (only `PATH`, `HOME`, `LANG`, `TERM` and `PWD=/work` remain), `/usr/bin/bwrap` runs with a fixed minimal environment, and `/work/bin` comes first in `PATH` for stand-ins (`docker`, `kubectl`, etc.).
Open any needed pseudo terminal inside the box (e.g. with Python's `pty` module); if `/usr/bin/bwrap` is missing or cannot lock, the program exits with an error and runs nothing.
On our server, verify the box with `LESSON_BOX_REQUIRED=1 python3 tests/test_lesson_box.py` so a missing or failing lock fails the run instead of skipping.

```bash
LESSON_BOX_REQUIRED=1 python3 tests/test_lesson_box.py
```

## Prove a lab

Do not add a temporary workflow file to prove a lab. Add or update the page's
proof file in your pull request instead:

1. Generate the inventory. It prints a skeleton proof, and lists every
   statement with its page line on stderr:

   ```bash
   python3 -I scripts/labs/lab_proof.py inventory \
     src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.2-deployments.md \
     > scripts/labs/proofs/cka-2.2-deployments.json
   ```

2. Decide each block. A `bash` block is `"run": "required"` by default. Any
   other block, and a bash block the job cannot run (a second terminal, an
   editor, a prompt), gets `"run": "skip"` with a `reason` the reviewer can
   check. A skipped block is reported as not executed.
3. Add the expectations the page states:
   - `expect_failures`: a statement the page runs to show an error, with the
     error text it must print: `{"statement": 1, "output": ["NotFound"]}`.
   - `expect_output`: text the block must print, such as
     `namespace/deploy-lab created`.
   - `verify`: commands that run after the block in a subshell of the lab
     shell and must exit 0. They read state; they do not change it.
   - `preconditions`: commands that run in a subshell of the lab shell just
     before the block's first statement and must exit 0; otherwise the block
     fails without running. They read state; they do not change it. Use them
     when the block's claim depends on its starting state, such as a package
     that must be absent before the block that installs it:
     `"preconditions": ["! dpkg-query -W -f='${db:Status-Status}' htop 2>/dev/null | grep -qx installed"]`.
     Without one, an install that finds the package already present exits 0,
     leaves the package installed and passes the proof without installing
     anything.

   Use `expect_output` or `verify` for every critical operation whose status
   a later command could hide inside one statement (see the limits below).
   These keys are optional, and a skipped block cannot carry any of them.
4. Check the binding without a cluster:
   `python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/<name>.json`.
5. Push. The pull request's **Lab proofs on kind** shard jobs run the proofs you
   changed. Record the run ID with the page SHA-256 and the proof SHA-256 from
   the run summary as the page's lab evidence.

A proof binds the page's exact bytes. Any later edit to the page fails the
proof until you regenerate the inventory, carry the expectations over and
review the blocks that changed, in the same pull request.

## What the harness checks

- **Binding.** The page SHA-256, every fenced block of the section (heading,
  line, language, SHA-256) and the number of statements in each required block
  must match the proof. A missing, extra or unsupported required block stops
  the run before anything executes (exit 2).
- **One shell.** All statements run in one Bash process in page order, with
  stdin closed and aliases enabled as in an interactive shell, so variables,
  functions, aliases, background jobs, `$?` and the working directory carry
  from block to block.
- **Every statement.** Bash's own parser splits each block into top-level
  statements at newlines, `;` and `&`, and the harness records each exit
  status. `false && echo unreachable; echo later-pass` fails at its first
  statement, although the block exits 0 and an ERR trap never fires.
- **Declared starting state.** A block's `preconditions` run before its first
  statement. One that exits non-zero fails the block before any of its
  statements runs.
- **Stop at the first failure.** Later statements and blocks are reported as
  not run, and the job fails (exit 1).

Limits: one statement reports only its last command. A failure inside a
function body, an `if` branch, a `{ ...; }` group or a pipeline, or before a
`;` on the line that opens a here-document, is visible only through
`expect_output` or `verify`. Interactive-only shell behavior, such as history
expansion and prompts, is not reproduced.

## Controls

Start the workflow with a `control` to check the checkers:

| Control | Must |
| --- | --- |
| `harness-failed-and-list` | fail: an AND list whose middle command fails |
| `harness-masked-later-command` | fail: a failed AND list followed on its line by a success |
| `harness-positive` | pass, with state carried between blocks and one expected failure |
| `task4-selector-typo` | fail the CKA 5.1 pilot at Task 4, with Cleanup still passing |

The fixtures live in `scripts/labs/fixtures/`, and `tests/test_lab_proof.py`
runs the same harness fixtures on every pull request.

## Read the result

Each harness proof adds a summary table: the result, the page and proof
SHA-256, the statements finished, and one row per block (statements run,
PASS / FAIL / NOT RUN / SKIPPED, and the failing statement with its page line
and exit status). The job log has one collapsible group per statement with the
command as written on the page and its output. The **Run record** table gives
the tested commit, the PR head, the control, the tool versions, the runner
image, the queue time and the execution time.

## The CKA 5.1 pilot

The pilot sources the module's blocks in one shell and, after each step,
asserts the result the module states. Each assertion quotes its module
sentence, and the expected value has to appear inside that sentence. Before
any cluster exists, its drift check fails the job (exit 2) when the block
layout, a quoted sentence or the Setup image no longer matches the module and
`docs/pins/kubernetes.yaml`. Run the check, which needs no cluster, when you
edit that lab:

```bash
bash scripts/labs/cka-5.1-methodology.sh --check-only "$(mktemp -d)"
```

Not executed: Task 6, the Part 4 worked example, and the learner-reasoning
checklist items, which a machine cannot check.
