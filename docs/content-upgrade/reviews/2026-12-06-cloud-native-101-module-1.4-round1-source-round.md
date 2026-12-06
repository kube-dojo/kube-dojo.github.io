# Cloud Native 101 Module 1.4 source round

The builder refused a source acceptance receipt with `claim_verdict`. The verifier judged all 66 seeded claims. The set contains 54 supported, 12 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.4-round1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4279 merged at `bdd4a423d061d7db31f910ea70e9b684003ae412`. The lesson has blob `192a1ad8127f7eea6425be312051d1bfb655dce0` and SHA-256 `8dcc51a0c2c599e74b05aea16db59bef6e8107f7c9f60803a810e55bfb366b40`. [Repair PR #4279](https://github.com/kube-dojo/kube-dojo.github.io/pull/4279) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.4-cloud-native-ecosystem.md)
- The seed has SHA-256 `af94f9125b8953b3c7e4df38c391b1d99faa04ff856a11c6e3b7425aeb2dfe12` and no parent verdict set. Main's packet builder rebuilt the repairer's packet byte for byte, with SHA-256 `3a162eff62935e65d1ea1d3b2a1827589ed518bb08cfbe2b37d3d147f74499fe`. It binds 66 claims, 5 Git snapshots and 49 external snapshots. All 49 external snapshots reproduced from the retained raw captures with the pinned TruffleHog 3.99.0, including the redactions on one snapshot. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.4-cloud-native-ecosystem.json) · [Repair record](2026-12-06-cloud-native-101-module-1.4-source-repair.md)
- The final independent editorial call accepted the same page bytes at `eaec7dab855fa7218c3601e9c58bee4723ce5eb2`, 35/40 for the lesson and 22/25 for practice. [Final editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4279#issuecomment-7460811636)
- The hosted kind inspection at the same head passed its one required block and one statement. The proof SHA-256 is `65ae29db9157b690806d11dbe0d4e693f5ca0f613a1c412f6a2201936dd575fe`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47672456800/job/146154486768)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47684249255) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.4-round1-source-deployed-smoke.json)

## Repository bindings

Five claims cite committed files other than the lesson. CN14-001 cites `astro.config.mjs`, CN14-003 cites Module 1.3, and CN14-004 and CN14-047 cite `docs/pins/kubernetes.yaml`. On main `ac0d5b62a43423be986adc07c916f6732a568cd5`, those three files keep their seeded blobs. CN14-061 links to Module 1.5. Its seeded blob is `04ed3a63c1bf7c630135bf15698760c14d607a9b`, and main now has `883083d07bc2a04d7e2e18bcfce9beee75a5aeb4`. Module 1.5's title and slug are unchanged.

## Independent source verification

All six batches used the same attested Gemini 4 Neon High identity (Google family) on AGY at high effort. The dispatcher resolved the model from the AGY stream. Page author and repairer are GPT-6.2 Sol (OpenAI family). Each batch was pinned to the unpushed packet commit `a1b221be638c29f5b1a8c3d42d1b530f9ee28c10` and read its matching mounted packet. At most two batches were in flight. Batch 1 also checked the complete lesson for omissions. Every reply was checked for packet binding, claim coverage, candidate sources, snapshot digests and literal quotes before merging.

One defect did not affect any verdict. Batch 3's CN14-032 judgment is negative. Its additional Longhorn source carries a snapshot digest with one inserted character (`fb369e94…` for the captured `fb36e94b…`). The cited quote is literal in that capture, and the builder binds sources only for supported claims. The reply was counted as returned.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `33fe0e9860e143afb308f86250fabdd0` | 7 | 5 | 0 | 0 | 0 |
| 2 | `ef64737aa4094452a291ce1105b506c2` | 12 | 0 | 0 | 0 | 0 |
| 3 | `5c4e677e31674fdc922e11f0c9b10c1f` | 11 | 1 | 0 | 0 | 0 |
| 4 | `e2d5f49128c4499face281fd54ee863f` | 9 | 3 | 0 | 0 | 0 |
| 5 | `570adb36103144428b880a5efe099972` | 9 | 3 | 0 | 0 | 0 |
| 6 | `0996b0d4b7204d13b0ac9b07321224e9` | 6 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `cbe5d595d95005b914ef74c38630a8166b0f86dd5ebb90a96c7b9e261af01b1d`.

