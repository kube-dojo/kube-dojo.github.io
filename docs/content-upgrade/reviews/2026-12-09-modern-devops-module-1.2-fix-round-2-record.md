# Modern DevOps 1.2 GitOps source fix round 2

The source receipt refused with `claim_verdict`. The first unsupported claim was `MD12-G015`. Of 83 claims, 79 were supported, four unsupported and zero contradicted. Of 50 guidance premises, 49 were supported and one unsupported. The census found zero material omissions. Both claims rechecked at unchanged digests stayed supported, so no flip required adjudication. [Combined verdicts](2026-12-09-modern-devops-module-1.2-fix-round-2-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4582](https://github.com/kube-dojo/kube-dojo.github.io/pull/4582) at `61ebc91be6d8f5ded2a306fcc58a0b7778c13134`. The repaired lesson has 654 lines, Git blob `70fb9c16cd886041a08ae73e5df0d5ff425c3833` and SHA-256 `8b2932433fdcdfb6e652435a8ebf13750eff91d1294918a25723c147cdba9d27`. The seed has 83 claims and 68 sources, with SHA-256 `f300f3c030dcfb1c4a757221be128210de5dbd3a959a4778325d77f20cb667de`. Grok 4.7 (xAI) authored and repaired the lesson and seed. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.2-gitops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.2-gitops.json)

The parent seed SHA-256 is `4d628b5407d4f73cd6b5e85156b465ee558a07bc5edc4fda1a51ffb4479c0a5c`. The parent verdicts SHA-256 is `d9be272aeedcba5e51a6b3f5116243c16ead5576e734ea5e6f90f6ad0e0cfec7`. Main's builder rebuilt the repair packet byte for byte with SHA-256 `e48eef6f79594366a6475a51ed0ec0c29d5cb1183618938868e08aed2c95e391`. It carried 47 judgments and reopened 36, including 34 with changed sources and two affected by edits in surrounding text (`MD12-C045` and `MD12-C047`). No claim was removed. The three batches matched the repair plan and shared the unpublished pin `87ef60a4961d5a7f0cd6122019aca9a58abadc7e`. Batch 1 checked lines 260–346 and 441–486 for omitted claims and premises. The capture replay used the original metadata for all 60 retained upstream captures and re-derived both redactions. [Parent verdicts](2026-12-09-modern-devops-module-1.2-fix-round-1-source-verdicts.json) · [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

Gemini 4 Neon High (Google, native AGY) scored the repaired bytes 34/40 for the lesson and 22/25 for practice. Every dimension scored at least 4. Its guidance record binds the repaired digest and approves all 18 advice claims for teaching. [Editorial record](2026-12-09-modern-devops-module-1.2-fix-2-editorial.md) · [Guidance editorial](2026-12-09-modern-devops-module-1.2-fix-2-guidance-editorial.json)

The main-push kind job `148109394960` passed on repair merge `61ebc91be6d8f5ded2a306fcc58a0b7778c13134`. The ZIP for artifact `16258198765` has SHA-256 `c90ec500070fe9e957a36acbcf224bdee223720f0cd65aff2e93faba2ca2cad4`. Its sealed manifest and lesson index bind six passed blocks, 56 exercise statement records and 22 verification statement records to the repaired page and to `scripts/labs/proofs/md-1.2-gitops.json`, SHA-256 `b69fce3132c7038463ebe3cedb72f0dfc4d91c600574247efd82c2111cd6c81d`. The seed has zero `lab_run` candidates. The hosted job establishes practice execution independently of the source judgments. [Lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48247467332/job/148109394960)

The deployed lesson returned HTTP 200 on Pages head `3f4d775791aa7fc8dcecfe1601b238158a279bd8`, whose page bytes match the repair. All five HTML checks passed, including the revised Bash recovery sentence, the UID wording and the next-module link. The HTML SHA-256 is `7a510672bff4ca01d6f19778053568cebb7b7f99e494d58ea8ff02a09933ba84`. [Pages run 48247633137](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48247633137) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-fix-round-2-deployed-smoke.json)

## Validated source batches

