# Zero to Terminal Module 0.8 fix source round

The builder refused a source acceptance receipt with `material_omissions`. The verifier judged all 171 seeded claims. The set contains 167 supported, 4 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 1 material omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.8-fix5-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4272 merged at `57babb7f6c8f777e797a09f7cda2bd9130100593`. The lesson has blob `9e6617854efbd35b45afc8f6e502cbc08da563a7` and SHA-256 `7296f9d89bfc433e734747662441f63065663595b6ebd7a05c4ec83ce626de5f`. [Repair PR #4272](https://github.com/kube-dojo/kube-dojo.github.io/pull/4272) · [Lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md)
- The seed has SHA-256 `92d2fff6699d83d507e6e402a1e31daddb8528d58dc1aff7acbe1036e07e1efc`. Its parent seed SHA-256 is `27c6bd0f22a7847fee2eb1adb4d01f9ebe8041f651e907d3ced853178deb1721`. The previous combined verdicts have SHA-256 `c388a8ee69020b7865987cd25fb3e11c428ca5733b0a4f5c565defa29225fcb7`. [Seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json) · [Prior verdicts](2026-12-06-zero-to-terminal-module-0.8-full-source-verdicts.json)
- The rebuilt packet matched the repair packet, SHA-256 `f077a3fd22aa07bf7c9485bd79049963170d69c265ab540a6fc0fa7fa2624e92`. It carries 43 judgments and reopens 128 claims, for 171 total. All 60 raw external snapshots reproduced. The candidate check used the existing link waiver for S08-003. The verifier judged S08-003 independently. Batch 1 checked the full page because the prior source round found material omissions. The module verifier passed its command-output arithmetic check. [Source repair record](2026-12-06-zero-to-terminal-module-0.8-full-round-repair.md)
- The final independent editorial review approved the same page bytes at 34/40 for the lesson and 21/25 for the lab. Its reply SHA-256 is `a6d4874d8d4e7fa907eca94fc673814254a031c7c58abb35fb0aaec5e485a50d`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4272)
- The hosted proof passed all 12 required statements at the reviewed head. Its SHA-256 is `ec26d42ac6bcbf98aaf1e743b65af44898ae024c80e946364d188cec5cef9b81`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47659503258/job/146113543355)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47661386295)
- [Deployed smoke](2026-12-06-zero-to-terminal-module-0.8-fix5-source-deployed-smoke.json)

## Independent source verification

All 11 new batches used attested Gemini 4 Neon High through AGY on packet commit `4e93136cbc9bace1766185b2e3457e6e728ae06c`. One batch ran at a time. The 43 carried judgments all remained supported. The 128 fresh judgments contain 124 supported and four unsupported. The round has zero verdict flips at unchanged claim digests.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | AGY | `9a65c5f295d04d28a7f855ae27e778fa` | 11 | 1 | 0 | 0 | 1 |
| 2 | AGY | `4eee5ced53a340729b48fbfe8a00aca2` | 12 | 0 | 0 | 0 | 0 |
| 3 | AGY | `7384de6558e847d583247159a30f2401` | 12 | 0 | 0 | 0 | 0 |
| 4 | AGY | `ba5ee5941ae84594823408a75c1abb85` | 12 | 0 | 0 | 0 | 0 |
| 5 | AGY | `9d3602939a404924b2b75d8a8164cffd` | 12 | 0 | 0 | 0 | 0 |
| 6 | AGY | `04281f5e524140f3a866f0db0d52496d` | 12 | 0 | 0 | 0 | 0 |
| 7 | AGY | `e302882c63da4c8f8438ab85a150386d` | 12 | 0 | 0 | 0 | 0 |
| 8 | AGY | `11e8d818728643e59a952f183d3d92f6` | 10 | 2 | 0 | 0 | 0 |
| 9 | AGY | `ab6e224226b44f0098e42092dccf4a56` | 12 | 0 | 0 | 0 | 0 |
| 10 | AGY | `2e1f87030c6d4e9da9f6b5b94c3956b0` | 11 | 1 | 0 | 0 | 0 |
| 11 | AGY | `749a6b30c8de45d497185dccea7ef409` | 8 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `a57206d11df67c9e59a0ef460557910cd934623c5ba77847544e2661430bcdb8`.

## Findings for repair

### S08-142 · Complexity label provenance

Lesson line 14. Verdict `UNSUPPORTED`.

> The sole candidate is the page itself (git-object://9e6617854efbd35b45afc8f6e502cbc08da563a7). Its body shows concepts plus a hands-on SSH exercise, but '[MEDIUM]' appears only on line 14 itself; self-citing line 14 is circular and no non-circular source defines or assigns '[MEDIUM]'.

### S08-108 · SSH configuration output evidence

Lesson line 481. Verdict `UNSUPPORTED`.

> ssh(1) supports -G (print configuration and exit) and -F none (no config files read), and POSIX grep(1) supports grep -E matching an ERE. However, no upstream specification or observed output among the candidates proves ssh -G prints lowercase settings named user, hostname, port, and identityfile: ssh(1) never mentions identityfile or ssh -G output format, and scripts/labs/proofs/ztt-0.8-servers-and-ssh.json is only a proof script's expected output (expect_output/verify), not an upstream spec or observed output.

### S08-109 · SSH configuration output and grep evidence

Lesson line 484. Verdict `UNSUPPORTED`.

> RFC 5737 supports 203.0.113.10 (TEST-NET-3) and ssh(1) supports -F none, -G, -p 2200, -i, and ops@203.0.113.10. However, no candidate for S08-109 documents grep -E (POSIX grep(1) is omitted), and no upstream spec or observed output proves ssh -G emits lowercase user, hostname, port, and identityfile lines (ssh(1) never mentions identityfile or ssh -G output keys, and scripts/labs/proofs/ztt-0.8-servers-and-ssh.json is only a proof script's expected output).

### S08-131 · Lab temporary directory and throwaway key evidence

Lesson line 200. Verdict `UNSUPPORTED`.

> The sole candidate source is scripts/labs/proofs/ztt-0.8-servers-and-ssh.json, a proof specification listing block hashes, expected outputs, and post-block verify checks on $workdir and $workdir/practice_key—not the exercise's actual commands or an observed run—and it never states that $workdir is a temporary directory or that the exercise creates a throwaway key there; the lesson page containing Part 1 is not among this claim's candidates.

### Omission 1 · SSH command syntax and quiz cross-reference

> Line 699: "The remote command you would build for another server follows the same shape as Question 4: options first, then `user@host`." (omitted material SSH command-syntax assertion and internal cross-reference to Question 4 in Solution guidance Part 2)

The four unsupported claims and the omission need a separate repair under #2278 before the lesson can receive source acceptance.