## Rulings on the self-cited claims

The repair's review of record asked this round to rule explicitly on CN14-002 and CN14-013 (F-CN14-01). Each claim cites only the lesson's own blob. Every batch prompt carried the same general rule. A page that cites itself supports only claims about its own structure, links, titles or text, and never an external technical fact. CN14-002 was in batch 1. That prompt also had a paragraph that named both claims and asked what the page blob can and cannot establish. CN14-013 was in batch 2. Its prompt did not have that paragraph, because the paragraph was added only to batch 1. The CN14-013 ruling therefore applies the general rule. A later round can request a separate ruling on CN14-013 if the lead requires one.

- CN14-002, lesson lines 8–10, batch 1: `UNSUPPORTED`.

  > The only candidate source is this page's own blob. Under rule 3, the page blob can establish only that the page displays the `[MEDIUM]` and `45–60 minutes` labels and contains a platform design exercise (lines 136-182). It cannot attest that 45-60 minutes is a substantiated completion-time estimate or that `[MEDIUM]` conforms to an external or curriculum difficulty rubric.

- CN14-013, lesson line 44, batch 2: `SUPPORTED`.

  > Internal editorial snapshot-date label and reader caveat scoping this page's own Project snapshot table and linked CNCF project pages, present verbatim in the committed page blob.

## Findings for repair

Each finding gives its class, lesson lines and the verifier's rationale verbatim.

| Class | Meaning | Claims |
| --- | --- | --- |
| A | Missing source for documented behavior. The statement describes product or project behavior that no candidate states. Repair adds a candidate source that states it or narrows the wording. | CN14-006, CN14-041 |
| B | Command behavior without a stating candidate. The statement relies on what a command does or prints, and no candidate documents it. Repair adds a source for the command or its output, or rewords the task. | CN14-045, CN14-046, CN14-049 |
| C | Inference or advice that no source states. The statement gives a recommendation, triage order or design choice that the candidates do not state. Repair rewords to what the sources state or adds a source that states it. | CN14-005, CN14-007, CN14-032, CN14-037, CN14-064 |
| D | Wording the sources qualify. The candidates describe the subject differently from the page. Repair aligns the wording with the sources. | CN14-011 |
| E | Self-cited author metadata (F-CN14-01). The only candidate is the page itself. Repair supplies non-circular evidence, such as an analysis record, or labels the value as an author estimate the source round does not verify. | CN14-002 |

### CN14-002 · Complexity label and time estimate

Lesson lines 8–10. Verdict `UNSUPPORTED`. Class E.

> The only candidate source is this page's own blob. Under rule 3, the page blob can establish only that the page displays the `[MEDIUM]` and `45–60 minutes` labels and contains a platform design exercise (lines 136-182). It cannot attest that 45-60 minutes is a substantiated completion-time estimate or that `[MEDIUM]` conforms to an external or curriculum difficulty rubric.

### CN14-005 · Checkout slowdown triage order

Lesson line 25. Verdict `UNSUPPORTED`. Class C.

> Neither source supports the prescriptive troubleshooting triage sequence (measuring request duration before replacing a network plugin, or investigating the networking layer when Pod-to-Pod packets fail to arrive). OpenTelemetry metrics describes metrics as aggregate statistics contrasted with request tracing for individual requests, and Kubernetes Network Plugins states only that CNI plugins implement the Kubernetes network model without discussing Pod-to-Pod packet loss or slowdown triage.

### CN14-006 · Kubelet and the Container Runtime Interface

Lesson line 27. Verdict `UNSUPPORTED`. Class A.

> None of the four candidate sources mentions the Container Runtime Interface (CRI) or states that the kubelet talks to a container runtime through CRI. Furthermore, Kubernetes Components describes `kube-controller-manager` only as running controllers "to implement Kubernetes API behavior" without stating they "work toward the desired state". Argo CD, OpenTelemetry, and Velero only show external tools for delivery, telemetry, and backup.

