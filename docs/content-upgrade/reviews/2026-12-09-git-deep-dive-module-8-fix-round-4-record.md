# Git Deep Dive 8 source fix round 4

This seed-only round resolves the two negatives of fix round 3 and every member of their classes. GPT-6.2 Sol (OpenAI, Codex) re-verified 6 of 205 claims; 199 carried from fix round 3. All 205 claims and all 78 premise judgments are supported, no omission was reported and no flip is open. The source receipt builder wrote the receipt, and the unchanged `check()` accepted it on a ledger overlay. [Receipt](2026-12-09-git-deep-dive-module-8-fix-round-4-source-receipt.json) · [Combined verdicts](2026-12-09-git-deep-dive-module-8-fix-round-4-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this reseed in dispatch task `turn-kd-38-gdd8fix3` under issue #2278, with its commits carrying `X-Agent: claude/turn-kd-38-gdd8fix3`, under the lead's ruling for a seed-only fix round 4. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. The verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are outside that family.

## Frozen inputs

The page and lab proof are byte-identical to repair #4562's merge `ce7b9d19cadc82883c20ad808d1afbe65c73dd24`: page blob `c64b6ebcfaa8f71a925982896da4c8f68a6805de`, SHA-256 `a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649`, 669 lines, and proof blob `6378b27d6f2134f5677c4c08ccb0fd09dd873a5f`, SHA-256 `555aa7b09172f74bfd7e98a76d3e6ce98740b15397cfe721d281b13d9452f6ad`, at both `ce7b9d19` and `main` at `1c70afeb77aa2e5958e86a4821b40ae311e2d38e`. The fix-3 guidance editorial record therefore binds this page digest. [Guidance editorial](2026-12-09-git-deep-dive-module-8-fix3-guidance-editorial.json) · [Fix round 3 record](2026-12-09-git-deep-dive-module-8-fix-round-3-record.md)

The seed (SHA-256 `f3cd0eca67cd9d7385dba059f5eb2cc2a09f3bb118a5558617095ace8c39e439`, 205 claims, 16 guidance, 90 sources) was built at `ce7b9d19`, so `page_commit` equals the tested checkout of main-push run [48218281568](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48218281568/job/148011599967) (job 148011599967, artifact 16245760249), whose records it binds as `lab_run` stdout evidence. The parent seed is fix round 3's (SHA-256 `8b48102aef7a83dfbeaf99dd08757354e776076d39c142592637df14e1b56068`, the seed of record #4568, whose digest the prior set names) and the prior set is fix round 3's verdicts (SHA-256 `d2d89d067487da2d530ad4367358fd3b9388bf0f155997bd475112971ccb7067`).

## Finding classes and dispositions

Each class was censused over the whole seed before the reseed. The page did not change.

| Class (fix round 3) | Members | Disposition |
| --- | --- | --- |
| (a) Config or environment scope with no candidate defining it | GDD8-163 (line 512), GDD8-166 (line 534) | Seed only. Both add the `git` manual (`-c <name>=<value>`: "Pass a configuration parameter to the command") and [git-submodule.sh at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/git-submodule.sh), whose lines 27–30 set `GIT_PROTOCOL_FROM_USER=0` for every `git submodule` command ("Tell the rest of git that any URLs we get don't come directly from the user"); snapshot digest `sha256:55a1a450b48fb98cc8c3f5745c411e3391ac7659f46eb4b7eef9053aa3614353`. GDD8-163 also adds the `git init`, `git commit` and `printf` manuals for the repository and policy-file creation the sentence describes. Census: a token scan of every non-lab claim for environment variables, dotted config keys and `-c` against its candidate texts found no other member; every other claim that runs `-c` already cites the `git` manual. |
| (b) Exercise observation phrased as a fact with no `lab_run` binding | GDD8-165 (line 529), GDD8-178 (644), GDD8-179 (645), GDD8-192 (648) | Seed only: each becomes a `lab_run` stdout claim on the main-push run's records. GDD8-165: block 7, statements 2–4 (`0`, the submodule checkout line, `policy.yaml`). GDD8-178: block 2, statements 6 and 7. GDD8-179: block 3, statements 3, 5 and 6, and block 4, statements 2 and 4 (`1`, `2`, `22`, `1`, `0`). GDD8-192: block 8, statements 8 and 9. Census of the exercise section: GDD8-169, 172, 181, 182 and 191 were already bound. GDD8-147, 151, 154, 158, 162, 168, 180, 190 and 193 stay on their manuals because each also states command semantics (what a count means, which object a pointer is, why a clone has no submodule files) that a `lab_run` claim cannot cite, and their current judgments quote the manual passages that state those outcomes. The goal sentences GDD8-148, 155, 159 and 187 presuppose outcomes their manuals state. |

No text was cut.

## Packet and batch

Main's packet builder, at `main` `1c70afeb` with the prior set committed, produced packet SHA-256 `a40d836845f8e384fc2f289164fc0110b504960f3ad144b20aaf54273c94f29c` with no coverage gap. The prior set records `coverage_complete: true` and the page did not change, so `census_scope` is `changed` with no changed range. It carried 199 claims and re-verified 6, all `source_changed`: GDD8-163, 165, 166, 178, 179 and 192. The one reduced batch packet sat in an unpublished commit, `55a9b1e03f6b3dbb4be3d9c7a114a32bf828b481`.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd8fix3-r4b01a` | `40bf64c73672469aadfdf5466390b6e9` | 6 | 0 | 0 | 0 |

The reply came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the packet commit; the dispatch record names the model and Codex records no resolved model. The launcher logged a 1-minute load of 11.99 at launch (it holds a launch at 16 or more). The reply passed the packet binding, coverage, model and literal quotation checks, including the lab-record locators. It finished at 2026-12-09T04:20Z, sealed reply SHA-256 `a99190d8c8c69fd5dbf2a3839f725edc599f9e69bacd8f87c07d254cad9228dd`. The verifier's rationales for the six claims:

> GDD8-163: The setup initializes two repositories and commits one policy file in shared, while Git assigns local paths the user policy by default, marks submodule URLs as non-user input, and enables local transport for each invocation through -c.

> GDD8-165: In the exercise run, the listing count immediately after the app clone was zero, the update reported checking out vendor/shared, and the next listing showed policy.yaml.

> GDD8-166: The ls manual describes almost-all listing with the two dot-entry exceptions, and Git documents initialization and checkout of missing submodules plus the per-command override that permits the local transport used here.

> GDD8-178: In the recorded run, ls services in mono printed only service-12 and service-4, and the subsequent git ls-tree invocation printed services/service-7/app.yaml.

> GDD8-179: In this run, the shallow and partial commit counts printed 1 and 2, and the partial clone’s missing-object counts printed 22 before checkout, 1 after checkout, and 0 after the diff.

> GDD8-192: In the exercise run, the listing immediately after cloning app-subtree printed policy.yaml under app-subtree-copy/vendor/shared, and the commit count in app-subtree printed 3.

## Receipt and ledger check

`merge-batches` wrote combined verdicts with SHA-256 `e48762e3fbc86f9bee5842ee26f781262ba2721c9422ea62d32479d59390d48d`: 205 supported, 0 unsupported, 0 contradicted. The builder's flip guard reports no open flip; GDD8-163 and 165 changed verdict because their sources changed, so they are re-verified claims, not flips. `receipt`, given the seed, the packet, the retained captures, the fix-3 guidance editorial record, the prior seed and verdicts and the batch attempt, replayed the retained upstream captures and the hosted lab records and wrote the receipt with SHA-256 `c39a7126c290e9f6aa7f6d2d9ab1c9fc86954589a9c731424f7773f8306f08d3`.

The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`: the ledger at `1c70afeb` has no row for this lesson, and its SHA-256 is `1205c59c851728b7f38285c30c9393d9750006d4a59f397a903849f8ac346de6`. The unchanged `check()` function, given those ledger bytes with one in-memory row for the lesson path (overlay SHA-256 `7ca9de962cbbb785531dfade3caa35f0c2bf8bb59d1c4a503c9cab0936301e78`), returned `accepted: true` and `reasons: []`, with raw-byte verification performed against the retained captures, including redaction re-derivation, and lab-run verification against the GitHub workflow run, attempt, job and retained observation. A negative control, the same receipt with GDD8-001 set to CONTRADICTED, was refused: `claim GDD8-001 is not SUPPORTED (CONTRADICTED)`. No ledger row was committed; the ledger writer records the row later.

## Deployed smoke

The active Pages deployment at `1c70afeb77aa2e5958e86a4821b40ae311e2d38e` served the lesson with HTTP 200, and all 5 expected strings were present. The smoke record SHA-256 is `8a22285be96c01d4020d999c8824478c7feaedf5ecff4d55393f28a56883169c`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48227034760) · [Deployed smoke](2026-12-09-git-deep-dive-module-8-fix-round-4-deployed-smoke.json)

The Prerequisites lead owns acceptance and the later ledger row.
