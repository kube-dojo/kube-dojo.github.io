# Seed repair after fix round 4: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 5 seed, not accepted)

This repair answers the refused fix round 4 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix4-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json)) for #2278. It adds candidates to the round's two negatives, G06-063 and G06-073, and changes no other claim. Then it reseeds with the fix-round-4 seed as parent. Only the seed changes. The page and the lab proof keep their bytes. The page is **not** source-accepted, and fix round 5 runs in a later task.

## Scope rule

The previous repair ([fix5 repair](2026-12-05-zero-to-terminal-module-0.6-fix5-repair.md)) added a candidate to three claims that the fix-round-3 set carried as SUPPORTED. A new candidate makes a claim `source_changed`, so fix round 4 judged those claims again, and two became UNSUPPORTED. This repair therefore touches only G06-063 and G06-073. It changes no claim that the fix-round-4 set has SUPPORTED. It runs no class census, and it reports no leads on other claims.

## Binding

- Parent: seed SHA-256 `edebb826064c8d7384c2239e4d28a4f207a8750a78303a553388e054e6512080` (139 claims, 82 sources), the seed at main `a9aed6f521224243e46414beab7cbae945fce450`. Its complete verdict set, [`2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json), has SHA-256 `ed2c017bbffe271d380410d4381d172ad801f37763ea032a7198c01e94e9dff7`. It holds 137 SUPPORTED, 2 UNSUPPORTED (G06-063 and G06-073) and 0 omissions.
- Page, unchanged: blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`, unchanged: blob `13e1c711cbfff8cee85f93f1e950fdf1fb7faa66`, SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c`.
- Seed: SHA-256 `6e69693687b00887b610850edbcef0e3833cad6c0db1258a4a85d7c3e539ef0e`, with 139 claims, 85 sources and parent `edebb826`. Claim IDs, spans, texts and kinds are unchanged, and no claim or candidate is removed. Two claims gain candidates:
  - G06-063 gains Pro Git "Git Internals - Maintenance and Data Recovery" (new capture, snapshot `sha256:29a8806446b386c88747bf2f53e232d05d92252e83d06983aafb48ade31c2883`, taken 2026-12-05T20:03:33Z).
  - G06-073 gains GitHub "Removing sensitive data from a repository" (retained, already a candidate of G06-031, G06-062, G06-063, G06-068, G06-085 and G06-089) , Pro Git "Git Basics - Undoing Things" (new capture, snapshot `sha256:7a2c6dd2ad29ad1078a1ab9f611e01488f3c099bfae2143b799e3ac68b529e43`, taken 2026-12-05T20:03:33Z) and the Git manual's `gittutorial` page (new capture, snapshot `sha256:79b03a697d6bdd0d4711c2eacb8948769407abe6a320fa042ff80bfc30c1b91a`, taken 2026-12-05T20:18:24Z).

  The seed's `page_commit` is `e90a9496c8d239be122c4c769796c681b75ab89e`, the round-1 head of this PR: the builder writes `git rev-parse HEAD` there, and no tool reads it. The page blob at that commit is the unchanged `d9d7b88b…`. No internal `path` source changed its blob, so no sibling claim is rebound.
- The pinned seed scan (TruffleHog 3.99.0, archive SHA-256 `e35ae3fd…` equal to the fleet pin) passed on the seed bytes. No scanner setting or builder code changed, and no raw `git/git` URI was added.
- Scratch packet: SHA-256 `acf227dc0431d913d59dad3d5793703d425467e5f4752ec89a280cceb6c51e4a`. It was built with main's builder (the literal check of #4177 and the link check of #4205) and with `--prior-verdicts` set to the fix-round-4 verdicts. It exited 0, and no verifier was called.
  - Census scope `changed`, with no changed ranges. No claim is removed or requested, and no coverage waiver is recorded.
  - 137 claims are carried, all SUPPORTED. 2 re-verify, both `source_changed`, in **1 batch of 2**: G06-063 and G06-073. The builder forces no other claim. Both were UNSUPPORTED in the parent set and both have new claim digests, so neither result can be a verdict flip.
  - `coverage_gaps` over the packet: **0 rows**.
  - Shadow census (the literal check rerun with every internal `git-object` candidate stripped): 0 literal gaps.

Rebuild the packet from the worktree root with the parent seed from main `a9aed6f521224243e46414beab7cbae945fce450`:

```bash
git show a9aed6f521224243e46414beab7cbae945fce450:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json > "$TMP/parent-seed.json"
python3 -B -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json \
  --output "$TMP/packet.json"
```

## G06-063 (line 402)

The claim text is unchanged: "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact." Fix round 4's verifier quoted `git-commit.adoc` and `git-rm.adoc` `--cached`. It judged that they "do not say the earlier commits stay unchanged or still contain the file".

**Disposition: candidate repair, page unchanged.** The claim keeps its four candidates (`git-rm.adoc`, `git-commit.adoc`, GitHub's sensitive-data page and Pro Git "Recording Changes to the Repository"). Pro Git "Git Internals - Maintenance and Data Recovery" is appended. Under "Removing Objects", that capture states the consequence the verifier found missing:

| Part of the span | Stating text in the candidates |
|---|---|
| untracking and committing the removal | Pro Git "Recording Changes": "To remove a file from Git, you have to remove it from your tracked files (more accurately, remove it from your staging area) and then commit." / "In other words, you may want to keep the file on your hard drive but not have Git track it anymore." (followed by the `--cached` example) |
| a removal commit is a new commit | `git-commit.adoc`: "The new commit is a direct child of HEAD" |
| earlier commits still hold the file | Pro Git "Maintenance and Data Recovery": "However, if someone at any point in the history of your project added a single huge file, every clone for all time will be forced to download that large file, even if it was removed from the project in the very next commit. Because it’s reachable from the history, it will always be there." |
| a removal commit does not change them; only a rewrite does | Same capture, worked example: "Oops – you didn’t want to add a huge tarball to your project. Better get rid of it: $ git rm git.tgz rm 'git.tgz' $ git commit -m 'Oops - remove large tarball'", then "You must rewrite all the commits downstream from 7b30847 to fully remove this file from your Git history." |

The claim text was not narrowed. The candidates state each part of the sentence, so the sentence is kept as written.

## G06-073 (line 456)

The claim text is unchanged: "| You already staged changes but want to inspect staged content | What is in the next snapshot? | `git diff --staged` | Commit if it is correct, or unstage and revise. |". Fix round 4's verifier quoted Pro Git on `git diff --staged`. It judged that the sources do not say "to commit if that content is correct, or otherwise to unstage and revise".

**Disposition: candidate repair, page unchanged.** The claim keeps its four candidates (`git-diff.adoc`, `git-restore.adoc`, the lab proof and Pro Git "Recording Changes to the Repository"). Three candidates are appended: GitHub "Removing sensitive data from a repository" (retained), Pro Git "Git Basics - Undoing Things" (new) and the Git manual's `gittutorial` (new, added after review round 1). The row's advice is not left as the page's own guidance. Each step it names is stated by a candidate.

The `gittutorial` capture, under "Making changes", states the whole sequence of the row in one passage: inspect what is staged, adjust if needed, then commit. "You are now ready to commit. You can see what is about to be committed using git diff with the --cached option: $ git diff --cached" / "Changes to be committed: (use "git restore --staged <file>..." to unstage) modified: file1 modified: file2 modified: file3" / "If you need to make any further adjustments, do so now, and then add any newly modified content to the index. Finally, commit your changes with: $ git commit". The other candidates state each step on its own:

| Cell or step | Stating text in the candidates |
|---|---|
| `git diff --staged` shows the next snapshot | Pro Git "Recording Changes": "If you want to see what you’ve staged that will go into your next commit, you can use git diff --staged." and "(--staged and --cached are synonyms)" |
| review the staged changes before committing | GitHub "Removing sensitive data": "Use git diff --cached to review the changes that you have staged for commit. This is the exact diff that git commit will produce as long as you don't use the -a flag." |
| commit if it is correct | Pro Git "Recording Changes", "Committing Your Changes": "Now that your staging area is set up the way you want it, you can commit your changes." `gittutorial`: "Finally, commit your changes with: $ git commit" |
| or unstage | Pro Git "Undoing Things": "For example, let’s say you’ve changed two files and want to commit them as two separate changes, but you accidentally type git add * and stage them both. How can you unstage one of the two?" / "So, let’s use that advice to unstage the CONTRIBUTING.md file: $ git restore --staged CONTRIBUTING.md". `git-restore.adoc`: "Specifying `--staged` will only restore the index." |
| and revise | `gittutorial`: "If you need to make any further adjustments, do so now, and then add any newly modified content to the index." Pro Git "Recording Changes": "At this point, suppose you remember one little change that you want to make in CONTRIBUTING.md before you commit it. You open it again and make that change, and you’re ready to commit." / "If you modify a file after you run git add, you have to run git add again to stage the latest version of the file" |

Each quote above is a literal excerpt of the retained capture's text, with whitespace normalized (checked by script). `/` separates non-adjacent excerpts. Whether the candidates support each claim is fix round 5's verifier's call.

## Not used

Pro Git "Git Tools - Rewriting History" was also captured. Its "Removing a File from Every Commit" section names history rewriting for an accidentally committed password file. The Maintenance capture already states the consequence, so this capture is not a candidate and is not committed. The Git manual's `giteveryday` and `git-reset` pages were captured as probes for G06-073 and are not candidates either. All three are kept in the task archive.

## Review of record

Round 1: `gpt-6.2-sol` (openai, Codex), a low-tier red-team pass at `e90a9496c8d239be122c4c769796c681b75ab89e`, returned CHANGES_REQUESTED with one P2 finding. F1: for G06-073, the Pro Git examples unstage for a separate commit and edit a staged file, but no candidate stated the corrective step after reviewing the staged diff. Fixed by appending `gittutorial`, quoted above. The round's reply also reports that the round-1 packet rebuilt to its recorded SHA-256 (`e93ad90d…`) with 137 carried SUPPORTED, two `source_changed` claims in one batch and zero coverage gaps, and that the seed comparison, the quotes, the page and lab bindings and the cited page-evidence records matched.

## Page evidence

The page bytes are unchanged (SHA-256 `acbc83f0…`), so this repair renews no page evidence. Each of the three items below binds those bytes and stays valid:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 for the module and 21/25 for the lab, at page SHA-256 `acbc83f0…`.
- Lab: **Lab proofs on kind** run 47536927814, PASS with 82 of 82 statements. The unchanged proof (`f3f3b051…`) binds `page_sha256` `acbc83f0…`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), 7 of 7 checks, re-checked at main `cd61097da` (Pages run 47554192093, 7 of 7).

## Evidence archive

`ztt06fix6-evidence.tar.gz` in this task's artifacts holds the claim proposals, the parent seed, the new seed, the scratch packet, the quote check, the packet summary, the tools, and the retained captures (`captures-current/`, 81 files: the 78 of `ztt06fix4-evidence.tar.gz` plus the 3 new ones). Pass that directory as `--captures-dir` for the receipt.
