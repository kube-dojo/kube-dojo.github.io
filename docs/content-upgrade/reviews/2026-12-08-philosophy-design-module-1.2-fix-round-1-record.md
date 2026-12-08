# Declarative vs Imperative source verification, fix round 1

Claude Opus 5.5 supported 134 of 137 claims in the English lesson and marked three unsupported. The nine batches reopened 98 claims and carried 39 supported judgments. The round returned zero contradictions, unreadable judgments, unsupported guidance premises, omissions or unchanged-digest flips. The builder refused to issue a source receipt. [Combined verdicts](2026-12-08-philosophy-design-module-1.2-fix-round-1-source-verdicts.json)

## Inputs and lineage

[Repair PR #4445](https://github.com/kube-dojo/kube-dojo.github.io/pull/4445) merged at `ac8e35d28f1a901c80177c1d98c5e35c8859ac4b`. This round binds lesson blob `c94b8273fd0c77b0cc01b20c6e8cde24ec01b8f2` and page SHA-256 `596c58def01d3dbabb92dcb2eb3f8995f8c5bc863c68ac9045e4dd49da622df9`. The repaired seed has SHA-256 `81c2564064c4e5ba14aed8f16dc5a3cbf767ec983de0a6bd461fd53aa60f6d22`. Its parent seed has SHA-256 `083e81a044b65095981b6b6788307f5476e16afe5c59b5dcc981b7650ddc39b8`. The committed round-one verdicts have SHA-256 `d1458a73aeabede281ccc655b163c26a8e784139a916ae14d44e4451bf3d23f4`. [Round-one record](2026-12-08-philosophy-design-module-1.2-round1-round-record.md) · [Repair record](2026-12-08-philosophy-design-module-1.2-fix1-repair.md)

Main's builder reproduced packet SHA-256 `b855053821f9ee60ad6d351fd8a7840a78bcce9205b3924c48d4670616752c09` byte for byte with zero literal gaps, link gaps or waivers. Batch 1 checked the whole page, including changed ranges 116–127, 136–147 and 231–510, because the earlier round reported omissions. The nine reduced packets shared unpublished pin `519a7ded987f1beda9f0f4a1fc82b5575cc67c0c`. Two editorial pins and this one source pin left two review heads in the five-head budget.

## Verifier and retained sources

All accepted batches used the same independently attested Claude Opus 5.5 verifier as round 1. Packet bindings, source digests and literal quotations were validated before counting replies. Replay of the combined judgments validated the evidence for all 134 supported claims, all 107 supported guidance premises and the 29 guidance bindings to the editorial record. The retained-source replay checked 94 external captures and re-derived four redaction spans in two captures with TruffleHog 3.99.0.

| Batch | Run nonce | Supported | Unsupported | Omissions |
| --- | --- | ---: | ---: | ---: |
| 1 | `c21c72b9a9bb4d4195e67d8fe3d5211e` | 12 | 0 | 0 |
| 2 | `6c5c4f22b94e463f83b70468e55e45fd` | 12 | 0 | 0 |
| 3 | `0cb442e74b5644aea580a91c2ebc190e` | 12 | 0 | 0 |
| 4 | `650ce427111346b6a0f108c32f68f9b6` | 12 | 0 | 0 |
| 5 | `e58c080a507e4ff3adad595d33e95393` | 9 | 3 | 0 |
| 6 | `ae8dda433b9a4a9da0bb02eec76b0d8b` | 12 | 0 | 0 |
| 7 | `ed2078f86a9447b5adbb853b96154270` | 12 | 0 | 0 |
| 8 | `48efedd1eb3a4e759828cc8298fc1a91` | 12 | 0 | 0 |
| 9 | `b2ec755aa487442b9210c13a2f9e251c` | 2 | 0 | 0 |

Batch 3's first reply, nonce `0deb907c8ea84b7fb773e5ac15d61ed0`, used `judgments` for the required `claims` array. The builder rejected it with `invalid_reply_schema`. The retry on the same packet validated. The archive retains both attempts and their prompts.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the final lesson at 36/40 and the lab at 23/25, with 29/29 guidance entries approved. The reply SHA-256 is `50af056e6c39cd96880c3bcc78cfe3cf6f286c31d6b55b76aa525d02de73c7e2`. The independent guidance record SHA-256 is `dfbac21f23a06863e3f6738f91d71ecae9b8b385ed0a1f3de6ef6f872a253130`. [Independent editorial](2026-12-08-philosophy-design-module-1.2-fix1-repair.md#independent-editorial)

The successful main-push lab ran on the repair merge with the same page and proof bytes. The proof SHA-256 is `b5a2c870315a502742af0f179235047b91eee9abab082c69cb60feda1eabb089`. Artifact 16132984658 records nine passed blocks, 42 learner statements and 23 state checks. The archived output shows that the Deployment UID matches across the first apply and unchanged reapply. The three pre-deletion Pods and three post-replacement Pods share two UIDs. The removed Pod's UID is absent and one new UID is present. The fix-round archive `pd12f1-evidence.tar.gz` retains these checks in `results/main-lab-evidence.json` with SHA-256 `d8d723a41eb755ff61db379ee4aa9f975b599a8828fe51b8f2d6b04290e500a8`. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237514/job/147197338137) · [Lab artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237514/artifacts/16132984658)

Pages deployed `ac8e35d28f1a901c80177c1d98c5e35c8859ac4b`. The live page returned HTTP 200 and passed five exact text checks at 04:10:20 UTC on 2026-12-08, including both baseline UID changes. The smoke record SHA-256 is `b7b4f64f61106ce3bcae80ee0b676b292dd73017b956e3d009ba461ab6469fa3`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237525) · [Deployed smoke](2026-12-08-philosophy-design-module-1.2-fix-round-1-deployed-smoke.json)

