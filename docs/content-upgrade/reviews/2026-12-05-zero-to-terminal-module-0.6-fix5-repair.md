# Seed repair after fix round 3: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 4 seed, not accepted)

This repair answers the refused fix round 3 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix3-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json)) for #2278. It gives the round's only negative, G06-042, a candidate that states every step its span names. It gives the three other members of the same class, G06-063, G06-073 and G06-085, that candidate too. Then it reseeds with the fix-round-3 seed as parent. Only the seed changes: the page and the lab proof keep their bytes. The page is **not** source-accepted, and fix round 4 runs in a later task.

## Binding

- Parent: seed SHA-256 `762659499130398a9e7d0b81676e54f62cb2fc40b2c985559ba21ec17268c9cd` (139 claims, 82 sources), the seed at main `55e003a17e3d0cbf1f94dfc0cb7dad9631ff9764`. Its complete verdict set, [`2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json), has SHA-256 `c7726d2cb4cc73e5f442da8f201b8913ebe0e9e4476e0362735d431efc8de51a`. It holds 138 SUPPORTED, 1 UNSUPPORTED (G06-042) and 0 omissions.
- Page, unchanged: blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`, unchanged: blob `13e1c711cbfff8cee85f93f1e950fdf1fb7faa66`, SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c`.
- Seed: SHA-256 `edebb826064c8d7384c2239e4d28a4f207a8750a78303a553388e054e6512080`, 139 claims, 82 sources, parent `76265949`. Claim IDs, spans, texts and kinds are unchanged, and no claim or candidate is removed. Four claims gain one candidate each, and no new capture is taken:
  - G06-042 gains Pro Git "Git Basics - Recording Changes to the Repository".
  - G06-063, G06-073 and G06-085 gain the same page.

  The seed's `page_commit` is `d83f12a839c04cdb9b8038224e52552911edb168`, the round-1 head of this PR: the builder writes `git rev-parse HEAD` there, and no tool reads it. The page blob at that commit is the unchanged `d9d7b88b…`.

  That capture is already retained in the parent seed (snapshot `sha256:3d4648b93097312a16612b05184923c90e7c915b7a0811b82ad2004e84ccce60`) as a candidate of G06-028, G06-029, G06-065, G06-068, G06-138 and G06-139.
- Sibling rebind: the builder binds internal `path` sources at HEAD. The Networking page `module-0.7-what-is-networking.md` changed on main in #4222, so G06-118's internal link source moves from blob `d2c9a3753e5da79858c3f3015dad21c84ad8ff82` to `216d50023bd4e6982a730dc19c7671248f2d9716`. The new blob's frontmatter still has `title: "Module 0.7: What is Networking?"`, which is the claim's link text. The source count stays 82.
- Scratch packet: SHA-256 `378288169de5267d23da94335cf4c1ef0a1ff62dec0bb221583cea41cb9ce96a`. It was built with main's builder (the literal check of #4177 and the link check of #4205) and `--prior-verdicts` set to the fix-round-3 verdicts. It exited 0, and no verifier was called.
  - Census scope `changed`, with no changed ranges: the page bytes are unchanged and the parent set reported no omission. No claim is removed or requested, and no coverage waiver is recorded.
  - 134 claims carried. 5 re-verify, all `source_changed`, in **1 batch of 5**: G06-042, G06-063, G06-073, G06-085 and G06-118. None is `affected`, so the round has no possible verdict flip. A `source_changed` claim has a new claim digest, so a negative on G06-063, G06-073, G06-085 or G06-118 (all SUPPORTED in the parent set) would be a new verdict, not a flip.
  - `coverage_gaps` over the packet: **0 rows**.
  - Shadow census (the literal check rerun with the page, the lab proof and sibling pages stripped from every candidate list): 0 literal gaps.

Rebuild the packet from the worktree root with the parent seed from main `55e003a17e3d0cbf1f94dfc0cb7dad9631ff9764`:

```bash
git show 55e003a17e3d0cbf1f94dfc0cb7dad9631ff9764:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json > "$TMP/parent-seed.json"
python3 -B -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json \
  --output "$TMP/packet.json"
```

## G06-042 (line 295)

The claim text is unchanged: "To stop tracking a file while keeping the local copy, name it in `git rm` with `--cached` and commit the removal." Fix round 3's verifier (`grok-4.7-high`) quoted `git-rm.adoc` on `--cached`. Its rationale: "git rm --cached removes the path from the index and leaves the working-tree file, which keeps the local copy. The manual does not say that stopping tracking also requires committing that removal."

**Disposition: candidate repair, page unchanged.** The claim keeps its three candidates (`git-rm.adoc` and the rendered `git-restore` and `git-rm` pages), and Pro Git "Git Basics - Recording Changes to the Repository" is appended. Under "Removing Files", that capture states each step the span names:

| Step in the span | Stating text in the Pro Git capture |
|---|---|
| stop tracking, then commit | "To remove a file from Git, you have to remove it from your tracked files (more accurately, remove it from your staging area) and then commit." |
| the commit completes the untracking | "The next time you commit, the file will be gone and no longer tracked." |
| keep the local copy | "Another useful thing you may want to do is to keep the file in your working tree but remove it from your staging area." / "In other words, you may want to keep the file on your hard drive but not have Git track it anymore." |
| `git rm` with `--cached` | "To do this, use the --cached option:" followed by the example `$ git rm --cached README` |

Each quote is a literal excerpt of the retained capture's text. `/` separates non-adjacent excerpts. The "next time you commit" sentence follows the plain `git rm` example in that section. Whether the candidates support the claim is fix round 4's verifier's call.

## Class census (class D: a commit, stage or index step that no candidate states)

Test, applied by meaning: for every claim in the fix-round-3 verdict set whose span names a commit, stage, unstage or index step, does some candidate's captured text state that step, in that operation? A manual that only implies the step (for example "stop the file from being reintroduced in later commits") does not count. The sweep read all 139 claim texts and grepped each candidate's text for the step.

| Class | Members | Disposition |
|---|---|---|
| D: untracking whose commit step no candidate states | G06-042 (line 295) | Repaired above. |
| D: same | G06-085 (line 480): "Use `git rm` with `--cached` to stop tracking each artifact and keep its local copy. Review and commit the cleanup and add a suitable `.gitignore` pattern." | Repaired: Pro Git "Recording Changes" appended (candidates were `git-rm.adoc`, `gitignore.adoc` and GitHub "Removing sensitive data from a repository"). Like G06-042, no candidate stated that the untracking is committed: `gitignore.adoc` says "To stop tracking a file that is currently tracked, use 'git rm --cached' to remove the file from the index. The filename can then be added to the `.gitignore` file to stop the file from being reintroduced in later commits." That implies a commit but does not state the step. Pro Git states it (quotes above) and adds: "This is particularly useful if you forgot to add something to your .gitignore file and accidentally staged it, like a large log file or a bunch of .a compiled files." The "Review" step stays with GitHub's page: "Use git diff --cached to review the changes that you have staged for commit." The claim was SUPPORTED, so it now re-verifies as `source_changed`. |
| D: same (added after review round 1, F2) | G06-063 (line 402): "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact." | Repaired: Pro Git "Recording Changes" appended (candidates were `git-rm.adoc`, `git-commit.adoc` and GitHub "Removing sensitive data from a repository"). The step is a premise here, but no candidate stated the index-only removal and its commit together: `git-rm.adoc` states the index-only removal ("Use this option to unstage and remove paths only from the index. Working tree files, whether modified or not, will be left alone."), and `git-commit.adoc`'s `git rm` item removes files "from the working tree and the index", which is not this operation. Pro Git states the sequence (quotes above). The history half stays with `git-commit.adoc`, as the carried verdict quoted it: "Create a new commit containing the current contents of the index and the given log message describing the changes. The new commit is a direct child of HEAD". The claim was SUPPORTED, so it now re-verifies as `source_changed`. |
| D: a commit instruction no candidate states (added after review round 1, F1) | G06-073 (line 456): "\| You already staged changes but want to inspect staged content \| What is in the next snapshot? \| `git diff --staged` \| Commit if it is correct, or unstage and revise. \|" | Repaired: Pro Git "Recording Changes" appended (candidates were `git-diff.adoc`, `git-restore.adoc` and the lab proof). `git-diff.adoc` describes the staged changes as being "for the next commit", and `git-restore.adoc` covers unstaging, but neither states the instruction to commit once the staged content is right. Pro Git, under "Committing Your Changes": "Now that your staging area is set up the way you want it, you can commit your changes." Under "Viewing Your Staged and Unstaged Changes" it also says: "If you want to see what you’ve staged that will go into your next commit, you can use git diff --staged." The claim was SUPPORTED, so it now re-verifies as `source_changed`. |
| Not members: ignore rules, no commit step | G06-091 (line 516) | Carried SUPPORTED. Its steps are an ignore pattern and `git status`; "Ignore rules do not untrack a committed file" is stated by `gitignore.adoc` ("Files already tracked by Git are not affected"). |
| Not members: stage then commit, both stated | G06-009, G06-013, G06-027, G06-028, G06-067, G06-072, G06-084, G06-088, G06-098, G06-099 | Carried SUPPORTED. `git-add.adoc` states the sequence ("When you run `git commit` without any other arguments, it will only commit staged changes. For example, if you've edited `file.c` and want to commit your changes to that file, you can run:" followed by `git add file.c` and `git commit`). The commit messages come from `git-commit.adoc` (`-m`, G06-099) or the lab proof: G06-098's block (Task 3, line 637) is bound by the proof, which expects "feat: add web deployment skeleton" in its output. |
| Not members: unstage step, stated | G06-041 (`git restore --staged`) | Carried SUPPORTED. `git-restore.adoc`: "Specifying `--staged` will only restore the index." |
| Not members: conflict resolution steps, stated | G06-093, G06-094, G06-133 | Carried SUPPORTED. `git-merge.adoc`: "Edit the files into shape and `git add` them to the index. Use `git commit` or `git merge --continue` to seal the deal." `git-rebase.adoc`: "resolved with `git add <filename>`. After resolving all of the conflicts," followed by `git rebase --continue`. |
| Not members: prohibitions, not steps | G06-062, G06-089 ("do not stage or commit it") | Carried SUPPORTED; GitHub's page states the advice ("There are a few things you can do to avoid committing or pushing things that should not be shared:"). |

The census found three members beyond G06-042: G06-085 in the first pass, and G06-063 and G06-073 from review round 1's findings F2 and F1. All four are fixed in this PR.

## Scanner note

The first reseed attempt also appended `git-commit.adoc` (retained) to G06-042 and G06-085. The pinned scanner (TruffleHog 3.99.0, the seed's `--no-verification` run) refused those bytes with `GitHubOauth2` findings. Each finding's client-ID value was the first 20 characters of the public Git commit `a018953688f1b10bddf91bff8747068f5f4746a4`, which the seed's raw manual URIs already carry. The parent seed scans clean with the same binary and the same URIs. The final seed adds only the Pro Git page, and the builder's scan of its bytes reports nothing. Pro Git alone states every step in both spans, so `git-commit.adoc` is not needed there. No scanner setting or builder code was changed.

## Review of record

Round 1: `gpt-6.2-sol` (openai, Codex), a low-tier red-team pass at `d83f12a839c04cdb9b8038224e52552911edb168`, returned CHANGES_REQUESTED with two P2 census findings. F1: G06-073's "Commit if it is correct" step was not stated by its candidates. F2: the G06-063 row cited a plain `git rm` passage (working tree and index) for an index-only removal. Both are fixed above by making the two claims census members. The round's reply also reports that the round-1 packet rebuilt to the recorded SHA-256 with 136 carried, 3 re-verified in one `source_changed` batch and zero coverage gaps, and that the G06-042 quotes, the page and lab bindings, and the cited editorial and smoke records matched.

## Page evidence

The page bytes are unchanged (SHA-256 `acbc83f0…`), so this repair renews no page evidence. Each of the three items below binds those bytes and stays valid:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 for the module and 21/25 for the lab, at page SHA-256 `acbc83f0…`.
- Lab: **Lab proofs on kind** run 47536927814, PASS with 82 of 82 statements. The unchanged proof (`f3f3b051…`) binds `page_sha256` `acbc83f0…`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), from Pages run 47537756608 at main `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d`, page digest `acbc83f0…`, HTTP 200 and 7 of 7 checks.

## Evidence archive

`ztt06fix5-evidence.tar.gz` in this task's artifacts holds the claim proposals, the parent seed, the new seed, the scratch packet, the census outputs and the tools. This repair binds no new capture, so the 78 retained captures stay in `ztt06fix4-evidence.tar.gz`; pass that archive's `captures-current/` as `--captures-dir` for the receipt.
