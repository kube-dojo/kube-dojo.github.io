# Networking source round 1

The source round for Zero to Terminal 0.7, "What is Networking?", completed on the page bytes merged in #4222. Claude Opus 5.5 supported 176 of 184 seeded claims and found eight unsupported claims and five omissions. There were zero contradicted or unreadable judgments. The builder refused a source receipt with `material_omissions`. The [combined verdicts](2026-12-05-zero-to-terminal-module-0.7-round1-source-verdicts.json) are the prior set for the next fix round under section 3 of the [source receipt procedure](../source-receipt-procedure.md).

## Evidence binding

- Page `src/content/docs/prerequisites/zero-to-terminal/module-0.7-what-is-networking.md`, blob `216d50023bd4e6982a730dc19c7671248f2d9716`, SHA-256 `f92d586a5a4417018396cbb02b320984d67e6d17eefefcad6091d111f12e03e6`, at main `16dac25b4285e6af28dd2e9581ad57251c569f91`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json`, SHA-256 `124e9a15ca3b5bb4082bfececed0acaf2bb1f2b03ebdf4a22a0fd8ec7ac6e6b9`. The author was GPT-6.2 Sol (OpenAI). The seed contains 184 claims and 61 sources, comprising 54 retained web captures and seven Git objects. This first source round had no prior set.
- Packet SHA-256 `85c9d75cddb19776eca6ee0cf6e884279388335b8eafd6a2dfb70f15a591dfb7`, 3,851,421 bytes. Main's builder reproduced the retained packet byte for byte. The #4177 literal check and the #4205 link check found zero gaps and used zero waivers. The local module verifier passed at T0 with live source reachability omitted because this round uses frozen captures.
- Combined verdict SHA-256 `10edc5fc8c4825f38215aa4fcfa4e2add5b917f7bd233390baefdd8690992f7d`. The published JSON lists snapshot digests before source URIs to resolve a TruffleHog false positive on the public N07-167 checksum. Its parsed object equals the builder output, whose SHA-256 is `4d54b065528d6a8b5669cb240eae29b895276d008e13d3ceda7ff5c55e8a750d`.
- Run `turn-kd-28-rounds2`. The same independent verifier, Claude Opus 5.5 (Anthropic, native Claude Code), reviewed all 16 batches read-only. Each used pinned commit `2aaddc12e6b62eeb6540ee8a54840c0349108b02`, whose tree equals the frozen main commit. The run had at most three active batches.

## Batches

| Batch | Task | Run nonce | Seconds | Supported / unsupported / contradicted | Omissions |
|---:|---|---|---:|---|---:|
| 1 | `turn-kd-28-r2-ztt07-b01-r2` | `5a5948c14cbc45cd99d02dd1d0ec388b` | 227.2 | 12/0/0 | 5 |
| 2 | `turn-kd-28-r2-ztt07-b02-r2` | `f8042f0785a845eb8c0f51d06f9a1535` | 208.6 | 11/1/0 | 0 |
| 3 | `turn-kd-28-r2-ztt07-b03` | `a4d1c7eef92e4429b9e60e02f9e8021a` | 236.8 | 12/0/0 | 0 |
| 4 | `turn-kd-28-r2-ztt07-b04` | `5a8480f4e2b64ec5a95443ebbee767b4` | 218.2 | 12/0/0 | 0 |
| 5 | `turn-kd-28-r2-ztt07-b05` | `9da5519bdfd14d48942fbf836b7cb707` | 241.6 | 11/1/0 | 0 |
| 6 | `turn-kd-28-r2-ztt07-b06` | `6307a1875c65439891d6a73b2711daf5` | 285.3 | 9/3/0 | 0 |
| 7 | `turn-kd-28-r2-ztt07-b07` | `f3c6a6e0f045418498e449a46442ab3c` | 234.5 | 11/1/0 | 0 |
| 8 | `turn-kd-28-r2-ztt07-b08` | `737eb46ee7c84f458ff33e617b9049fe` | 302.7 | 12/0/0 | 0 |
| 9 | `turn-kd-28-r2-ztt07-b09` | `cf980c4bdc9c4a75be9badc75d242b02` | 222.2 | 12/0/0 | 0 |
| 10 | `turn-kd-28-r2-ztt07-b10` | `2ff6b1c4fa7445e59f9eb966c3bc179b` | 261.0 | 11/1/0 | 0 |
| 11 | `turn-kd-28-r2-ztt07-b11` | `639a429c3cc54182b80a7601f0a0ae2c` | 208.8 | 12/0/0 | 0 |
| 12 | `turn-kd-28-r2-ztt07-b12` | `16bcf642cec34f0bba302827475f062a` | 237.9 | 11/1/0 | 0 |
| 13 | `turn-kd-28-r2-ztt07-b13` | `27d3cb362ac34c8b95d3feda2eb85e28` | 244.8 | 12/0/0 | 0 |
| 14 | `turn-kd-28-r2-ztt07-b14` | `46326053151d42ac8cc2d786bf74babd` | 83.3 | 12/0/0 | 0 |
| 15 | `turn-kd-28-r2-ztt07-b15` | `923331cc2e224718bef39df2f0db8369` | 100.5 | 12/0/0 | 0 |
| 16 | `turn-kd-28-r2-ztt07-b16` | `52a52311caaa4875a651163a6bebb8e2` | 74.6 | 4/0/0 | 0 |

The first calls for batches 1 and 2 could not read the packet from the parent task's scratch directory. Their sealed replies contain no judgments. The retries read the same packet bytes through their own staged inputs. All 16 admitted verdict replies matched their recorded SHA-256 and passed the batch binding check.

## Refusal

The receipt command exited 1 with `{"status":"material_omissions","retryable":false}`. The builder checks omissions before claim verdicts. The eight `UNSUPPORTED` judgments also block a receipt. A separate local check validated every candidate, digest and literal quote in the 176 supported judgments, checked every supplied citation in the negative judgments, rebuilt the 54 web captures from their retained raw bytes and matched each omission to the frozen page lines.

### Unsupported claims

| Claim and line | Class | Missing evidence |
|---|---|---|
| N07-023, 71 | Source scope | RFC 4364 §1.4 documents different site VPN routes and firewall treatment. RFC 9499 §6 documents different authoritative DNS answers by query source. The candidates leave the comparison of resolver selection on an individual VPN and a home network unsupported. |
| N07-060, 194 | Unverified attribution | The candidates cover DNS behavior. They leave the claim that people often describe DNS as the internet's phone book unsupported. |
| N07-061, 198–200 | Overbroad analogy | The table says users without DNS need to memorize numbers. RFC 1034 §2.1 gives a historical case in which a host table supplied name-to-address mappings before DNS. |
| N07-067, 218 | Protocol sequence | The libcurl error reference identifies a failure to resolve the host. The candidates leave unsupported the statement that a direct request fails before the client sends any HTTP request. |
| N07-072, 240 | Missing qualifier | The manuals support the stated functions of `nslookup`, `ping` and `curl`. The candidates leave the qualification about hosts disallowing ICMP echo probes unsupported. |
| N07-079, 267 | Observed output | The IANA help page describes the example-domain web service. The lab configuration expects the title `Example Domain`. The claim needs a captured response body from `example.com`. |
| N07-114, 415 | Command operand count | The Bash manual's `command -v` description covers a single command. The candidates leave unsupported the setup's expectation that `command -v curl ping nslookup` reports a result for each name. |
| N07-139, 526 | Command output semantics | The retained `mktemp(1)` manual says it creates a temporary file or directory and prints its name. It specifies at least three consecutive Xs in the template. The candidates leave the claimed replacement of the Xs with a unique suffix unsupported. |

### Omissions

| Line | Class | Statement absent from the claim inventory |
|---:|---|---|
| 6 | Page metadata | `revision_pending: false`. Assess the field's role in the inventory using the committed page and the frontmatter schema. |
| 300 | Lesson scope | The lesson excludes subnet calculations, packet captures, BGP, TLS certificate validation, service mesh policy and CNI internals. |
| 304 | Diagnostic reasoning | Changing multiple layers together obscures the evidence for interpreting the next symptom. |
| 311 | Diagnostic interpretation | A broad report such as “network issue” or “site down” can describe several different failures. |
| 354 | Diagnostic advice | The common-mistakes row gives a reason people change multiple layers and advises changing one at a time and rerunning the same check. |

### Repair handoff

The fix round needs an explicit disposition for all five omissions and eight unsupported claims. Use committed page evidence for the metadata and lesson scope where applicable. For external assertions, add candidates that establish the missing behavior or narrow the wording to evidenced behavior. The retained Bash manual supports one-name `command -v` checks. The retained `mktemp(1)` manual supports teaching directory creation and the printed name. The `Example Domain` claim needs evidence of the served body if it stays a statement about observed output. Reseed with this round's seed as the parent and use the combined verdicts as `--prior-verdicts` so section 3 can determine which judgments carry forward.

## Editorial, lab and deployment evidence

- The final editorial review at the exact page bytes returned APPROVE_WITH_NITS, with the module at 33/40 and the lab at 21/25. The reviewer found zero material issues open. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4222#issuecomment-7442049270)
- The hosted lab proof passed all 12 required statements. Its proof SHA-256 is `533542d801ec73281538fb1f7e9638541a55cc9d5af7694bd204663aeb16ec8b`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47544905821/job/145751244381)
- Pages deployed the frozen main commit. At 17:47:26 UTC the published route returned HTTP 200 and matched all six expected strings. The [smoke record](2026-12-05-zero-to-terminal-module-0.7-round1-deployed-smoke.json) binds the page digest and the Pages run. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47547229228)

The page stays unaccepted after this source round. The recorded editorial, lab and live deployment evidence applies to the frozen page bytes.
