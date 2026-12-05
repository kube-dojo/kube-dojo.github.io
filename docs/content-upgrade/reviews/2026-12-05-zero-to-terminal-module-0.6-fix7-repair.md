# Seed repair after fix round 5: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 6 seed, not accepted)

This repair answers the refused fix round 5 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix5-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json)) for #2278. It adds one candidate to the round's only negative, G06-063, and changes no other claim's proposal. Then it reseeds with the fix-round-5 seed as parent. Only the seed changes. The page and the lab proof keep their bytes. The page is **not** source-accepted, and fix round 6 runs in a later task.

## Scope rule

Adding a candidate to a claim makes it `source_changed`, and fix rounds 3 and 4 failed claims that had passed before they gained candidates. This repair therefore gives a candidate only to G06-063. It runs no class census and reports no leads on other claims.

## Binding

- Parent: seed SHA-256 `6e69693687b00887b610850edbcef0e3833cad6c0db1258a4a85d7c3e539ef0e` (139 claims, 85 sources), the seed at main `1c28b8fdc756899d9dca2bf9f1bd3709d512a2b1`. Its complete verdict set, [`2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json), has SHA-256 `6b3870aac0e083516b9aa849c5b993b5815ad8e6ba221b15662533ce785815d4`. It holds 138 SUPPORTED, 1 UNSUPPORTED (G06-063) and 0 omissions.
- Page, unchanged: blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`, unchanged: SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c`.
- Seed: SHA-256 `dc807abc76607a038cbf563bcbddc440afc8bb8769615cf0b85927a032e878d6`, with 139 claims, 86 sources and parent `6e696936`. Claim IDs, spans, texts and kinds are unchanged, and no claim or candidate is removed by proposal. Against the parent, the seed differs in these ways only:
  - G06-063 gains GitHub "About large files on GitHub" (new capture, snapshot `sha256:c0bfd48c852b91102c135cc62ba82b96fe018bd927a21b3098e3ddbe48452db7`, taken 2026-12-05T21:22:30Z).
  - G06-118 (line 1011, the "Next module" link `[Module 0.7: What is Networking?](../module-0.7-what-is-networking/)`) has its internal candidate for `module-0.7-what-is-networking.md` rebound from blob `216d50023bd4e6982a730dc19c7671248f2d9716` to blob `6c5af883901f537358939f8c2c8e68fbe1ebd8c9`. The builder's `seed` binds every `path` candidate at `HEAD`, and #4232 (`b22e8d402`) changed that sibling page on main after the parent seed's base. This change is forced by the builder, not proposed. The proposal for G06-118 is the parent's. The rebound page's frontmatter still has `title: "Module 0.7: What is Networking?"` and `slug: prerequisites/zero-to-terminal/module-0.7-what-is-networking`.
  - `author.evidence_ref` names this record, `parent` names `6e696936`, and `page_commit` is `1c28b8fdc756899d9dca2bf9f1bd3709d512a2b1`, the main commit at seed time. The builder writes `git rev-parse HEAD` there, and no tool reads it.
- The pinned seed scan (TruffleHog 3.99.0, archive SHA-256 `e35ae3fd…` equal to the fleet pin) passed on the seed bytes. No scanner setting or builder code changed, and no raw `git/git` URI was added.
- Scratch packet: SHA-256 `0eb4b1d14a8d4bd956e12472c80dcd73d4430fd3fe0d6a84f6a900129be2902b`. It was built with main's builder (the literal check of #4177 and the link check of #4205) and with `--prior-verdicts` set to the fix-round-5 verdicts. It exited 0, and no verifier was called.
  - Census scope `changed`, with no changed ranges. No claim is removed or requested, and no coverage waiver is recorded.
  - 137 claims are carried, all SUPPORTED. 2 re-verify, both `source_changed`, in **1 batch of 2**: G06-063 (new candidate) and G06-118 (builder rebind above).
  - `coverage_gaps` over the packet: **0 rows**.
  - Shadow census (the literal check rerun with every internal `git-object` candidate stripped): 0 literal gaps.
  - Both re-verified claims have new claim digests, so neither result can be a verdict flip.

Rebuild the packet from the worktree root with the parent seed from main `1c28b8fdc756899d9dca2bf9f1bd3709d512a2b1`:

```bash
git show 1c28b8fdc756899d9dca2bf9f1bd3709d512a2b1:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json > "$TMP/parent-seed.json"
python3 -B -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json \
  --output "$TMP/packet.json"
```

## G06-063 (line 402)

The claim text is unchanged: "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact." Fix round 5's verifier (`grok-4.7-high`) quoted Pro Git "Maintenance and Data Recovery": "removing the file from the previous commit didn’t remove it from your history." Its rationale: "The maintenance chapter says a later removal commit leaves the file in earlier history, but the commands it shows are git rm without --cached, then commit. The --cached passages only say that option drops the path from the index and keeps the working-tree file; they do not state that committing that removal leaves earlier commits intact."

**Disposition: candidate repair, page unchanged.** The claim keeps its five candidates (`git-rm.adoc`, `git-commit.adoc`, GitHub's sensitive-data page, Pro Git "Recording Changes to the Repository" and Pro Git "Maintenance and Data Recovery"). GitHub "About large files on GitHub" is appended. Its section "Removing files from a repository's history" uses the `--cached` form and then names what a plain new commit leaves behind:

| Part of the span | Text in the candidates |
|---|---|
| untracking with `git rm --cached` | GitHub "About large files": "To remove the file, enter git rm --cached: $ git rm --cached GIANT_FILE # Stage our giant file for removal, but leave it on disk" |
| committing that removal as a new commit leaves the file in history | Same passage, next step: "Commit this change using --amend -CHEAD: $ git commit --amend -CHEAD # Amend the previous commit with your change # Simply making a new commit won't work, as you need # to remove the file from the unpushed history as well" |
| a file in an earlier commit stays there until history is rewritten | Same capture: "If you added a file in an earlier commit, you need to remove it from the repository's history." Pro Git "Maintenance and Data Recovery" (already a candidate): "even if it was removed from the project in the very next commit. Because it’s reachable from the history, it will always be there." |

The GitHub passage is written for a file added in the most recent unpushed commit ("If the file was added with your most recent commit, and you have not pushed to GitHub.com, you can delete the file and amend the commit:"). The page sentence makes no claim about pushed or unpushed state. Whether the candidates support the claim is fix round 6's verifier's call.

The claim text was not narrowed, so the page keeps its bytes.

Each quote above is a literal excerpt of the retained capture's text, with whitespace normalized (checked by script).

## G06-118 (line 1011)

Not repaired. It was SUPPORTED in fix round 5 against blob `216d5002…`, and it re-verifies only because the builder rebinds its sibling-page candidate at seed time (see Binding). Its text, span, kind and proposal are the parent's.

## Review of record

Recorded in the PR.

## Page evidence

The page bytes are unchanged (SHA-256 `acbc83f0…`), so this repair renews no page evidence. Each of the three items below binds those bytes and stays valid:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 for the module and 21/25 for the lab, at page SHA-256 `acbc83f0…`.
- Lab: **Lab proofs on kind** run 47536927814, PASS with 82 of 82 statements. The unchanged proof (`f3f3b051…`) binds `page_sha256` `acbc83f0…`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), 7 of 7 checks, re-checked at main `cd61097da` (Pages run 47554192093, 7 of 7).

## Evidence archive

`ztt06fix7-evidence.tar.gz` in this task's artifacts holds the claim proposals, the parent seed, the prior verdict set, the new seed, the scratch packet, the quote check, the packet summary, the tools, and the retained captures (`captures-current/`, 82 files: the 81 of `ztt06fix6-evidence.tar.gz` plus the 1 new one). Pass that directory as `--captures-dir` for the receipt.