### CN14-007 · Evidence to seek for entries without CNCF status

Lesson line 31. Verdict `UNSUPPORTED`. Class C.

> The landscape README and CNCF lifecycle doc support that the repository links to the interactive map categorizing projects and products and that CNCF assigns lifecycle stages to CNCF projects. However, none of the three candidate sources states or recommends looking for a "support policy and evidence of production use" for non-CNCF entries on the map (the README lists GitHub stars, funding, commits, contributor counts, headquarters location, and a clear product description).

### CN14-011 · Archived as the end of the CNCF lifecycle

Lesson line 38. Verdict `UNSUPPORTED`. Class D.

> Both sources support "inactive or low-activity", but neither states that an archived project's "CNCF lifecycle has ended." The lifecycle doc defines Archived as one of the four lifecycle stages ("no longer supported by the TOC or are not recommended for use"), and the archived-projects page states CNCF still provides transition services and that archived projects can be reactivated into CNCF through the normal proposal process.

### CN14-032 · Recovery row of the worked example

Lesson line 97. Verdict `UNSUPPORTED`. Class C.

> Neither candidate source supports this recovery recommendation. Velero's README covers backing up and restoring Kubernetes cluster resources and persistent volumes (not a managed external database backup or verifying a known test order), and the Longhorn CNCF page only describes Longhorn as distributed storage for Kubernetes without supporting deferring distributed storage while a database stays managed.

### CN14-037 · Signing off recovery from a backup job result

Lesson line 111. Verdict `UNSUPPORTED`. Class C.

> The Velero repository README only describes backing up and restoring Kubernetes cluster resources and persistent volumes and replicating clusters to development/testing environments. It does not state that signing off recovery from a backup job result is a mistake or require restoring data in a test environment and reading an expected record.

### CN14-041 · Status and date on CNCF project pages

Lesson line 145. Verdict `UNSUPPORTED`. Class A.

> While the sources cover finding projects in the CNCF Landscape and CNCF lifecycle stages, none of the three candidate sources shows or states that each CNCF project page lists a status and date, nor do they cover support/production-use evidence for unlisted entries or recording ownership, compatibility checks, and provider-switching portability costs.

### CN14-064 · Storage answer in the model review

Lesson line 173. Verdict `UNSUPPORTED`. Class C.

> The sole candidate source is the Velero GitHub README, which covers backing up and restoring Kubernetes cluster resources and persistent volumes. It says nothing about keeping a managed database, deferring a new storage system, repeating a restore drill for a specific test booking, or reading that booking before closing a finding.

### CN14-045 · rm and rmdir in the lab cleanup

Lesson lines 191–212. Verdict `UNSUPPORTED`. Class B.

> The candidate sources document the Bash syntax (subshell, set -e, export, conditionals, printf, trap EXIT), mktemp -d, KIND_EXPERIMENTAL_PROVIDER=docker, docker info --format with the Server ID field, and kind delete cluster --name --kubeconfig, but none of the candidate sources document the external commands rm (rm -- "$lab_config") or rmdir (rmdir -- "$lab_dir").

### CN14-046 · tr and grep in the lab name check

Lesson lines 213–222. Verdict `UNSUPPORTED`. Class B.

> The candidate sources document kind get clusters (listing cluster names one per line) and the Bash constructs (${parameter##word}, printf, LC_ALL, here-string <<<, if, exit), but none of the candidate sources document the external commands tr (tr '[:upper:]' '[:lower:]') or grep (grep -Fxq).

### CN14-049 · kube-apiserver row in the Pod listing

Lesson line 229. Verdict `UNSUPPORTED`. Class B.

> The sources support that kube-apiserver is a control plane component, kind runs kubeadm init, kubeadm writes static Pod manifests (kube-apiserver.yaml) in kube-system, and TablePrinter WithNamespace prints NAMESPACE and NAME columns. However, none of the candidate sources state that the API server static Pod appears in kubectl get pods output with a kube-apiserver- name prefix (appended node name) or explain mirror Pod visibility in kubectl get pods.

The 12 findings require a separate repair under #2278 before the lesson can receive source acceptance.
