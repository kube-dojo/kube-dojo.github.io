# Declarative vs Imperative source verification, fix round 4

Claude Opus 5.5 supported 129 of 137 claims. The verifier supported the explicit character list and Docker CLI raw JSON fallback in PD12-075. The claim remains unsupported because the namespace-output candidates omit the core Namespace group and the response type setter. [Combined verdicts](2026-12-08-philosophy-design-module-1.2-fix-round-4-source-verdicts.json)

## Landed inputs and replay

The repair merged as `75c9d74cf385d46bc014e1f54d67732040c1414e`. The lesson blob is `9de60618df9961b6799a67d17a0b37d82d945b76`. The page SHA-256 changed from `596c58def01d3dbabb92dcb2eb3f8995f8c5bc863c68ac9045e4dd49da622df9` to `c572e1b829c25bb8fefc976256483416a08378d1b6367d6adc7f8474ea27baf7`. The seed SHA-256 changed from `69312a32969f51f12006b8bae55d4f862bd44e25d22960fb63b7192e3f6ae228` to `0d518be5284325ba4dc91235309d4b9ec668404ddb36ff220494b7b9f21c6f70`. The round uses the former seed and the round-3 verdicts at SHA-256 `b3cfa7e798c84f250cef850e9f7bf4883580ac8f4afb554fe3e7f772e22df804`. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4476) · [Round 3 record](2026-12-08-philosophy-design-module-1.2-fix-round-3-record.md)

Main's builder reproduced packet SHA-256 `58c85fa41f64c3e453321c8d719ee79d6fb23e626986714a36c785ea808aa2a3` byte for byte with zero literal gaps, link gaps or waivers. The round carried 76 judgments and reopened 61. Batch 1 checked the changed Setup context at lines 231–288 and returned 0 material omissions. The retained-source replay checked 99 captures and re-derived 4 spans on 2 captures with TruffleHog 3.99.0. The combined verdicts have SHA-256 `633e9a8bf98c591c0d048d811672c7a086a17330b64c90bf49192aabed4a2767`.

## Verifier and retained replies

Claude Opus 5.5 (Anthropic, Claude Code) verified all six batches on unpublished pin `8d7c648bfd845b4709ff661d7bc1756241de6146`. The reply validator checked each packet binding, attested model, literal quotation and claim-specific snapshot before counting it.

| Batch | Claims | Task and nonce | Reply SHA-256 |
| --- | ---: | --- | --- |
| 1 | 12 | `turn-kd-36-pd12fix4-b01-a1` · `a7f4978ca4064102b18c57e08024a468` | `ddb9cb24690cbc6f579bda2b40ebdf217d1d0c408a7929ebae829754d557f692` |
| 2 | 12 | `turn-kd-36-pd12fix4-b02-a2` · `6a1c7ec65b9f4de7983552093a9f3029` | `e60ebfd0b60a828b4ca0a3efd9ef47a19cc90ce65648a9a8fe87edd7c2c4c531` |
| 3 | 12 | `turn-kd-36-pd12fix4-b03-a2` · `b1d5a8850c0145c6bc35f2b4022c9ba8` | `a0f3bfc4ea821a5df3b615f30e6cbc27693802f14d8d8f1867f8e8ececef966f` |
| 4 | 12 | `turn-kd-36-pd12fix4-b04-a1` · `4fce87957a0d4e31b634666afa7b7bdc` | `e4bfcdb9dc9fab9e073dc6d8d18e51c5f078eb1c53305a0c0f521d8fa4ca83e0` |
| 5 | 12 | `turn-kd-36-pd12fix4-b05-a1` · `b155c1a7d33b4668ba2e6f237f97ae14` | `37ff6e1fde0b17dcf121285385d6210f15117784aeac9ae526c036cd837835c4` |
| 6 | 1 | `turn-kd-36-pd12fix4-b06-a1` · `9c98eeec06414b589ecd2bed201fa286` | `04bff366fc37703203a13605fd9471041f270d162c758492cfbf827947442f28` |

