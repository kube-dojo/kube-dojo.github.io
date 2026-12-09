# Modern DevOps 1.2 GitOps source fix round 3

The source receipt refused with `claim_verdict`. claim MD12-C055 is not SUPPORTED (UNSUPPORTED)

Of 83 claims, 82 were supported, 1 unsupported and 0 contradicted. Of 50 guidance premises, 50 were supported, 0 unsupported and 0 contradicted. The census recorded 0 material omissions. Blind adjudication resolved the one verdict flip. [Combined verdicts](2026-12-09-modern-devops-module-1.2-fix-round-3-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4591](https://github.com/kube-dojo/kube-dojo.github.io/pull/4591) at `8ce9d6b98c34040cac9b65225ba9d45234637590`. GPT-6.2 Sol (OpenAI, Codex) authored the repair. The lesson blob is `bf2e4030169ecd4e47e7f2e088f09fdf25caa3ac` and its SHA-256 is `b467668495cf974eeaddc69d9a2b7d707a2b435ced94f3d77ac155931d854c99`. The seed contains 83 claims and 70 sources. Its digest is `sha256:6ae789d409279d7290d4abf9256860e10a212fdef18514f69834cc4cc167182f`. The source packet digest is `sha256:f20718f27deb068f07bb46898987d67c6671d40040cf75422b433eecee8a42e4`.

The parent seed digest is `sha256:f300f3c030dcfb1c4a757221be128210de5dbd3a959a4778325d77f20cb667de` and the prior verdicts digest is `sha256:ead101d012aa81fd1a76f832919ee389ab820d154b20d0b149dc144d60df9b4a`. Main's builder carried 47 judgments and reopened 36. Batch 1 checked lines 441–486 and 526–589 for material omissions. The three batches shared unpublished pin `0d6046e8a21d427e7ce20e4a1a07eed9d170abae`. [Prior verdicts](2026-12-09-modern-devops-module-1.2-fix-round-2-source-verdicts.json)

## Editorial, lab and deployment

Gemini 4 Neon High (Google, native AGY) scored the lesson 36/40 and the lab 22/25. All dimensions met their floors, and all 18 guidance claims were approved. [Editorial record](2026-12-09-modern-devops-module-1.2-fix-3-editorial.md) · [Guidance editorial](2026-12-09-modern-devops-module-1.2-fix-3-guidance-editorial.json)

The main-push kind job tested `8ce9d6b98c34040cac9b65225ba9d45234637590`. Passed artifact `16267399740` has ZIP SHA-256 `f5611729b411e1a03783dcf170b4c3c23561876a7e33d0e7863faf35ecb655a6`. It binds the page and proof SHA-256 `df66019acd53fee1671ad459a997601135d389aac43c67cbefd9adad7d1eba9b` to 6 passed blocks, 56 exercise statement records and 22 verification records. The seed uses 0 hosted-observation candidates. The lab is independent exercise execution evidence. [Run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48267781973/job/148187320183)

The deployed lesson returned HTTP 200 for Pages head `8ce9d6b98c34040cac9b65225ba9d45234637590`. All 5 HTML checks passed. HTML SHA-256 `417d578f8a80d653f2aaceb517908dda0f2bc2e67adddb7c82b5a612b0cacca1`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48267782239) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-fix-round-3-deployed-smoke.json)

## Validated source batches

