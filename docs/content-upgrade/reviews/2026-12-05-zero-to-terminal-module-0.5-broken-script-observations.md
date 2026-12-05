# Editing Files: observed Bash output for the broken script

This record witnesses what Bash printed when the lab harness ran Part 4 of Zero to Terminal 0.5 "Editing Files". It supports the page's observed-output sentence in "Check your diagnosis". The GNU Bash manual supports the general rule that the sentence relies on: "Bash does not allow unbalanced quotes" (Appendix B). The shared harness `scripts/labs/lab_proof.py` ran the page's blocks in order as an ordinary user, from an empty home. See the [lab proof](../../../scripts/labs/proofs/ztt-0.5-editing-files.json) for the assertions.

## The script

Block 16 (page line 607, block SHA-256 `c3d9a5f8dd53fd99dc543044d0dad12179db6b90dd0141e8c67b420ccab0678f`) writes `broken-report.sh`. With line numbers, the file is:

```text
1  #!/bin/bash
2
3  echo "=== Broken Kitchen Report ===
4  echo "Date: $(date)"
5  echo "Memo follows:"
6  cat kitchen-memo.txt
```

Line 3, the first echo line, has no closing quote.

## The run

Block 18 (page line 643, block SHA-256 `e82c9225c521885577b003ba120be526c3b775b56b38d0b68a059d18e91cbaef`) runs:

```bash
ls -l broken-report.sh
chmod u+x broken-report.sh
./broken-report.sh
```

The third statement failed with exit status 2 and printed exactly this line:

```text
./broken-report.sh: line 5: unexpected EOF while looking for matching `"'
```

The named line is 5. The missing quote is on line 3.

| Run | Bash | Page SHA-256 | Result |
| --- | --- | --- | --- |
| Hosted "Lab proofs on kind", run 47511107655, job 145646333816, PR head `9673f4815bd0f7e729d2ea1d30f0b231bd1a10ed` (#4198) | GNU bash, version 5.2.21(1)-release | `18f5a4fd5010435e3ea311de561e3cc7be88f766ddd8da3cf605f29607676b3d` | The line above, exit 2. All required blocks passed. |
| Local `lab_proof.py run` with a scratch `HOME`, 2026-12-05 (#2278 repair) | GNU bash, version 5.3.9(1)-release | `03ce7a8673c8144a0043bf24e08e72c3e0b6431657605fd1b035a99b18e62dac` | The line above, exit 2. 25 of 25 statements finished, PASS. |

Both page versions have byte-identical blocks: every block SHA-256 and page line in the proof is unchanged. Only prose outside the blocks differs between the two.

The proof now asserts this exact line for block 18, statement 3, so a later Bash that reports a different line or wording fails the lab run. Before this repair, it asserted only two substrings.
