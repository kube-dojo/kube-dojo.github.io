# Git Deep Dive 6 source fix round 1 (#2278)

The source receipt builder exited 1 with `material_omissions` and `retryable: false`. It recorded 136 supported claims, two unsupported claims and zero contradicted claims out of 138. All 107 factual premises in lesson advice were supported. This round cleared the 18 original negative judgments and found one omitted premise and two new source gaps. The ledger check requires a complete receipt. Main's ledger contains zero rows for the lesson. [Combined verdicts](2026-12-08-git-deep-dive-module-6-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair landed in PR #4510 at d8294995cd270b00025f10ff7146a9a20de43faa. The English lesson's Git blob is bcd4710e50c609884dba6f9f445c9432328530ca. Its SHA-256 is d77d2c54286b7fcbd97bcf4e45b7e3881d906d83d17d260be65042235b34d7e8, and the canonical seed SHA-256 is 75df4b83d93a7832e8e9b0b695f0c637cd40b2852cb158b6b4c01df3be80cabb. GPT-6.2 Sol (OpenAI, Codex) prepared and repaired the lesson. [Landed repair](https://github.com/kube-dojo/kube-dojo.github.io/pull/4510) · [Repair and final editorial](2026-12-08-git-deep-dive-module-6-fix-1-repair.md)

Main's builder reproduced packet SHA-256 c18c1fedfc0d809debe150aa5c99fd81e712aa5c7d45a9247250036c789ae0e7. It used the parent seed SHA-256 e74419003f8e97f4ecf9bc18fbf63108f81f2a665ab929cbbc38f62204b1bf22 and prior verdict SHA-256 ba5d91e6e8ec55c80d2b6b01bf7600687eaa8508f5db50839102261745f78ce9. The packet carried 63 judgments and reopened 75 with the builder's changed-range census. Seven reduced packets were pinned to unpublished commit 4c08891db8f18f5837a33aefc0f5e7a87bdd7bd4. Batch 1 owned the omission census. The retained replay verified 58 raw captures. The seed includes four committed Git snapshots and zero hosted observations. [Round 1](2026-12-08-git-deep-dive-module-6-round1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

The independent final editorial approved the current bytes at 36/40 for the lesson and 22/25 for the lab. All 35 guidance claims passed. The guidance record SHA-256 is c1021c4a65f01038f8616e3e2e8755580d919e7518011e47204993f7450a3539. [Guidance editorial](2026-12-08-git-deep-dive-module-6-fix-1-guidance-editorial.json)

## Hosted evidence

The main-push job ran at d8294995cd270b00025f10ff7146a9a20de43faa with Git 2.56.1 and passed seven required blocks, 52 learner statements and 48 state assertion entries. Proof SHA-256 4e6249573c975a6cb12bda91c2f1bb4354c3a7a56cee901503830dd8996e1b2e binds the page. The hosted index SHA-256 5798d300267462f34418d29f8d32c3905e5453fcc9d600ba3ff07ecc928f6c54 and all statement digests verified against the sealed artifact manifest. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48081495310/job/147530465572) · [Sealed observations](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48081495310/artifacts/16179130598)

The live lesson returned HTTP 200 on 2026-12-08 at 14:39:19 UTC. All five expected strings passed. The deployment carried the repaired page at d8294995cd270b00025f10ff7146a9a20de43faa and the served HTML SHA-256 is c4db23a0d010c96ff63f3396fc2c41cbdbfb4c6d1bbb6cbfe5ec95022c17590f. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48081495694) · [Deployed smoke](2026-12-08-git-deep-dive-module-6-fix-round-1-deployed-smoke.json)

## Validated batches

