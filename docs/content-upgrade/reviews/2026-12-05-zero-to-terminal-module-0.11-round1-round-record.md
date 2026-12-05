# ZTT 0.11 source verification round 1

The source receipt builder refused a receipt for **Your First Server** after all ten batches completed. The verdicts contain 100 supported claims, nine unsupported claims, one contradicted claim and one omission. The complete [verdict set](2026-12-05-zero-to-terminal-module-0.11-round1-source-verdicts.json) is the prior set for the next source round under #2278.

## Frozen inputs

- [Repair PR #4230](https://github.com/kube-dojo/kube-dojo.github.io/pull/4230) landed at 55ebf8c8e08a92b1ecc740a0290cb9277a7065c7. The [English page](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.11-your-first-server.md) has blob cc28a1f48513ed136e92461fad820f3a4f9adf44 and SHA-256 9248b30874fff9d0d42b09298bd8007e38d3a0cc89ac58046af4fbb8cb794501.
- The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.11-your-first-server.json) has SHA-256 2cdff1fc4a037bc4d6fb1298b71dd45d7ca8a74b324ce562ec2858ad217ec733. The OpenAI seed binds 110 claims, 43 retained web captures and seven Git objects. This was the first source round.
- Main's builder reproduced packet SHA-256 0683e6f19136c75656a1c42a202157724c6cbc60f8eb93202ce07e23f6ffc040 byte for byte. The literal check from #4177 and the link check from #4205 reported zero gaps and zero waivers. The local module verifier passed its command-output arithmetic check. Direct HTTP checks returned 200 for all six source URLs.
- The published verifier baseline fed055290c270f107ffaccc53693b1e50a6c59d9 has the same tree as main f46d94c6b263eaa1ed699a3dbdd029cd7a5f305c. The local pin e79daa47433a276cdff40bfe6ec48d132a19662c adds the ten batch packets to that baseline. The page and seed bytes match across all three revisions.

## Independent batches

The ten replies used one attested verifier, Claude Opus 5.5 (Anthropic), in native Claude Code on the same local pin. Batch 1 checked the whole-page census. The reply digests matched their dispatch results. The first launch for batch 1 ended before provider execution. Batch 3's first reply used a Markdown fence and refused parsing. The same seat supplied a schema-bound replacement on the same packet.

| Batch | Run nonce | Provider seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 82f4172dba9e4764a5c6f9a840dde024 | 275.543 | 11 | 1 | 0 | 1 |
| 2 | e5d0c7281c0347dfa4b86079079846f8 | 239.988 | 10 | 2 | 0 | 0 |
| 3 | 55790a0591f74d35ad0d8fa0dccd5564 | 216.831 | 12 | 0 | 0 | 0 |
| 4 | 55d5b800c9dd4e8aa925a4b1d40bbca9 | 198.016 | 11 | 1 | 0 | 0 |
| 5 | fd941d20b29b4e2083ce445789e526ce | 320.736 | 12 | 0 | 0 | 0 |
| 6 | 45ac48b66b9c439984f615ca1e66eff6 | 217.807 | 10 | 2 | 0 | 0 |
| 7 | 0d46cc8d914841c88eb31d1ef5df8124 | 125.857 | 11 | 1 | 0 | 0 |
| 8 | 2c882a9f682e4bfda61074f2596cab4b | 186.465 | 10 | 2 | 0 | 0 |
| 9 | 787c48001cbf41a58ac5c045606dba10 | 157.782 | 12 | 0 | 0 | 0 |
| 10 | 11ae3c762ecc4513812eeabe3f72092d | 58.031 | 1 | 0 | 1 | 0 |

## Refusal and repair evidence

The receipt command exited 1 with material_omissions. The combined verdicts have SHA-256 708a6d8a5dbb9ccf25df89eb4c12e683e96cdaf1a56a4172adcce10aa508b71e. A read-only probe checked the complete packet binding, validated the source references and literal quotes on all 100 supported judgments, and rebuilt all 43 external captures.

| Item | Page line | Verdict | Class | Verifier finding |
| --- | ---: | --- | --- | --- |
| S11-002 | 8 | Unsupported | Lesson metadata | The track index calls this the capstone. The verifier found no candidate assigning the medium complexity rating. |
| S11-018 | 57 | Unsupported | Port assignment | The SSH and HTTP candidates support the protocols' roles. The verifier found a gap in support for the separate port claim. |
| S11-022 | 61 | Unsupported | Port assignment | The candidates support HTTP port 80 and restricted inbound access. The verifier found a gap in support for SSH port 22. |
| S11-046 | 137 | Unsupported | Image platform selection | The digest and image index are supported. The verifier found a gap in how Docker selects the matching platform from that index. |
| S11-062 | 173 | Unsupported | Command output | The cmp reference covers byte comparison and a zero exit status on a match. The verifier found a gap in support for silence on a match with the flags shown. |
| S11-070 | 202 | Unsupported | Restart behavior | The storage driver evidence supports the file surviving a container stop. The verifier found a gap in support for the original port mapping returning on start. |
| S11-075 | 219 | Unsupported | Cleanup scope | The candidates cover container removal and temporary directory creation. The verifier found a gap in support for the host's demo files remaining after container removal. |
| S11-086 | 243 | Unsupported | Interactive keys | The candidates cover service state and the pager. The verifier found a gap in support for q exiting the pager. |
| S11-091 | 254 | Unsupported | Interactive keys | The verifier found a gap in support for nano's complete Ctrl+O, Enter and Ctrl+X sequence. |
| S11-110 | 217 | Contradicted | Retry diagnostics | The verifier found support for retrying refusals and resets. It interpreted the captured curl manual's silent and show-error options as suppressing the intermediate diagnostic when the final request succeeds. |
| Omission | 92, 155, 180 | Census finding | Default image content | The lesson treats the default nginx index as a welcome page. The census found a missing claim about that content. S11-057 covers the document root. |

The S11-110 source judgment and the repair's observed loopback probe disagree about intermediate diagnostics. The repair recorded a reset diagnostic, exit code 0, HTTP 200 and a matching body after a retry. The combined verdicts preserve the source judgment and its rationale. The repair can bind evidence that accounts for the observed output with the flags on the frozen page. [Repair record](2026-12-05-zero-to-terminal-module-0.11-source-repair.md#repaired-bindings)

## Evidence at the same page bytes

- The final editorial returned APPROVE_WITH_NITS at 34/40 for the lesson and 21/25 for the lab. Its reply SHA-256 is 8edfc867a88d704438dbfa683848afebd1cd9438459b19b4e8f813f05ccb4def. [Final repair evidence](2026-12-05-zero-to-terminal-module-0.11-source-repair.md)
- The required local lab passed 20 of 20 statements in nine blocks. Six blocks need an authorized cloud VM. The proof SHA-256 is 1025dd88cd2f9b22b255c11ed7953423d6b2cb0f730c2651e7e3506d5f58a7f3. [Main lab run 47565879714](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47565879714/job/145817393167)
- Pages deployed the repair merge in run 47565879715. The live smoke checked the same page bytes on the later successful deployment f46d94c6b263eaa1ed699a3dbdd029cd7a5f305c and recorded HTTP 200 and five of five exact strings. [Repair Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47565879715) · [Smoke record](2026-12-05-zero-to-terminal-module-0.11-round1-deployed-smoke.json)

The next step for this lesson is a separate repair under #2278. Whole-page acceptance remains pending.
