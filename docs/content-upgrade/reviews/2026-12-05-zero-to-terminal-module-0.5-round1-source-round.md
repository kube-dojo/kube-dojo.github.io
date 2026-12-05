# Source round 1: prerequisites/zero-to-terminal/module-0.5-editing-files.md (landed bytes, not accepted)

The first full source round (section 2 of the [source receipt procedure](../source-receipt-procedure.md)) for Zero to Terminal 0.5 "Editing Files", at the bytes #4187 landed (#2278). The round is complete. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.5-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.5-round1-source-verdicts.json). They are the complete prior set for the page's first fix round.

## Binding

- Page blob `876d8af16f610d0eb372aa506f295b339d7cbfb4`, SHA-256 `9eff105a7db5748478e83c9a161170a43c1dc8e7eb2cbf4bc33da42d248404d7`, on main since `347a87c34`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.5-editing-files.json`, SHA-256 `fde77967b3c16cb886a4e711e5a9af4a449dbb7965957df413430b624f83f48a`: 83 claims, 37 sources, no parent. Author `gpt-6.2-sol` (openai).
- Packet SHA-256 `90e1dff77bc37cca6b53bb38261d2f7e4cc889ce204f3d4be6c3d96d5833e994`, built on main with the candidate code-literal check of #4184 (exit 0). Batch 1 carried the whole-page omission census.
- Combined verdict SHA-256 `428680da518dcbb3da853b5888a1b09db08ac14282f6556fb244f742031b76a6`.
- Run identity: parent task `turn-kd-26-zttround`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only. Each batch was pinned to `01d3deeb38e74f3950c49d88d681074702655459` on the task's own branch, whose tree equals main `780fa9af9`. At most three batches were in flight.

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---:|---|---|---:|---|
| 1 | `turn-kd-26-zttround-r05-b01` | `c21d63cea4064eab8869711a816a458b` | 376.9 | 11 S, 1 U, 5 omissions |
| 2 | `turn-kd-26-zttround-r05-b02` | `6733876f6d6c46af83b4f66edda4d1dc` | 343.9 | 6 S, 6 U |
| 3 | `turn-kd-26-zttround-r05-b03` | `93816d578e024c738f101ac717ec3f35` | 371.0 | 8 S, 4 U |
| 4 | `turn-kd-26-zttround-r05-b04` | `5bc96089348b4fa5b523838225bc12f4` | 558.4 | 9 S, 3 U |
| 5 | `turn-kd-26-zttround-r05-b05` | `efff32ce7df947188b544ae0403ab260` | 341.0 | 8 S, 4 U |
| 6 | `turn-kd-26-zttround-r05-b06` | `c3429708326947cd8b25312d9e3b6fe2` | 410.6 | 12 S |
| 7 | `turn-kd-26-zttround-r05-b07` | `549eef846a004c8c8f796ca155f9b3be` | 373.5 | 9 S, 2 U |

Every batch settled `done` on its first launch.

## Result

83 claims: 63 SUPPORTED, 20 UNSUPPORTED, 0 CONTRADICTED, 0 UNREADABLE. Batch 1's whole-page census reported 5 omissions. The receipt builder refused: `{"status": "material_omissions", "retryable": false, "detail": "verifier found omitted or unreviewed material claims"}`. The 20 unsupported claims would also refuse it (`claim_verdict`).

### Unsupported claims by class

| Class | Claims (line) | Verifier's gap (summary) |
|---|---|---|
| A. nano default key bindings and screen text that the admitted manuals do not state | E05-018 (126), E05-020 (132), E05-025 (146), E05-026 (160), E05-027 (170), E05-028 (172), E05-035 (241), E05-078 (341) | The `nano(1)` and `nanorc(5)` captures define the functions (`writeout`, `exit`, `whereis`). They do not list the default bindings or the two help lines. They describe a modified marker only under `--stateflags` or `--minibar`. They do not describe the exit prompt's choices or that Enter confirms the file name. `nanorc(5)` points to the nano cheatsheet for default bindings. |
| B. `ls -l` mode layout without a capture that defines it | E05-041 (292), E05-042 (296), E05-052 (386) | The GNU `ls` capture is the 10.1 overview node and omits "What information is listed". The coreutils FAQ uses `ls -l` without defining the permission characters. `chmod u+x` itself is supported. |
| C. Command behavior or a message with no admitted source | E05-014 (83), E05-016 (101), E05-045 (328), E05-058 (660), E05-059 (704), E05-085 (655) | Per claim: `cat` failing on a missing file; nano creating the file on write-out; `ls -a` showing `.` and `..`, and a new directory holding only those; Bash naming the end of file for an unterminated quote; `sed` line address `3` and the `$` anchor; `rm` not using a desktop trash. For E05-085, the lab proof asserts only `unexpected EOF`, not that the message names the script or says "unexpected end of file". |
| D. General statement with no source | E05-008 (39), E05-051 (365) | No candidate states that one file name can exist in several directories or machines, or that file extensions are human conventions. |
| E. External statement backed only by an internal record | E05-017 (103) | The only Pico evidence is an internal review note (`2026-10-26-editing-files-p02c.md`). `nano(1)` says only that nano is inspired by Pico. |

### Omissions (batch 1 census)

| Line | Statement the verifier found unclaimed |
|---:|---|
| 89 | The plain Ubuntu playground link and its description (E05-072 covers only the following `su -` sentence) |
| 111 | The nano menu changes with version, terminal width and configuration |
| 252 | YAML indentation changing a Kubernetes manifest's meaning |
| 281 | New files are created readable and writable but not runnable, and that default is a security feature |
| 363 | Common Mistakes row: nano writes only when told to, and `Y` at the exit prompt saves |

## Disposition

This round does no repair. Its negatives go to the lane driver (turn-kd-26). A fix round reseeds with this set's seed as parent and passes this verdict set as `--prior-verdicts`. No LEAD ACCEPT request follows. No Daily Dojo pack follows either.
