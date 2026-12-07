# Kubernetes Basics 1.2 source verification, fix round 1

The source receipt builder refused the repaired lesson with `claim_verdict` on `KB12-010`. The completed verdict set has 105 supported claims, seven unsupported claims, zero contradicted or unreadable claims, and zero omissions. All five verdict flips have independent adjudications. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.2-fix1-source-verdicts.json)

## Frozen inputs

The English **kubectl Basics** lesson has Git blob `502a9b2e739c5734b12c17abde1b6d15b3d20bd7` and SHA-256 `f94393a5489a5de0b796c8da01d5f53b8ea238c1c847d385bae0dbeacb2088f9` at repair merge `3cc10f510a04cafce39f329c8df75e95b1061d0b`. [Repair PR #4346](https://github.com/kube-dojo/kube-dojo.github.io/pull/4346) · [Repair record](2026-12-07-kubernetes-basics-module-1.2-fix1-repair.md)

The canonical seed SHA-256 is `683539a7a39f220ef80d09f1ed5df71589027be2c46ea4c2f7a6700403996759`. It binds 112 claims, including 30 labelled as guidance, and 97 source snapshots. All 88 retained upstream captures reproduced their packet snapshots. TruffleHog 3.99.0 re-derived the one recorded redaction. The link waiver covers the optional Killercoda scenario. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.2-kubectl-basics.json)

