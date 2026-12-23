# Lab proofs on kind

`.github/workflows/lab-pilot.yml` (**Lab proofs on kind**) runs lab proofs on a
GitHub-hosted runner with the pinned kind `v0.33.0` and kubectl `v1.37.3`. It
is not a required check. It runs when you start it from the Actions tab and
when a pull request or a push to `main` changes the workflow or
`scripts/labs/`. Four parallel jobs, **Lab proofs on kind (shard 1 of 4)**
to **(shard 4 of 4)**, share the proofs. The list is the positive harness
fixture followed by the proof files in name order, and shard *i* of *N* takes
entries *i*, *i + N*, *i + 2N* and so on, so every proof runs in exactly one
shard. The log of each shard names the proofs it ran. Each shard uploads its
own `lab-run-v1-<attempt>-<job id>-<manifest digest>` artifact holding the
records of the proofs it ran; a page's lab record is in the artifact of the
shard that ran its proof. A run started with a control runs one shard. A pull
request runs only the proofs it changes, in fewer jobs; see
[What a pull request runs](#what-a-pull-request-runs). The jobs run two kinds
of proof:

- **The shared harness, for every lab proof.** `scripts/labs/lab_proof.py` runs
  a page's hands-on blocks from one proof file in `scripts/labs/proofs/`.
  The shared harness has proved these labs:
  - CKA 1.1, Control Plane (`proofs/cka-1.1-control-plane.json`)
  - CKA 1.2, Extension Interfaces (`proofs/cka-1.2-extension-interfaces.json`)
  - CKA 1.3, Helm (`proofs/cka-1.3-helm.json`)
  - CKA 1.4, Kustomize (`proofs/cka-1.4-kustomize.json`)
  - ICA hub, Practice Environment Setup (`proofs/ica-hub-practice-environment.json`, [PR #4931 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4931/checks))
  - CKA 1.5, CRDs and Operators (`proofs/cka-1.5-crds-operators.json`)
  - CKA 1.6, RBAC (`proofs/cka-1.6-rbac.json`)
  - CKA 1.7, kubeadm (`proofs/cka-1.7-kubeadm.json`)
  - CKA 2.1, Pods (`proofs/cka-2.1-pods.json`)
  - CKA 2.2, Deployments (`proofs/cka-2.2-deployments.json`)
  - Cloud Native 101 1.1, What Are Containers? (`proofs/cn101-1.1-what-are-containers.json`)
  - Zero to Terminal 0.2, What Is a Terminal? (`proofs/ztt-0.2-what-is-a-terminal.json`)
  - Zero to Terminal 0.3, First Terminal Commands (`proofs/ztt-0.3-first-commands.json`)
  - Zero to Terminal 0.4, Files and Directories (`proofs/ztt-0.4-files-and-directories.json`)
  - Zero to Terminal 0.5, Editing Files (`proofs/ztt-0.5-editing-files.json`, [main run 47537756535](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47537756535/job/145728898319))
  - Zero to Terminal 0.6, Git Basics (`proofs/ztt-0.6-git-basics.json`, [main run 47537756535](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47537756535/job/145728898319))
  - Zero to Terminal 0.7, What Is Networking? (`proofs/ztt-0.7-what-is-networking.json`, [PR #4222 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4222/checks))
  - Zero to Terminal 0.8, Servers and SSH (`proofs/ztt-0.8-servers-and-ssh.json`, [main run 47556959966](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47556959966/job/145789328191))
  - Zero to Terminal 0.9, Software and Packages (`proofs/ztt-0.9-software-and-packages.json`, [main run 47556959966](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47556959966/job/145789328191))
  - Zero to Terminal 0.10, What Is the Cloud? (`proofs/ztt-0.10-what-is-the-cloud.json`, [main run 47563346490](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47563346490/job/145809421485))
  - Zero to Terminal 0.11, Your First Server (`proofs/ztt-0.11-your-first-server.json`, [PR #4230 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4230/checks))
  - Cloud Native 101 1.2, Docker Fundamentals (`proofs/cn101-1.2-docker-fundamentals.json`, [PR #4270 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4270/checks))
  - Cloud Native 101 1.3, What Is Kubernetes? (`proofs/cn101-1.3-what-is-kubernetes.json`)
  - Cloud Native 101 1.4, The Cloud Native Ecosystem (`proofs/cn101-1.4-cloud-native-ecosystem.json`)
  - Linux Everyday Use 0.1, The CLI Power User (`proofs/linux-0.1-cli-power-user.json`, [PR #4867 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4867/checks))
  - Linux Everyday Use 0.2, Environment & Permissions (`proofs/linux-0.2-environment-permissions.json`)
  - Linux Everyday Use 0.3, Process & Resource Survival Guide (`proofs/linux-0.3-processes-resources.json`, [PR #4862 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4862/checks))
  - Linux Everyday Use 0.4, Services & Logs Demystified (`proofs/linux-0.4-services-logs.json`, [PR #4893 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4893/checks))
  - Linux Everyday Use 0.5, Everyday Networking Tools (`proofs/linux-0.5-networking-tools.json`, [PR #4901 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4901/checks))
  - On-Premises 8.2, Hybrid Cloud Connectivity (`proofs/onprem-8.2-hybrid-connectivity.json`, [PR #4855 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4855/checks))
  - Linux System Essentials 1.1, Kernel & Architecture (`proofs/linux-1.1-kernel-architecture.json`, [PR #4875 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4875/checks))
  - Linux System Essentials 1.2, Processes & systemd (`proofs/linux-1.2-processes-systemd.json`, [PR #4909 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4909/checks))
  - Linux Container Primitives 2.1, Linux Namespaces (`proofs/linux-2.1-namespaces.json`, [PR #4910 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4910/checks))
  - Linux Container Primitives 2.2, Control Groups (`proofs/linux-2.2-cgroups.json`, [PR #4908 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4908/checks))
  - Linux Networking 3.1, TCP/IP Essentials (`proofs/linux-3.1-tcp-ip-essentials.json`, [PR #4911 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4911/checks))
  - Linux Networking 3.2, DNS in Linux (`proofs/linux-3.2-dns-linux.json`, [PR #4912 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4912/checks))
  - CKNE 0.1, Exam Strategy, Environment and Allowed Docs (`proofs/ckne-0.1-exam-strategy-drill.json`, [PR #4805 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4805/checks))
  - Linux System Essentials 1.3, Filesystem Hierarchy (`proofs/linux-1.3-filesystem-hierarchy.json`, [PR #4878 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4878/checks))
  - CKNE 1.1, CNI, IPAM, Multus and Packet Triage (`proofs/ckne-1.1-cni-ipam-multus.json`, [PR #4800 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4800/checks))
  - CKNE 1.2, kube-proxy Replacement, CoreDNS, Endpoint Availability and Gateway API (`proofs/ckne-1.2-kpr-coredns-endpoints-gw.json`, [PR #4802 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4802/checks))
  - CKNE 2.1, Optimizing LLM Traffic (`proofs/ckne-2.1-llm-traffic-routing.json`, [PR #4828 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4828/checks))
  - CKNE 3.1, Network Policies, Gateway TLS, Encryption and Pod AuthN/AuthZ (`proofs/ckne-3.1-gateway-tls-authz.json`, [PR #4849 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4849/checks))
  - CKNE 3.2, Network Metrics, Tracing and Traffic Auditing (`proofs/ckne-3.2-network-obs-audit.json`, [PR #4860 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4860/checks))
  - CKNE 2.2, External Routing and Cluster Egress Gateways (`proofs/ckne-2.2-bgp-egress-gateway.json`, [PR #4820 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4820/checks))
  - CKNE 2.3, Cross-Cluster Service Discovery and Load Balancing (`proofs/ckne-2.3-cross-cluster-discovery.json`, [PR #4829 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4829/checks))
  - CKNE 3.3, Full Mock Exam (`proofs/ckne-3.3-mock-exam-checks.json`, [PR #4861 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4861/checks))
  - Linux System Essentials 1.4, Users & Permissions (`proofs/linux-1.4-users-permissions.json`, [PR #4919 lab checks](https://github.com/kube-dojo/kube-dojo.github.io/pull/4919/checks))
- **The CKA 5.1 pilot,** `scripts/labs/cka-5.1-methodology.sh`, which checks
  each result the module states against a quoted module sentence. It predates
  the harness and moves to it when its page is next changed. Shard 1 runs it.

## What a pull request runs

The first job, **Select the lab proofs**, runs `scripts/labs/select_proofs.py`.
It compares the pull request's head with its merge base on `main`:

| The pull request changed | The run executes |
| --- | --- |
| Proof files in `scripts/labs/proofs/` | Those proofs and the positive harness fixture, one job per proof, at most four |
| The CKA 5.1 script or page | Also the CKA 5.1 pilot |
| The workflow, the harness, a fixture or any other file in `scripts/labs/` | Every proof and the pilot |
| Something the job could not determine | Every proof and the pilot |

A push to `main` and a manual run are never narrowed. In every run, each lab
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