The first reply for batch 2 used candidates outside the lists for PD12-055 and PD12-057. The first reply for batch 3 used the reviewed lesson as evidence for a guidance premise in PD12-085. Both replies were rejected by validation. The new attempts on the same pin supplied the recorded judgments.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the final page at 36/40 for teaching and 23/25 for practice. Every dimension met its floor. It approved 29/29 guidance entries. The editorial reply SHA-256 is `5dbb6529fcff72454ec8b9a50184a0563ff005fed2f7de1f05b2a18bbfe5020d`. The guidance record SHA-256 is `42e7d24bd989e972052056684fe24257a6b0ba28a578e89f19cceb67f08ddf78`. [Independent editorial](https://github.com/kube-dojo/kube-dojo.github.io/pull/4476#independent-editorial)

The main-push kind lab passed 9 blocks, 42 learner statements and 23 state checks at `75c9d74cf385d46bc014e1f54d67732040c1414e`. The proof SHA-256 is `73c3de14978f1e835cc54d079700e36a2d5ab278f6f197ba9511b5389708e878`. Setup exited 0 and printed `namespace/declarative-lab created`. The statement digest is `sha256:cbe65e0085b45358da456b4bb50f680042a68ad9c0f3d7ab36a6799ffaefb593`. The claim judgments use the source packet's candidate lists. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48013867545/job/147298069028) · [Lab artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48013867545/artifacts/16146644093)

Pages deployed `75c9d74cf385d46bc014e1f54d67732040c1414e`. The live lesson returned HTTP 200 and passed all 8 smoke checks at `2026-12-08T07:56:51Z`, including the revised Setup predicate and closed Transfer feedback. The served HTML SHA-256 is `a82b646fdf8ed7886d800215a8b8ad05de4673461221adcaec80368ff49f7f2e`. The smoke record SHA-256 is `69958b400ca30913bde6d5533a4d9d6a0d9268fc689763c93d6db4c27467f9c3`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48013867718) · [Deployed smoke](2026-12-08-philosophy-design-module-1.2-fix-round-4-deployed-smoke.json)

## Receipt decision

The receipt builder exited 1 with `claim_verdict`, `retryable: false`, and detail `claim PD12-069 is not SUPPORTED (UNSUPPORTED)`. This round recorded 8 unsupported, 0 contradicted and 0 unreadable claims, with 0 omissions and 0 unchanged-digest flips. The independent guidance judgments supported 108/108 premises.

The live ledger has 0 rows for the lesson. With issuance refused, the direct and overlay ledger checks have no receipt to evaluate. The Prerequisites lead owns the remaining source repair and any eventual adoption.

| Evidence gap | Claim | Follow-up |
| --- | --- | --- |
| Complexity rating | PD12-002 | Record the evidence for the lesson's medium rating against the rubric outside the reviewed page. |
| Object identity and rollout health | PD12-057 | Bind sources for object UID, rollout availability and the distinction between an accepted apply and workload health. |
| Namespace output | PD12-069 | Bind the core Namespace GroupKind and kubectl's type setter. A later inventory can also cite the hosted Setup observation as a separate observation claim. |
| kind context naming | PD12-072 | Bind the quick-start context example or the writer that assigns the context name. |
| Temporary name alphabet | PD12-074 | Bind the pinned mktemp alphabet and kind's name constraints. |
| Namespace output | PD12-075 | Bind the core Namespace GroupKind and kubectl's type setter. The revised predicate and Docker CLI fallback are supported. |
| Quoted Bash here-document | PD12-107 | Bind the Bash manual section on here-documents to the first server-side apply block. |
| Quoted Bash here-document | PD12-108 | Bind the same evidence to the competing writer apply block. |

The lesson uses three quoted here-documents. PD12-079 at line 311 has the Bash manual candidate. PD12-107 and PD12-108 at lines 486 and 494 lack that candidate. Both namespace-output claims share the same missing GroupKind evidence.

### PD12-002, UNSUPPORTED

````text
The topic list is supported by the committed repair record: reconciliation, live drift between writers and field ownership are recorded as the lesson's taught content. The `[MEDIUM]` complexity rating has no record or rubric outside the page itself. The repair record's omission census lists title, slug, sidebar order, prerequisites and planning estimate, but not complexity. Citing the page for its own rating is circular. Repair: record the rating and its basis in a committed object, as was done for the planning estimate.
````

### PD12-057, UNSUPPORTED

````text
The kubectl apply reference supports create-if-absent apply to a named resource ("This resource will be created if it doesn't exist yet"), which partly covers the repeated-update-versus-second-object premise. The question also presupposes that a successful repeated apply is distinct from a healthy rollout and that separate evidence (identity, rollout/availability status) can show each. Neither listed candidate, the kubectl apply nor kubectl create deployment reference, addresses rollout or availability status, object UID or separating API acceptance from workload health. The page cannot be used for this, so the rollout-health premise is unsupported by this claim's candidates.
````

### PD12-069, UNSUPPORTED