## Receipt decision

The combined verdicts have SHA-256 `791252592ef94c2c28c2b11fb37da903d7e3e28b7905681b2f9c5f5fd2cc7d08`. The builder exited 1 with `claim_verdict`, `retryable: false`, and detail `claim PD12-072 is not SUPPORTED (UNSUPPORTED)`. With issuance refused, the direct and overlay ledger checks have no receipt to evaluate. The Prerequisites lead owns the remaining source repair and any eventual adoption.

## Finding classes

| Class | Claims | Evidence gap and next repair |
| --- | --- | --- |
| kind context naming | `PD12-072` | The repair record names the context helper, but the seed assigns the Docker provider constants file. The retained kind kubeconfig helper defines the `kind-` prefix and belongs in this claim's candidates. |
| Bash expansions and conditions in setup | `PD12-074`, `PD12-075` | Add the retained Bash manual to both claims for longest-prefix removal, here-strings and regular-expression matching. The Docker ID evidence for `PD12-075` is supported. |

`PD12-072` and `PD12-075` remain unsupported from round 1. `PD12-074` was previously supported and reopened with changed evidence. The lineage marks all three `source_changed`. The rest of the original 24 negative findings cleared in this round.

## Verifier findings

### PD12-072, UNSUPPORTED

```text
Page lines 250-253: the --kubeconfig, --context and --namespace flags (kubectl get flag list), --kubeconfig file-only precedence, bash -s/-n tests and the command builtin are supported. The helper's correctness also rests on kind naming the kubeconfig context 'kind-<cluster>' (--context "kind-$DECL_CLUSTER"). None of this claim's candidates states that naming: kind constants.go only defines container label keys, and the kubectl/kubeconfig/bash pages say nothing about kind context names. The reviewed page itself is not independent evidence. The kind- prefix premise is therefore unsupported for this claim.
```

### PD12-074, UNSUPPORTED

```text
Lines 264-274: the kind and POSIX parts are supported. KIND_EXPERIMENTAL_PROVIDER=docker selects the Docker provider, 'kind get clusters' prints one name per line, tr [:upper:] [:lower:] maps with tolower, grep -F -x -q does a quiet fixed whole-line match after '--', and kind create cluster accepts --name. The suffix derivation ${DECL_DIR##*.} (bash longest-prefix removal) and the bash here-string <<< are material to the cluster name and duplicate check. No candidate for this claim documents them: the bash manual is not among its candidates, and the POSIX utility-syntax chapter does not cover shell expansion. They remain unsupported here.
```

### PD12-075, UNSUPPORTED

```text
Lines 275-284: kind create cluster has --kubeconfig, --wait and --image flags; the v0.33.0 release lists the exact kindest/node v1.37.0 digest; kind names node containers '<cluster>-<role>' (example kind-control-plane); docker inspect supports --type and --format, and container JSON has an 'Id' field that moby generates as 64 lowercase hex characters; kubectl version prints 'Server Version: %s'; kubectl create namespace NAME exists. Line 278's bash conditional [[ $DECL_NODE =~ ^[0-9a-f]{64}$ ]] and line 280's here-string <<< are bash-specific constructs that gate Setup. No candidate for this claim documents them, because the bash manual is not listed. That premise is unsupported, so the claim cannot be fully supported.
```
