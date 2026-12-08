# Philosophy & Design 1.2 source verification, fix round 5

Claude Opus 5.5 supported 135 of 137 claims in the English lesson. The packet carried 129 judgments and reopened eight claims. Six reopened claims gained support. PD12-069 and PD12-075 remain unsupported. The receipt builder exited 1 with `claim_verdict`, `retryable: false`, and detail `claim PD12-069 is not SUPPORTED (UNSUPPORTED)`. [Combined verdicts](2026-12-08-philosophy-design-module-1.2-fix-round-5-source-verdicts.json)

## Landed inputs and replay

The seed-only repair merged as `8f4bfb597a9a07da986092444c79ae1cbd763978`. The lesson blob is `9de60618df9961b6799a67d17a0b37d82d945b76` and its SHA-256 remains `c572e1b829c25bb8fefc976256483416a08378d1b6367d6adc7f8474ea27baf7`. The seed SHA-256 changed from `0d518be5284325ba4dc91235309d4b9ec668404ddb36ff220494b7b9f21c6f70` to `3bdeb8191adaa5c91195bcf48ff84400fd71d991cf4d6ee879dee7671e0a751e`. The round uses the former seed as its parent and the round-4 verdicts, SHA-256 `633e9a8bf98c591c0d048d811672c7a086a17330b64c90bf49192aabed4a2767`, as its prior set. [Seed repair](https://github.com/kube-dojo/kube-dojo.github.io/pull/4481) · [Round 4 record](2026-12-08-philosophy-design-module-1.2-fix-round-4-record.md)

Main's builder reproduced packet SHA-256 `d6d60d56a8d3b617a38ccc738ca1bef001d58ad1e4aee864fc1b6e8ce4767735` byte for byte with zero literal gaps, link gaps or waivers. The changed-range census is empty. The separate retained-source replay checked 104 external captures and re-derived four redaction spans in two captures with TruffleHog 3.99.0. The combined verdicts have SHA-256 `9132605d0d84f3b05b4be335a598c4a06bac35f1559c4b315f42957ec5557776`.

## Verifier and disposition

The native Claude Code verifier used the round-4 model and family, Claude Opus 5.5 and Anthropic. The batch ran at unpublished pin `48ec9f531beb4ea1f3c5af7395c5df777fd72ab6` and packet SHA-256 `6f4b13f8a7cbfbccc9c090e4a01a6e0c5c8fcf2b8fc9fc8cc229fa34f2b018d2`. The recorded task `turn-kd-36-pd12fix5-b01-a2`, nonce `f8145c1492a9404481e4367a21f63fb7`, supplied reply SHA-256 `2af32c8ad2557c478ddfd65159e6f07e0a9f61c474d1217f3b02c81369dc7c79`. Validation checked the attested model, pin, packet binding, candidate membership, digests and literal quotations.

The first reply passed structural validation. Its rationale for PD12-075 described a bracket range in place of the literal character list. It also left the typed namespace response and context-name premises inadequately cited. The new attempt used the same pin and verifier identity. Only its validated judgments enter the combined set.

The verdicts contain zero contradicted or unreadable claims, omissions or unchanged-digest flips. All 108 factual premises in the 29 guidance entries carry. The live ledger has zero rows for the lesson. Receipt issuance stopped at `claim_verdict`, so there was no receipt to pass to the live-ledger or overlay check. The Prerequisites lead owns the remaining source repair and any eventual adoption.

| Class | Claim | Evidence the verifier still requires |
| --- | --- | --- |
| Namespace default printer and typed response | PD12-069, PD12-075 | Bind kubectl's default dry-run strategy and `PrintFlagsWithDryRunStrategy`, plus the kubectl and client-go scheme wiring that registers core/v1. The existing candidates cover the core group declaration, response type setter and name printer. |
| kind version output | PD12-069 | Bind kind v0.33.0's version command and display function for the line Setup checks. |
| Docker template lookup | PD12-075 | Bind Go's template struct-field lookup to show why the typed `ID` field does not satisfy `{{.Id}}` before the inspector falls back to the raw map. The verifier supported the explicit Bash character list, generation of the lowercase ID and the raw fallback implementation. |

The class census found the namespace output in PD12-069 and PD12-075. PD12-073 already has its supported judgment for the Setup version guard and carries unchanged. PD12-117 covers the separate Cleanup use of `{{.Id}}` and carries its prior supported judgment unchanged.

## Editorial, lab, and deployment

The lesson digest matches the round-4 independent editorial. The guidance diff across all 29 entries is empty. The teaching score of 36/40, practice score of 23/25, and 29/29 guidance judgments carry. The editorial reply SHA-256 is `5dbb6529fcff72454ec8b9a50184a0563ff005fed2f7de1f05b2a18bbfe5020d` and the guidance record SHA-256 is `42e7d24bd989e972052056684fe24257a6b0ba28a578e89f19cceb67f08ddf78`. [Independent editorial](https://github.com/kube-dojo/kube-dojo.github.io/pull/4476#independent-editorial)

The main-push kind lab passed 9 blocks, 42 learner statements and 23 state checks on `75c9d74cf385d46bc014e1f54d67732040c1414e`. The page and lab proof hashes match the landed bytes, with proof SHA-256 `73c3de14978f1e835cc54d079700e36a2d5ab278f6f197ba9511b5389708e878`. Setup exited 0 and printed `namespace/declarative-lab created`. This is a runtime observation at the recorded pin. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48013867545/job/147298069028) · [Lab artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48013867545/artifacts/16146644093)

Pages deployed `8f4bfb597a9a07da986092444c79ae1cbd763978`. The live lesson returned HTTP 200 and passed 8/8 rendering checks at `2026-12-08T09:28:36.431939+00:00`. The served HTML SHA-256 is `a82b646fdf8ed7886d800215a8b8ad05de4673461221adcaec80368ff49f7f2e` and the smoke record SHA-256 is `f09e3c966aeca5244773d1291ee0409ef0acb10da84b1094dda462f869d8ffcf`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48028785887) · [Deployed smoke](2026-12-08-philosophy-design-module-1.2-fix-round-5-deployed-smoke.json)

