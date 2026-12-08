# Declarative vs Imperative source verification, fix round 2

Claude Opus 5.5 supported 136 of 137 claims in the English lesson. PD12-075 remains unsupported, so the builder refused the source receipt. One batch carried 129 judgments and reopened eight claims. The result has zero contradicted or unreadable claims, zero unsupported guidance premises, zero material omissions and zero unchanged-digest flips. [Combined verdicts](2026-12-08-philosophy-design-module-1.2-fix-round-2-source-verdicts.json)

## Inputs and lineage

The seed repair merged as `3d5f09c98a55f0eddfae25e2382f425b86d20131`. The English lesson blob is `c94b8273fd0c77b0cc01b20c6e8cde24ec01b8f2` and its SHA-256 is `596c58def01d3dbabb92dcb2eb3f8995f8c5bc863c68ac9045e4dd49da622df9` before and after the repair. The canonical seed SHA-256 changed from `81c2564064c4e5ba14aed8f16dc5a3cbf767ec983de0a6bd461fd53aa60f6d22` to `2df3106e1e7e96ad79e2e78ba4db35fefc8527b79c486f03e03ac8168123099a`. The prior verdict set has SHA-256 `791252592ef94c2c28c2b11fb37da903d7e3e28b7905681b2f9c5f5fd2cc7d08`. [Seed repair PR #4462](https://github.com/kube-dojo/kube-dojo.github.io/pull/4462) · [Fix round 1 record](2026-12-08-philosophy-design-module-1.2-fix-round-1-record.md)

Main's builder reproduced packet SHA-256 `6ab4152d84f0c801e1700a800e91394e584f50a53056f2e7b12bf8f0a9c876cf` byte for byte with zero literal gaps, link gaps or waivers. The changed-context census was empty. Six claims reopened because their evidence changed. The seed entries for PD12-041 and PD12-045 are identical across rounds. Their prior judgments pointed to nearby labels, so the batch explicitly rechecked them and confirmed lines 158 and 163. Both remained supported.

## Verifier and retained sources

The verifier was Claude Opus 5.5, the same independent model as fix round 1. Both attempts used unpublished pin `e1b8f7023841f3f82ca714338369ee924809b045` and reduced packet SHA-256 `26dd5040d7aaae4003a898b3958ee1e4d141ee3f4efc99ef3bd6499cb277a2f2`. The first reply's positive verdicts for PD12-075 and PD12-117 omitted quotations for material Bash behavior. The final batch used task `turn-kd-35-pd12fix2-b01-a2`, nonce `edfacf8c728d41ce820b3de893e4b569` and reply SHA-256 `8903261909f28bcd93791650c755e59f606111c042cd8fc327671ca286bc5858`.

The final reply passed validation for its pinned identity, claim bindings, snapshot digests, literal source quotations and advice-label locators. It supported the kind context premise in PD12-072, the Bash suffix and duplicate check in PD12-074, and the Cleanup safeguards in PD12-117. The retained-source replay on the same seed checked 94 external captures and re-derived four redaction spans in two captures with TruffleHog 3.99.0. All 107 factual guidance premises passed, and all 29 final guidance judgments bind to the existing editorial. The combined verdicts have SHA-256 `6b8b80f4212360c8d69a87ad7289334d5ccd9a62db8c5396a1b8547d05efd421`.

## Editorial, lab, and deployment

The lesson digest and all 29 guidance entries match the prior reviewed bytes. The independent editorial scored the lesson 36/40 and practice 23/25, with every dimension at least 4/5. It approved all 29 guidance entries. The editorial reply SHA-256 is `50af056e6c39cd96880c3bcc78cfe3cf6f286c31d6b55b76aa525d02de73c7e2`. The guidance record SHA-256 is `dfbac21f23a06863e3f6738f91d71ecae9b8b385ed0a1f3de6ef6f872a253130`. [Independent editorial](2026-12-08-philosophy-design-module-1.2-fix1-repair.md#independent-editorial)

The lab proof SHA-256 is `b5a2c870315a502742af0f179235047b91eee9abab082c69cb60feda1eabb089` before and after the repair. The successful main-push lab ran at `ac8e35d28f1a901c80177c1d98c5e35c8859ac4b` with the same lesson and proof bytes. It verified nine blocks, 42 learner statements and 23 state checks. The archived `b1s4.json` shows that `decl_setup` exited 0 and printed `namespace/declarative-lab created`. This is evidence for that lab execution. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237514/job/147197338137) · [Lab artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237514/artifacts/16132984658)

Pages deployed the seed repair merge. The live lesson returned HTTP 200 and passed all five exact text checks at `2026-12-08T05:49:53.434919+00:00`. The deployed smoke record SHA-256 is `f20288c85af9b9b42cc70bcfae91308e01e0b16c0f9cee6370ba4af69d3b5920`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47996286071) · [Deployed smoke](2026-12-08-philosophy-design-module-1.2-fix-round-2-deployed-smoke.json)

## Receipt decision

The receipt builder exited 1 with `claim_verdict`, `retryable: false`, and detail `claim PD12-075 is not SUPPORTED (UNSUPPORTED)`. With issuance refused, the direct and overlay ledger checks have no final receipt to evaluate. The first attempt's preliminary candidate and check outputs are retained as diagnostic evidence. The Prerequisites lead owns the remaining source repair and any eventual adoption.

| Class | Claim | Evidence for the next repair |
| --- | --- | --- |
| POSIX extended regular-expression grammar | PD12-075, line 278 | The retained POSIX XBD §9.4 describes bracket expressions and exact repetition with `{m}`. The landed seed attaches that capture elsewhere. PD12-075 has the Bash manual's `=~` rule and needs the POSIX grammar as a candidate. [POSIX regular expressions](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap09.html) |
| Cluster-scoped command and lab output | PD12-075, line 281 | The candidate command reference states that kubectl creates a namespace. The retained v1.37.0 implementation, currently assigned to PD12-069, shows a direct `Namespaces().Create` call. The exact-byte main-push observation records the Setup output. These are candidates for the next binding of the general command semantics and the exercise-specific result. [kubectl v1.37.0 implementation](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_namespace.go) |

### PD12-075, UNSUPPORTED

```text
Missing evidence for two material premises; the rest (kind flags, v1.37.0 image digest, <cluster>-control-plane name, {{.Id}} via raw-JSON fallback, 64-char hex IDs, 'Server Version: %s', here-string to grep -x) is captured. (1) Line 278: bash only says an unquoted =~ RHS is a POSIX ERE via regcomp/regexec, anchored by ^/$; no candidate defines ERE bracket/interval semantics, so [0-9a-f]{64} accepting exactly a 64-hex ID is unestablished (XBD 9.4 uncaptured). (2) Line 281: decl_lab adds --namespace declarative-lab to `create namespace declarative-lab` (a cluster-scoped object not yet created); no capture says kubectl accepts or ignores that flag here, so the expected 'namespace/declarative-lab created' is unestablished. Fix: capture XBD 9.4 and call the create without --namespace (or capture evidence).
```
