# Kubernetes Basics 1.2 small-correction source verification

All 112 claims in the English **kubectl Basics** lesson are `SUPPORTED` with zero omissions and zero verdict flips. The source receipt passed `build_source_receipt check` with `--accepted-base 3467c09fc3f3dac7e227667efac1344a04a249ac --reverify KB12-064 --reverify KB12-065 --reverify KB12-070 --captures-dir` (raw-byte verification and TruffleHog 3.99.0 redaction re-derivation) without any exception.

- Page SHA-256: `sha256:d4485b87a6ccbedf87ca84f8a2fd69289a9df792dce70b8c675ea306dc1a7204`
- Seed SHA-256: `sha256:ecb206ccb51af7941b631bf87241a3a0fc40a1a066554f0df4ea8fb3c94a8f05`
- Line dispositions SHA-256: `sha256:ea0750060f04b45558acca6d54376ae54544426cf0504806b144c1b607a39df0` ([Dispositions](2026-12-26-kubernetes-basics-module-1.2-correction-line-dispositions.json))
- Combined verdicts SHA-256: `sha256:05e4cf3ebcd38c560dce7e7d1111c236cd1394bb5dd05954d9a4703cd46d83b8` ([Verdicts](2026-12-26-kubernetes-basics-module-1.2-correction-source-verdicts.json))
- Source receipt SHA-256: `sha256:cd395074acda8b003cb71ff5f9b780c78b808d0b48cfc32dd962d88738260c0c` ([Receipt](2026-12-26-kubernetes-basics-module-1.2-correction-source-receipt.json))
- Independent editorial review SHA-256: `sha256:f7a67a2cefe8e2ca3e5248f668c6065817137cc0f21642cc0d7ef780913dbbfe` ([Editorial](2026-12-26-kubernetes-basics-module-1.2-correction-editorial-1.md)), guidance record `sha256:d1535c94e80748357ff58ded125404a700407b4875497032c4770d3eaa8ff510` ([Guidance editorial](2026-12-26-kubernetes-basics-module-1.2-correction-guidance-editorial.json))

## Scoped diff and small-correction cascade

The lesson correction was taken over unchanged from draft PR #5009 (`179c6df907c591086f559c9a66fadee92050ab6c`, author `gpt-6.2-sol`, `X-Agent: codex/cto-debtlabs`) and validated against accepted base `3467c09fc3f3dac7e227667efac1344a04a249ac` within allowed lines `218, 223, 235, 237, 470, 479-493, 511` (`check_correction_diff` passed; no other line of the lesson changed).

Initial dry-run lineage before live re-capture targeted 40 re-verified claims and 72 external sources (44 kept). During live re-capture on 2026-12-26 (19 days after the 2026-12-07 acceptance), `manpages.ubuntu.com/manpages/noble/en/man1/bash.1.html` timed out (`curl` exit 28) and was replaced with allowlisted `https://manpages.debian.org/bookworm/bash/bash.1.en.html`, and 44 of the first 71 fetched URLs had changed upstream raw response bytes (`snapshot_digest`), cascading `source_changed` to shared claims. The fixed-point small-correction inventory verified **107 re-verified claims** and carried **5 claims** (`KB12-002`, `KB12-003`, `KB12-004`, `KB12-037`, `KB12-042`), reading **120 sources** (116 external + 4 Git objects) and keeping **5 internal Git sources**.

## Verifier batches (mixed round, parent `cto-debtlessonfix`)

| Batch | Task ID | Run nonce | Verifier | Claims | Duration |
| --- | --- | --- | --- | --- | --- |
| 1 | `cto-debtlessonfix-b1r3` | `d413ea8542204687b347212fa6e55831` | `claude-opus-5-6` (anthropic) | 12 | 164.629s |
| 2 | `cto-debtlessonfix-b2r2` | `b4a37584e4e74e0689daf67063c4eb37` | `gemini-4-neon-high` (google) | 12 | 309.852s |
| 3 | `cto-debtlessonfix-b3r3` | `8df7b15c5091459ab3cb5b6d7603a480` | `claude-opus-5-6` (anthropic) | 12 | 190.603s |
| 4 | `cto-debtlessonfix-b4r3` | `506f092912984e479a0db2363e8ffc18` | `claude-opus-5-6` (anthropic) | 12 | 147.386s |
| 5 | `cto-debtlessonfix-b5r3` | `1b76fd1553854cef81de5e3f19bc2dc3` | `claude-opus-5-6` (anthropic) | 12 | 200.587s |
| 6 | `cto-debtlessonfix-b6r3` | `0b05901077a3481bb904a2c0185552f5` | `claude-opus-5-6` (anthropic) | 12 | 176.943s |
| 7 | `cto-debtlessonfix-b7r3` | `f958bf1d1e4f4540887538c2ee377e1a` | `claude-opus-5-6` (anthropic) | 12 | 151.048s |
| 8 | `cto-debtlessonfix-b8r3` | `37c180a7a080459e81cd391993fea7ea` | `claude-opus-5-6` (anthropic) | 12 | 209.17s |
| 9 | `cto-debtlessonfix-b9r3` | `829e46da53a04d99ab2cdc4bcf232cb4` | `claude-opus-5-6` (anthropic) | 11 | 131.353s |

## Editorial and lab proof

- Independent editorial review (`cto-debtlessonfix-ed2`, `claude-opus-5-6`, family `anthropic`, nonce `428644dafbc141a4bb67249a6b18a5d9`) returned `APPROVE` for the Setup/Cleanup correction and confirmed all 31 `author_guidance` claims at `sha256:d4485b87a6ccbedf87ca84f8a2fd69289a9df792dce70b8c675ea306dc1a7204`.
- Local lab helper regression suite (`tests/test_kubectl_basics_lab_helper.py`): 6 failures / 5 passes on unrepaired `3467c09fc3`, 11/11 passes on repaired `HEAD`; real Bash shell verification confirmed learner `umask` remained `0022` before and after Setup/Cleanup/Remove while `$LAB_DIR` was `0700` and `$LAB_KUBECONFIG` was `0600`.
- Hosted kind lab proof: PR #5009 run `51847931252` job `160293813137` passed on identical `page_sha256` (`d4485b87a6ccbedf87ca84f8a2fd69289a9df792dce70b8c675ea306dc1a7204`) and proof blob `79799d570`; fresh PR and post-merge main runs verify the landed commit.