````text
Most of the line is supported. kind's --kubeconfig writes only the named file (createcluster.go, quick start), and the cluster is reached as context kind-<name> (quick start: `--context kind-kind`). kubectl uses only the --kubeconfig file and then the --context flag (kubeconfig concepts). The version checks print the version.go 'Client Version:'/'Server Version:' lines. The missing premise is the exact expected output. The default no -o path is traced: print_flags.go tries JSON/YAML first, json_yaml_flags.go refuses the empty format, name_flags.go returns the NamePrinter for "", create_namespace.go builds PrintFlags with operation "created" and prints the object returned by Namespaces().Create, and name.go prints "%s/%s%s\n" with the lowercased kind. That gives `namespace/declarative-lab created` only when the printed object's GroupKind has an empty group. name.go prints `kind.group/name` otherwise. No candidate states that Namespace is in the core API group with an empty group name. create_namespace.go uses the symbolic corev1.SchemeGroupVersion.String() on the request object only. The printed object is the server response, which gets its kind from the type setter, and print_flags.go has only a one-line comment for that type setter (typesetter.go is not captured). Repair: add a group/kind candidate (the packet's kubectl reference row `namespacesnsv1falseNamespace` is not a candidate here), the type-setter source, or a hosted observation of this line.
````

### PD12-072, UNSUPPORTED

````text
The guard (-n string, -s file non-empty) and `command` (bypasses function lookup) are in the Bash manual. kubectl uses only the --kubeconfig file and selects --context (kubeconfig concepts), and -n sets the request namespace (kubectl get parent options). The missing premise is the context name. Nothing among this claim's candidates states that kind writes a kubeconfig *context* named kind-<cluster>. helpers.go shows only `return "kind-" + clusterName` for a key that "identifies kind clusters in kubeconfig files", which does not say the context entry uses it, and the rest of kind's kubeconfig writer is not captured. Repair: add the quick start, already in the packet and a candidate for PD12-069/074/075, which has `kubectl cluster-info --context kind-kind`, as a candidate for this claim.
````

### PD12-074, UNSUPPORTED

````text
Most mechanics are supported. ${DECL_DIR##*.} deletes the longest prefix through the last '.' (Bash). LC_ALL=C tr '[:upper:]' '[:lower:]' applies the tolower mapping (POSIX tr). KIND_EXPERIMENTAL_PROVIDER=docker selects the Docker provider (runtime.go). `kind get clusters` prints one cluster name per line (clusters.go). grep -Fxq does a whole-line fixed match with quiet status (POSIX grep), and -- ends options (XBD 12). The missing premise is the character set mktemp substitutes for the X's. mktemp.c delegates to gen_tempname_len, which is not captured, and no candidate gives the alphabet. Without it, nothing shows that the text after the last '.' is the whole random part, or that pd-decl-<lowercased suffix> is a name kind accepts. The lowercasing step assumes uppercase letters can occur. No kind cluster-name validation source is captured either. Repair: capture the tempname alphabet (and, if relied on, kind's name validation).
````

### PD12-075, UNSUPPORTED

````text
Supported: --kubeconfig, a unit-bearing --wait and --image flags (createcluster.go), with the digest-pinned v1.37.0 image (kind release). The container is named via MakeNodeNamer `%s-%s%s` plus `docker run --name` (namer.go, provision.go), and the quick start gives kind-control-plane as an example. For the Docker ID, inspect.go maps --type container to ContainerInspectWithRaw, which returns the raw body. inspector.go falls back to executing the template on the decoded raw JSON. The JSON key is `Id` (container.go json tag), set from container.ID (daemon inspect.go). IDs come from stringid.GenerateRandomID, which hex-encodes 32 random bytes with hextable "0123456789abcdef" (64 lowercase hex). The Bash =~ ERE uses an explicit matching list and {m} for exactly m, anchored by ^ and $ (POSIX XBD 9). Server check: version.go prints `Server Version: %s`, and grep -x matches the whole line. The missing premise is the expected namespace creation output. The default no -o path is traced: print_flags.go tries JSON/YAML first, json_yaml_flags.go refuses the empty format, name_flags.go returns the NamePrinter for "", create_namespace.go builds PrintFlags with operation "created" and prints the object returned by Namespaces().Create, and name.go prints "%s/%s%s\n" with the lowercased kind. That gives `namespace/declarative-lab created` only when the printed object's GroupKind has an empty group. name.go prints `kind.group/name` otherwise. No candidate states that Namespace is in the core API group with an empty group name. create_namespace.go uses the symbolic corev1.SchemeGroupVersion.String() on the request object only. The printed object is the server response, which gets its kind from the type setter, and print_flags.go has only a one-line comment for that type setter (typesetter.go is not captured). Repair: add a group/kind candidate (the packet's kubectl reference row `namespacesnsv1falseNamespace` is not a candidate here), the type-setter source, or a hosted observation of this line.
````

### PD12-107, UNSUPPORTED

````text
All Kubernetes premises are supported: apply creates the absent ConfigMap from stdin, --server-side runs apply on the server, --field-manager names the tracked manager, and data is a string map. Missing premise: the command supplies the manifest through a quoted Bash here-document (<<'YAML' ... YAML) that must deliver the lines unexpanded to kubectl's standard input. None of this claim's candidate sources (SSA, kubectl apply, ConfigMap, types.go, page) documents here-document behavior; kubectl's stdin example uses a pipe, not a here-document. Add the Bash manual (Here Documents) to this claim's candidates.
````

### PD12-108, UNSUPPORTED

````text
Same gap as PD12-107 for this lesson-operator apply. The SSA, kubectl apply, ConfigMap and types.go candidates support the server-side apply, manager name and data field. Missing premise: the quoted Bash here-document (<<'YAML' ... YAML) delivering the manifest unexpanded to kubectl's stdin; no candidate for this claim documents it (kubectl's stdin example uses a pipe). Add the Bash manual (Here Documents) to the candidates.
````