Claude Opus 5.5 (Anthropic, native Claude Code) supplied every batch in read-only mode at high effort. The validator checked the task and nonce, exact pin, model attestation, sealed reply digest, coverage and every citation against the assigned candidates. It checked quotes within one unredacted source line, including citations on negative judgments and guidance premises.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-md12fix3-b01a` | `ee4216ce42324b48beceace2994fd72e` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-39-md12fix3-b02a` | `8454bcb186aa4d37a4192c41bf3affce` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-39-md12fix3-b03a` | `2a47eaa9475b4014977bf79c6d89b023` | 11 | 1 | 0 | 0 |

### Rejected attempts

All batch replies passed first-attempt validation.

## Finding classes

### Repair-time census

The repair PR recorded these dispositions before the round 3 source review.

| Finding class | Whole-page and seed census | Disposition |
| --- | --- | --- |
| Docker CLI behavior | MD12-G015.P1/P4/P5/P6/P7 (266), MD12-C046 (264–276), MD12-C047 (282–343), MD12-G017.P2/P3 (528), MD12-C057 (533–588), MD12-C045 (262), MD12-C060 (610–652). | Bind the retained Docker CLI `inspect.go` to G015 and declare that omitting the name uses the current context when one is available. C046 and C047 already bind that implementation for the hint and setup call at 276 and 288. G017 also gains the implementation and Docker inspect reference for context recovery and ID checks. C057 calls the same guard and gains the implementation. C045 names a prerequisite and C060 lists references. Neither asserts inspect behavior. |
| Expected command results | MD12-C016 (79), MD12-C049/C050 (365–396), MD12-C051/C052/C053 (404–437), MD12-C054/C055/C056 (443–483), MD12-C063/C064/C065 (489–522), MD12-C059 (602–606). | Bind `kubectl scale` and `kubectl get` to C053. Bind `kubectl get`, rollout status and GNU grep to C050's Task 1 readings. Bind `kubectl get` to C065's live-image readings. C016 already has scale, diff and apply. The actual command blocks and C056 already have their relevant references. C054 and C063 prompt a prediction. C059 states the exercise's success criteria, whose commands and references are in the task rows. No lesson text changes for this class. |
| Source qualifiers | MD12-C010 (54), MD12-C017/C018 (148–150), MD12-C022 (95–101), MD12-C025/C026 (115–117), MD12-C027 (123–125), MD12-C031/C032 (138–139), MD12-C036 (173–203), MD12-C037/C042 (240–242), MD12-C056 (483). | Restore “typically” to ObjectMeta's UID attribution. The PUT limit still scopes the source comment, and the exercise still compares UID values separately. The other checked clauses retain their source qualifications, including the glossary's “generally” and “often”, the admission webhook's “may”, Git's conditional merge-revert wording, Argo CD's defaults and Flux's example-specific timing and recommended minimum. |
| Interactive cleanup | MD12-G008/C042 (211, 240–242), MD12-G017 (528), MD12-C057 (530–588), MD12-C059 (602–606). | C057 covers the cleanup explanation and block, including Kubernetes deletion, kind teardown, recursive repository removal, kubeconfig and sentinel removal, and the empty-workspace check. Bind Git v2.56.1's loose-object writer and GNU `rm`'s terminal-input rule. The recursive call redirects its input after checking the physical path. The PTY test reproduced the old prompt on a real Git object, verified the revised removals and verified the outside-path refusal. G017 keeps the setup terminal advice. C059 is the success checklist. G008 and C042 describe controller pruning in scenarios, with no learner shell removal. |

### Round 3 finding classes

| Finding class | Lesson lines | Adjudicated evidence gap |
| --- | --- | --- |
| Readiness timing after a replica-only change | MD12-C055 (470–480). | The adjudicator found insufficient evidence for the immediate `readyReplicas` counts after applying the replica change and its revert. |
| UID comparison after apply | MD12-C055 (476–478). | The adjudicator found insufficient evidence for the block's UID equality assertion. The `ObjectMeta` comment covers PUT. The UID attribution on line 483 was repaired and passed separately. |
| Command syntax in the evidence | MD12-C055 (461, 472–480). | The adjudicator found missing evidence for the inline JSONPath form and for the `--` argument to `mv`. |

## Blind adjudication

### MD12-C055

Claude Opus 5.5 returned `UNSUPPORTED` at the unchanged claim digest. Gemini 4 Neon High (Google, native AGY) independently returned `UNSUPPORTED` from the one-claim packet. The builder used the adjudicator's judgment.

The batch rationale follows.

> Most commands match their references, but the block asserts readyReplicas = 1 immediately after rollout status following a 2-to-1 scale-down with no template change. Rollout status only watches a rollout until done; no candidate says it waits for terminating Pods to leave readyReplicas, which counts non-terminating Ready Pods. The candidates do not establish that this check passes when it runs.

### MD12-C055, UNSUPPORTED

Page lines 459–481.

> The captured sources do not prove key verification assertions or all invoked syntax. kubectl rollout status only states it watches a rollout until done, without proving .status.readyReplicas equals 1 after scaling down from 2 or 2 after revert. kubectl apply does not establish that .metadata.uid stays equal to $gitops_uid (ObjectMeta addresses PUT). kubectl get omits inline -o jsonpath=<expr> syntax, deferring to an uncaptured page, and mv(1) does not document --.

## Receipt disposition

The builder refused before producing a receipt. The direct ledger check and its in-memory control require a receipt, so they were skipped. The tracked ledger has no new row for this lesson.

A separate raw-source replay verified all 62 retained captures and re-derived both redactions. The Prerequisites lead owns the unresolved source evidence. Source acceptance stays withheld.