Claude Opus 5.5 (Anthropic, native Claude Code) supplied every batch, the same verifier identity as round 1. Each accepted reply passed the packet binding, attested model and pin, claim coverage and literal quotation checks. Two preflight launches stopped at the read-only boundary during a GitHub rate hold. Two further attempts exited without a sealed reply. Subsequent attempts kept the same verifier identity and transport. Batches ran one at a time after the host-load limit paused further launches.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd6fix1-b01c` | `bd61e20c955447cba92e6883129e7fe7` | 12 | 0 | 0 | 1 |
| 2 | `turn-kd-37-gdd6fix1-b02c` | `9f6045c363e542669c70bcfcd0b14b0e` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-37-gdd6fix1-b03a` | `7960bb5c295a427b9a53a2f76e5563b9` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-37-gdd6fix1-b04a` | `a12c69b743a5463995a8823333103ea2` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-37-gdd6fix1-b05a` | `0a747fa20a5349248993c1759b79fcae` | 9 | 3 | 0 | 0 |
| 6 | `turn-kd-37-gdd6fix1-b06a` | `244d95ba9be847e48c6831d864af84c4` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-37-gdd6fix1-b07a` | `44d69583b4ff4ffc804250cadf55ceb5` | 3 | 0 | 0 | 0 |

Gemini 4 Neon High (Google, native AGY) adjudicated GDD6-074 from a blind single-claim packet at the same pin. Opus issued an unsupported verdict at the unchanged digest sha256:ac97467af35dfc63ffc2db8ea711dd81b54ba1c59f9d42ce331aa24895472d03. The adjudicator found that the captured command manuals and the preparation record establish the fixture sequence and decided SUPPORTED. The validated adjudication task was turn-kd-37-gdd6fix1-adj074a, nonce 0b285db89cb54faa94708c4c2a670dc5. The combined verdicts include the decision. Their SHA-256 is 29a4b49e152aa06bf4ace5b1c58519fb4136d1236b3874016fe4a1915307928c. Zero flips remain open.

## Finding classes

| Class | Finding | Page lines |
| --- | --- | --- |
| Missing BRE start anchor evidence in the formatter fixture | GDD6-075 | 326–337 |
| Missing BRE end anchor and pickaxe regex dialect evidence | GDD6-077 | 363–373 |
| Unseeded plain blame behavior in the copied-line prediction | Census omission | 113 |

## Verbatim verifier findings

### GDD6-075, UNSUPPORTED

> Command substitution, git status porcelain, test -z, printf, set +e and the add/commit steps are documented mechanics, and the source-repair note states the indentation commit's earlier committer date is intentional. But the formatter commit's content depends on sed 's/^/  /' inserting two spaces at each line start, which requires ^ to be a start-of-line anchor. No candidate for this claim (sed(1), bash, mv, Git pages, repair note) defines that; sed(1) only says POSIX.2 BREs should be supported. Missing evidence: a ^ anchor definition such as regex(7).

### GDD6-077, UNSUPPORTED

> Most mechanics are documented (rev-parse, git grep tree/-n/-F, exit 1 for no hit via ret = !hit, log range, paths, %s, -S counts). Two material points lack claim-specific evidence: (1) the -G pattern 'containerPort:[[:blank:]]*[0-9]+' needs + to be a one-or-more quantifier, but diff-options only says -G matches <regex> without naming the dialect (--pickaxe-regex makes -S ERE; rev-list-options says limiting patterns default to basic regexps), so whether -G lists update C is unresolved; (2) the 'containerPort: 80$' and '8080$' snapshot checks rely on $ as an end-of-line anchor, which no candidate here defines (git-grep only says BRE is the default; regex(7)/grep(1) are not candidates). Missing evidence: -G regex dialect and BRE $ semantics.

### Census omission, line 113

> line 113: "A new file was created with a line copied from an existing file. A later commit indented it, and ordinary blame points to that later commit." — the Pause-and-predict premise asserts that plain git blame attributes a whitespace-only reindented copied line to the reindenting commit; no seed claim covers this blame behavior (GDD6-G06 at line 118 only covers the advice).

### GDD6-074, initial UNSUPPORTED verdict resolved by adjudication

> The s/// and /regexp/d commands, mv rename and git add/commit mechanics are documented, but whether the edits happen depends on the regex anchors: 'containerPort: 80$' and '^# legacy-mode$' change or delete lines only if ^ and $ anchor to line start/end in sed's BRE. The captured sed(1) only says 'POSIX.2 BREs should be supported' and defines $ solely as a last-line address; bash, mv and the Git pages do not define BRE anchors. Missing evidence: a candidate stating ^/$ line-anchor semantics (e.g. regex(7)) for this claim.

The Prerequisites lead owns the remaining source gaps, omission and later ledger adoption.