## Verbatim negative judgments

### PD12-069, UNSUPPORTED

````text
Supported steps: createcluster.go --kubeconfig 'sets kubeconfig path instead of $KUBECONFIG or $HOME/.kube/config'; helpers.go KINDClusterKey returns "kind-" + clusterName; kubectl_version doc/version.go print 'Client Version: %s'/'Server Version: %s'; NewPrintFlags sets OutputFormat "", JSONYamlPrintFlags rejects "", NamePrintFlags.ToPrinter returns the name printer for case ""; NewPrintFlags("created") supplies the operation; create_namespace.go prints the Create response; name.go prints '%s/%s%s' with lowercased kind when the group is empty and prefixes the operation with a space. Missing premises for 'namespace/declarative-lab created': No candidate shows cmdutil.PrintFlagsWithDryRunStrategy, which create_namespace.go calls on o.PrintFlags before ToPrinter; print_flags.go shows PrintFlags.Complete can rewrite the name printer's operation, so the unchanged 'created' suffix with the default dry-run is unproven. The typed response's group/kind is also unproven: either the Create response keeps apiVersion v1/kind Namespace (no candidate shows this), or the TypeSetter derives it from k8s.io/kubectl/pkg/scheme.Scheme, and no candidate shows that this scheme registers core/v1 (register.go shows only that core/v1 AddToScheme registers Namespace under GroupName ""). Also, no candidate for this claim shows the 'kind version' output format, so the expected kind version-check line (grep '^kind v0\.33\.0') is unsourced.
````

### PD12-075, UNSUPPORTED

````text
Supported steps: the v0.33.0 release lists kindest/node:v1.37.0@sha256:a1ed56cf...; namer.go/provision.go name the node <cluster>-control-plane via docker run --name; system/inspect.go routes --type container to ContainerInspectWithRaw, which returns the typed response and raw body; inspector.go falls back to decoding the raw element into a map; ContainerJSONBase tags ID as json "Id"; daemon inspect copies container.ID; names.go uses stringid.GenerateRandomID, which hex-encodes 32 bytes with hextable "0123456789abcdef", 64 lowercase hex characters matching the page's =~ ^[0123456789abcdef]{64}$ (bash: POSIX ERE); version.go prints 'Server Version: %s'. Missing premises: for the final 'decl_lab create namespace declarative-lab' output 'namespace/declarative-lab created', No candidate shows cmdutil.PrintFlagsWithDryRunStrategy, which create_namespace.go calls on o.PrintFlags before ToPrinter; print_flags.go shows PrintFlags.Complete can rewrite the name printer's operation, so the unchanged 'created' suffix with the default dry-run is unproven. The typed response's group/kind is also unproven: either the Create response keeps apiVersion v1/kind Namespace (no candidate shows this), or the TypeSetter derives it from k8s.io/kubectl/pkg/scheme.Scheme, and no candidate shows that this scheme registers core/v1 (register.go shows only that core/v1 AddToScheme registers Namespace under GroupName ""). In addition, no candidate shows that executing {{.Id}} against the typed InspectResponse (Go field ID) fails, which is the condition for the raw-map fallback.
````