The builder reproduced packet SHA-256 `1e95080e793ae0ed26e21c336ee32f371c94df57595ac0cf0690ce2033c1ebde`. The packet carries 43 supported judgments from the independent first round and reopens 69 claims. The reopened set includes all 22 previous negatives. Batch 1 checked the omission census in lines 29–57, 71–98, 146–200, 207–261, and 335–418. All six reduced packets share unpublished pin `c033010a2711e19a8af9ef0b79ac102d7dde9564`. [First-round record](2026-12-07-kubernetes-basics-module-1.2-round1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

Gemini 4 Neon High provided all six source replies through AGY. Concurrency was one source batch. The table covers the 69 reopened judgments before adjudication.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `7493d3d612e14514a555776dc40537cc` | 9 | 3 | 0 | 0 | 0 |
| 2 | `28235db5baab4cd7a28235a4061d97ab` | 12 | 0 | 0 | 0 | 0 |
| 3 | `c8b11000881d4ed38597cd13b64445ca` | 9 | 3 | 0 | 0 | 0 |
| 4 | `aeaa353ff9ac4be1a541a5b3aac8a153` | 11 | 1 | 0 | 0 | 0 |
| 5 | `29aea8a7163f491b8167ac8b17a9f46a` | 11 | 1 | 0 | 0 | 0 |
| 6 | `30786b99b9774b5593dd89cff6a41261` | 7 | 2 | 0 | 0 | 0 |

## Verdict flips

Five previously supported claims became unsupported on unchanged claim and source digests. Claude Opus 5.5 independently adjudicated each claim in a blind one-claim packet. The five adjudications share unpublished pin `52bd7317da55a7a87871b2c8563858ae218ab568`. The peak adjudication concurrency was two. The combined verdicts retain each decision and its provenance.

| Claim | First round | Fix round | Adjudication | Source quote used in adjudication |
| --- | --- | --- | --- | --- |
| `KB12-010` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | "If the request cannot be authenticated, it is rejected with HTTP status code 401." |
| `KB12-011` | SUPPORTED | UNSUPPORTED | SUPPORTED | "If the request cannot be authenticated, it is rejected with HTTP status code 401." |
| `KB12-012` | SUPPORTED | UNSUPPORTED | SUPPORTED | "If the request cannot be authenticated, it is rejected with HTTP status code 401." |
| `KB12-057` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | "Lists existing kind clusters by their name" |
| `KB12-109` | SUPPORTED | UNSUPPORTED | SUPPORTED | "kubectl diff also gives you a preview of what changes apply will make." |

### KB12-010

First round.

> In its limited scope as a hypothetical Pause-and-predict scenario, Controlling Access establishes that API requests whose credentials fail authentication are rejected with HTTP 401 (Unauthorized) at the API server, independent of running application traffic.

Fix round.

> Supported part: controlling-access states API requests enter Authentication (step 1) and unauthenticated requests are rejected with HTTP status code 401. Unsupported part: the sole assigned source never mentions credential expiration and never states that an expired credential or HTTP 401 returns the string `Unauthorized`.

Adjudication.

> Line 47 is labelled 'Pause and predict', not 'Lesson advice', so it is judged as a factual claim. Its factual content is that a read made with an expired credential returns `Unauthorized`. The only candidate source says that a request that cannot be authenticated is rejected with HTTP status code 401. It does not say that an expired credential fails authentication; the captured text never mentions credential expiry. It also never names the `Unauthorized` response that the learner sees. Equating 401 with 'Unauthorized', and expiry with authentication failure, relies on knowledge from outside the source. So the source is consistent with the scenario but does not establish the asserted behaviour.

### KB12-011

First round.

> Controlling Access establishes that Authentication is step 1 and rejects unauthenticated requests with HTTP 401 before authorization or object retrieval, so the error reflects only request credentials and gives no Pod status.

Fix round.

> Supported part: controlling-access establishes that Authentication is step 1 (examining headers, client certificates, passwords, and tokens) before Authorization and Pod reads, so an authentication failure yields no Pod status. Unsupported part: in full page context answering line 47, the sole assigned source never links credential expiration or `Unauthorized` to Authentication (HTTP 401) rather than Authorization (HTTP 403).

Adjudication.

> Line 52 is unlabelled factual explanation, not lesson advice. The scenario says the read's credential has expired. The source says the authentication step examines the request's headers or client certificate, which is the credential. A request that cannot be authenticated is rejected with 401, and only an authenticated request goes on to authorization and later stages. So the rejection happens at authentication, the error concerns this request's credential, and the rejected list request returns no Pod objects or status. The source does not spell out that the 401 reason phrase reads 'Unauthorized' or mention credential expiry. The claim sentence relies on neither, because the scenario stipulates the expired credential.

### KB12-012

First round.

> Line 54 is explicitly labelled '**Lesson advice.**' and both factual premises (P1-P2) are supported by Controlling Access with no omitted material premises.

Fix round.

> Line 54 carries '**Lesson advice.**' and P2 is supported, but P1 is UNSUPPORTED for credential expiration; a guidance claim with an unsupported premise cannot be SUPPORTED.

Fix-round premise P1, UNSUPPORTED.

> controlling-access confirms unauthenticated requests (examining headers, client certificates, passwords, or tokens) are rejected with HTTP 401 before authorization and Pod reads, supporting invalid credentials; however, neither captured candidate mentions credential expiration.

Adjudication.

> Line 54 has the page's explicit 'Lesson advice.' label, so it is author guidance. The recommendation to refresh the credential and retry one read before changing the workload is a judgment call. Each factual premise behind it is supported by the captured sources. The Controlling Access page says every API request goes through authentication first and that a request that cannot be authenticated is rejected with 401 (P1, P2). An authenticated request must still be authorized, or it gets 403 (P3). That is why the advice says 'authorized' credential. The kubeconfig page says kubectl takes the user's credential from flags or from the user fields in kubeconfig. That makes refreshing the client-side credential the right fix for the retry (P4). No premise is negative.

### KB12-057

First round.

> All tool-specific commands, flags, templates, Bashisms, and the pinned nginx:1.30.8 digest in lab_setup() are verified by the captured Bash, mktemp, docker info, Docker Hub nginx tag, and kind get clusters sources.

Fix round.

> Assigned sources support the Bash builtins/expansions (umask, local, ${TMPDIR:-/tmp}, ${LAB_DIR##*.}, ${suffix,,}, printf, <<<, [[ -n ]], return), mktemp -d with an 8-X template, docker info --format '{{.ID}}' (ID: field and Go template formatting), the pinned nginx:1.30.8 digest, and KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters; however, none of the assigned candidate sources documents grep or its -Fxq and -- options used on line 231.

Adjudication.

> Most of the setup fragment is backed by the captures: Docker documents a Go-template --format and an ID field in daemon info; mktemp -d with an X-run template; Bash ${parameter:-word}, ${parameter##word}, ${parameter,,} case conversion and the <<< here string; KIND_EXPERIMENTAL_PROVIDER=docker; kind get clusters printing one cluster name per line; and the nginx 1.30.8 tag index digest that LAB_IMAGE pins. However, the claim's collision guard depends on grep -Fxq -- (fixed-string, whole-line, quiet match against the cluster list). None of the six candidate sources documents grep or the -F, -x or -q options, so the exact-name check that gates the 'Stop here' branch has no captured support. The fragment as a whole is therefore not fully supported.

### KB12-109

First round.

> Configuration files define Kubernetes objects in versioned source control such as Git, and Server-Side Apply detects conflicts when another manager owns a field.

Fix round.

> Server-Side Apply detecting conflicts when another manager owns a field is supported by Server-Side Apply docs, and storing declarative configuration/desired state in Git is supported by declarative-config and PRINCIPLES.md; however, none of the assigned candidate sources states that the manifest records a proposed change for review.

Adjudication.

> Both sentences on line 179 appear before the '**Lesson advice.**' label, so they are factual, not guidance. Sentence 2: the Server-Side Apply reference defines a conflict as the error returned when an Apply operation tries to change a field that another manager also claims to manage. It says the API server tracks managed fields for this purpose. The quiz scenario is a change to an owned field, which is the case the reference describes. Sentence 1: the declarative-configuration task page defines a configuration file as a file that defines an object's configuration. It says such files are typically kept in source control such as Git, and that kubectl diff previews what apply will change. Together these support the claim that the manifest records the proposed change in a form that can be reviewed before it is applied. The claim says nothing about a particular review process. The OpenGitOps principles are not needed.

## Final finding classes

| Class | Meaning | Claims |
| --- | --- | --- |
| Authentication failure evidence | The captured access-control text establishes HTTP 401 for unauthenticated requests. The disputed coverage concerns credential expiration and the exact client-facing error text. | `KB12-010` |
| Lab prerequisites and operator control | The captured setup references cover tools and the local runtime. The claim also asserts registry visibility and requires exclusive control and pausing after errors. | `KB12-055` |
| Cluster setup command evidence | The setup claim requires evidence for the exact grep invocation used to check cluster names. | `KB12-057` |
| Generated Deployment YAML | The candidates document dry-run and the replicas flag. The claim requires evidence for the exact generated YAML field. | `KB12-066` |
| Container command exit status | The sources describe the container command and shell test. The exercise also relies on kubectl exec propagating the status to the local shell. | `KB12-089` |
| kind control-plane container name | The cited naming code delegates the role value to a constant. The exact container suffix requires a source for that value. | `KB12-097` |
| Lab cleanup and generated files | The claim requires evidence for temporary-directory name matching, removal-command options, and which files the lab creates. | `KB12-101` |

### KB12-010, UNSUPPORTED

Authentication failure evidence. Page line 47.

> Line 47 is labelled 'Pause and predict', not 'Lesson advice', so it is judged as a factual claim. Its factual content is that a read made with an expired credential returns `Unauthorized`. The only candidate source says that a request that cannot be authenticated is rejected with HTTP status code 401. It does not say that an expired credential fails authentication; the captured text never mentions credential expiry. It also never names the `Unauthorized` response that the learner sees. Equating 401 with 'Unauthorized', and expiry with authentication failure, relies on knowledge from outside the source. So the source is consistent with the scenario but does not establish the asserted behaviour.

### KB12-055, UNSUPPORTED

Lab prerequisites and operator control. Page line 209.

> The lesson's prerequisites/cleanup blocks and kind Quick Start support using a Bash terminal with prerequisite tools, a local Docker runtime for kind, and keeping the terminal until cleanup; however, none of the assigned sources proves the exercise's container images are public (and the lesson cannot prove external registry visibility), and the exclusive-control and pause-on-error precautions are unlabelled author operational advice unsupported by the assigned sources.

### KB12-057, UNSUPPORTED

Cluster setup command evidence. Page lines 217–231.

> Most of the setup fragment is backed by the captures: Docker documents a Go-template --format and an ID field in daemon info; mktemp -d with an X-run template; Bash ${parameter:-word}, ${parameter##word}, ${parameter,,} case conversion and the <<< here string; KIND_EXPERIMENTAL_PROVIDER=docker; kind get clusters printing one cluster name per line; and the nginx 1.30.8 tag index digest that LAB_IMAGE pins. However, the claim's collision guard depends on grep -Fxq -- (fixed-string, whole-line, quiet match against the cluster list). None of the six candidate sources documents grep or the -F, -x or -q options, so the exact-name check that gates the 'Stop here' branch has no captured support. The fragment as a whole is therefore not fully supported.

### KB12-066, UNSUPPORTED

Generated Deployment YAML. Page line 289.

> Unlabelled factual claim. Supported parts: 'The last command should print no Deployment' follows from kubectl create deployment --dry-run=client, kubectl apply --dry-run=server, API Concepts Dry-run (no persistence), and kubectl get --ignore-not-found; server dry-run admission errors are supported by API Concepts Dry-run. Unsupported part: 'Find `replicas: 2` in the generated file.' kubectl create deployment documents the CLI flag --replicas and --dry-run=client -o yaml, but no assigned external candidate documents the Deployment YAML field `replicas` (`spec.replicas`) or shows `--replicas=2 -o yaml` emits `replicas: 2`; the reviewed lesson cannot prove external tool output.

### KB12-089, UNSUPPORTED

Container command exit status. Page line 417.

> Assigned sources establish matching Pod names to Node/IP columns (kubectl_get, jsonpath, printers.go), nginx -v printing the version and exiting 0 on success (nginx.8), and shell && / test -r returning exit status 0 or 1 (bash.1.html). However, no assigned candidate source—in particular kubectl_exec—establishes that kubectl exec propagates the container command's exit status to the local shell, leaving the exit-status check for the readable-file test unsupported.

### KB12-097, UNSUPPORTED

kind control-plane container name. Page lines 473–483.

> Partially supported: bash.1.html supports the function, local, conditionals, printf, and return syntax; docker system info supports docker info --format Go templating and the daemon ID field; docker inspect, inspect.md, and inspector.go support --type container --format '{{.Id}}' (with tryRawInspectFallback decoding container JSON containing the Id field); and kind namer.go and provision.go show node containers are named <cluster>-<role> via MakeNodeNamer(cfg.Name)(string(node.Role)) and passed to docker run --name. However, no captured external source defines config.ControlPlaneRole as the literal string "control-plane" or shows that a default kind create cluster provisions a node with that role, so the container name "$LAB_CLUSTER-control-plane" remains unsupported by the captured sources alone (the lesson's own Setup text cannot prove external kind behavior).

### KB12-101, UNSUPPORTED

Lab cleanup and generated files. Page lines 505–513.

> Partially supported: bash.1.html supports the function definition, local, ${parameter:-word}, [[ ... && ... ]], =~ regex matching, for loops, [[ -f ... ]], and return; mktemp(1) confirms mktemp -d creates a temporary directory from a template ending in X placeholders; and the reviewed lesson shows internal consistency with LAB_CLEANED=yes, LAB_DIR, LAB_KUBECONFIG, and $LAB_DIR/web-declared.yaml. However, mktemp(1) does not specify that X placeholders expand strictly to [a-zA-Z0-9], so matching Setup's mktemp -d output against ^.*/kubectl-basics\.[a-zA-Z0-9]{8}$ is unsupported by the captured man page; in addition, no captured sources document rm --, rmdir --, or kind's $LAB_KUBECONFIG.lock file and workspace file set.

The combined verdicts have SHA-256 `210f349e0c419cc3113c376e276b8c5ff07326feba5b176167527626ff78ea6f`. The receipt builder stopped at `KB12-010` with `claim_verdict`. A receipt file is required for `check`.

## Excluded and superseded attempts

The first reply for batch 3 had 20 snapshot digest mismatches. The first reply for batch 6 omitted one character from a snapshot digest. The first adjudication reply for `KB12-057` included an empty guidance premise list on a factual judgment. Each replacement validated.

The PR's first secret scan flagged two copies of a public Docker daemon ID from the captured Docker documentation. The runner requested fresh replies for every claim that quoted a full example ID, including one other occurrence in the same class. The replacements for batches 3 and 6 and the `KB12-057` adjudication used exact source fragments without full example IDs. The runner kept the frozen packets and used the newly validated judgments, including the additional negative for `KB12-055` and the revised adjudication for `KB12-057`. The evidence archive retains the earlier replies. [First secret-scan job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47824690206/job/146647847597)

## Editorial, lab, and deployment evidence

Gemini 4 Neon High reviewed the exact lesson bytes at `56df338f6391174207f2035a95a0722d7d5c425c` and approved with nits. The module scored 33/40 and the lab scored 21/25. The retained reply has SHA-256 `4811639a04e76dad2b9b20004d46fc54e6c6c2b374e87c38662a38de6129b729`. The guidance editorial record approves all 30 guidance IDs for the repaired page digest and has SHA-256 `e6f3cf50942db1178fd18b859e7e0bcdb81a67efc922f256b075d7d90a1ce837`. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4346)

The lab workflow ran on the push to `main` at `3cc10f510a04cafce39f329c8df75e95b1061d0b`. Its sealed index binds the lesson and proof SHA-256 `036a8166d6c7af8c96ca2ed5542801f910a8a1cab8837f631e26e277321195ba`. All 10 blocks passed and all 49 statement digests matched, including the expected timeout for the failure exercise. The seed contains no `lab_run` claims. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47798861631/job/146559452972)

The deployed lesson returned HTTP 200 and passed all five HTML checks at `2026-12-07T10:44:09Z`. The smoke record binds the same page digest to Pages head `e56e4435b3361287d205af767b67b7fe5eed75ba` and has SHA-256 `d88d63d64284ba07b0d692db5e8de4861a9277dc3d6975bfd8f934099b20db6f`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47800568604) · [Smoke record](2026-12-07-kubernetes-basics-module-1.2-fix1-deployed-smoke.json)