Every accepted batch used attested Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort. The runner verified the task ID, nonce, pin, reply digest, packet binding, coverage and every supplied citation, including negative citations and premise citations. The citation check requires an exact candidate digest and a literal quote within one unredacted source line. At most two batches ran at once.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-md12f2round-b01a` | `c4ab957692b9451ca8547dc7b0599aed` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-39-md12f2round-b02a` | `473935b112b5473886c2b21ca3d7a14f` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-39-md12f2round-b03b` | `8df6c5e65e994d398964c98c2f4e882c` | 9 | 3 | 0 | 0 |

### Rejected attempts

- `turn-kd-39-md12f2round-b03a` (nonce `de11c33f5976474b8ebbf9a759db2d74`) failed `attempt_invalid` at `MD12-C050`. It cited sources outside the assigned candidates on that claim and on `MD12-C051`, `MD12-C052`, `MD12-C053` and `MD12-C055`. The replacement passed the candidate check for all 12 judgments.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD12-G015, UNSUPPORTED

Page line 266.

> P1-P6 are supported and the order (fresh shell, unset DOCKER_HOST, setup; same shell, unset DOCKER_CONTEXT, inspect, context use if needed, setup) fits the guard. The advice relies on an implied premise, P7, that a bare docker context inspect reads the current context. None of G015's candidates establishes it, so the row stays unresolved.

### MD12-G015.P7, UNSUPPORTED

Page line 266.

> Implied by 'run docker context inspect and read the endpoint host'. G015 candidates show CONTEXT optional and only a by-name example; none says what the bare form inspects. inspect.go (CurrentContext()) proves it but is not a G015 candidate.

### MD12-C053, UNSUPPORTED

Page line 437.

> Diff exit 1, the preview not applying, and apply restoring the file's count are supported; UID comparison and no delete match page lines 420-435. But "the live spec is 5" depends on kubectl scale behaviour, and kubectl_scale is not among this claim's candidates; only the page itself asserts it (circular). Unseeded premise: scale sets the live spec.

### MD12-C056, UNSUPPORTED

Page line 483.

> Revert, separate apply steps, live counts and the observed UID comparison are supported, and the page correctly separates the PUT comment from apply. But it reports ObjectMeta as saying uid "is generated by the server on successful creation"; the source says "typically generated". The attributed statement drops a material qualifier.

### MD12-C057, UNSUPPORTED

Page lines 530–586.

> Flags check out: grep -Fx/-Fxq, tr [:upper:]/[:lower:] case pair, docker info .ID, inspect --type container .Id, kind get/delete with --name/--kubeconfig, delete --ignore-not-found, rmdir on empty dir. Gap: rm -r without -f prompts for unwritable files when stdin is a terminal; Git writes object files read-only (unseeded), so unattended repository removal in the interactive setup terminal is not established.

## Finding classes

| Class | Unsupported items | Related page and seed evidence | Smallest repair |
| --- | --- | --- | --- |
| Bare Docker context inspection in the setup advice | `MD12-G015`, implied premise `MD12-G015.P7` | Line 266 omits a context argument, as do the formatted invocations on lines 276 and 288. The broader recovery claim `MD12-C046` and the setup claim `MD12-C047` already bind the retained Docker CLI `inspect.go` snapshot. `MD12-C060` lists the inspect manual. | Bind that existing snapshot to `MD12-G015` and declare the premise that an omitted context argument reads the current context. |
| Evidence for the live count after `kubectl scale` | `MD12-C053` | `MD12-C051` explains scaling on lines 404–414. `MD12-C052` runs and checks it on lines 420–435. Both bind the retained `kubectl scale` reference. The explanation on line 437 repeats the resulting live count, and `MD12-C053` lacks that candidate. | Bind the existing `kubectl scale` reference to `MD12-C053` and keep the live-count check. |
| Qualifier in the ObjectMeta UID attribution | `MD12-C056` | Task 1 captures the UID on line 389. The checks at lines 432 and 478 compare the live UID with that value. Line 483 is the sole attribution of UID creation to ObjectMeta. Its retained comment says “typically generated”. | Restore “typically” in the line 483 attribution. Keep the PUT limitation and the separate observed UID comparison. |
| Recursive cleanup in the interactive setup terminal | `MD12-C057` | `MD12-G017` sends the learner back to the setup terminal. Line 574 removes the guarded repository and lines 580–581 require an empty workspace before reporting success. Line 604 asks the learner to confirm removal. The hosted job exercises its own execution environment. | Explain that interactive removal can prompt on unwritable Git objects and how to confirm the guarded cleanup. Bind Git's object-file mode and the removal tool's prompt behavior. Verify the revised instructions in an interactive terminal. |

## Residual

The Prerequisites lead owns the four repair classes. The receipt command exited 1 with `claim_verdict` before writing a source receipt. The record leaves source acceptance withheld. The archived replay inputs preserve the accepted judgments, the rejected attempt and the existing capture metadata.
