# Git Deep Dive 2 fix-5 repair

This repair resolves the one negative of the Git Deep Dive 2 source fix round 4 for the English lesson [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md). Fix round 4 supported all 229 claims and refused the receipt with `material_omissions`: its census of the changed ranges (lines 63-117, 160-298 and 405-450; census scope `changed`) found one omission, on line 422. [Fix round 4 record](2026-12-08-git-deep-dive-module-2-fix-round-4-record.md) · [Fix round 4 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-4-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-37-gdd2fix5` under issue #2278; its commits carry `X-Agent: claude/turn-kd-37-gdd2fix5`. The same model and family prepared the page, wrote the earlier repairs and authored the parent seed, so the seed's author family stays Anthropic. The source verifier of every earlier round (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `14923f263a472a8cd4c119b2b46088d503f43335`, SHA-256 `52ecbe130c48111ae1632b8004e5e317d7f929bfcefe985bbf140840387698c0`, 963 lines |
| Parent seed | SHA-256 `52b9b4615e040f15d6e7a00b0278550b4ae18b01a0a5f6526f8aa33f1da3770d`, 229 claims, 39 guidance, 86 sources |
| Prior verdict set | SHA-256 `26f78841f52c18bb009603a2181561975845078e7308960c8e2f961d2d0c5b76`, coverage incomplete (one omission) |

## Finding and disposition

| Class (fix round 4) | Member | Disposition |
| --- | --- | --- |
| Tool named in labelled advice without a premise for it | Omission 1, line 422 (GDD2-107): "Helm output" in the layered-validation row has no premise or candidate; the rendering premise GDD2-107-P2 names only Kustomize | Page cut. The row's Use When cell now reads "The merge touches Kubernetes YAML or Kustomize overlays." No Helm source is added. Line 422 was the page's only mention of Helm. |

This is the only page change. It removes two words and a comma (", Helm output") from one table cell, adds and removes no line, and changes no lab block or first-block byte, so the page keeps 963 lines and every line number matches the fix round 4 record.

## Class census

Every tool, format or product named inside a labelled advice block or advice table row was checked against that claim's premises and candidates. The census covered all 39 guidance claims. Every line that carries a "Lesson advice" label or a "(lesson advice)" step label has at least one guidance claim; the 31 factual claims that share those lines are listed under Editorial, and each has its own candidates.

| Claim (lines) | Tools, formats or products named | Premise and candidate that cover each |
| --- | --- | --- |
| GDD2-206 (37) | `git --version`, Git strategy names | P1, P2; git, 2.50.0 release notes, merge-strategies |
| GDD2-021 (52) | `--ff-only`, `git merge` in a pipeline | P1 to P3; git-merge |
| GDD2-038 (156) | Git strategy names | P1; merge-strategies, git-merge |
| GDD2-207 (158) | `-s ours`, `-X ours` | P1, P2; git-merge, merge-strategies |
| GDD2-208, GDD2-209 (166, 167) | conflict markers, `git add` | P1, P2; git-merge, git-add |
| GDD2-210, GDD2-211 (176, 178) | index stages, `git ls-files -u`, `:n:path`, `git checkout --ours`, `git diff` | P1 to P4; git-ls-files, gitrevisions, git-checkout, git-diff |
| GDD2-212 (184) | Kustomize `secretGenerator`, Secret manifests | P1, P2; secretGenerator reference, kustomization task, Secrets good practices |
| GDD2-060 (248) | Kustomize `commonLabels`/`includeSelectors`, Deployment selectors | P1, P2; labels and commonLabels references, Deployment concept |
| GDD2-213 (283) | `kubectl kustomize`, kubeconform, `git add`, the 1.37.0 strict schemas | P1 to P5; kustomization task, kubeconform README and `main.go`, git-add, Deployment and Secret schemas |
| GDD2-066 (291) | kubeconform, `kubectl get secret`, server-side dry run | P1 to P4; kubeconform README, kubectl diff/apply, Secret task |
| GDD2-214 (297) | `rerere`, `rerere.autoUpdate` | P1 to P3; git-rerere, rerere configuration |
| GDD2-215 (337) | `git merge`, integration branch | P1, P2; git-merge, gitworkflows |
| GDD2-087 (355) | GitFlow | P1; the model's own post, gitworkflows |
| GDD2-093 (367) | GitHub flow | P1; GitHub flow page |
| GDD2-095 (388) | trunk-based development | P1, P2; trunkbaseddevelopment.com |
| GDD2-216 (392) | Argo CD, maintenance branches | P1, P2; Argo CD tracking strategies, gitworkflows, GitFlow post |
| GDD2-102 (407) | schema validation, merge methods | P2, P3; kubeconform README, GitHub merge methods, git-merge |
| GDD2-217 (409) | protected trunk | P1, P2; trunkbaseddevelopment.com, GitHub protected branches |
| GDD2-233 (411) | layered validation: Git merge, Kustomize, kubeconform | P1 to P3; kustomization task, kubeconform README, git-merge, merge configuration |
| GDD2-218 (413) | kubeconform `-kubernetes-version`, `-v` | P1, P2; kubeconform README |
| GDD2-106 (415) | `git show` per-parent and remerge diffs | P1, P2; git-show |
| GDD2-107 (417-424) | build server and CI; Kubernetes YAML and Kustomize overlays, rendering, schema check, server-side checks; remerge comparison; `rerere` | P6 (build server; the trunk-based development page also names CI); P2 (the kustomization task teaches bases and overlays), P3 (kubeconform and server-side validation); P4; P5. **Helm output had none: cut.** |
| GDD2-219 (426) | `git checkout --ours` | P1; git-checkout, git-merge |
| GDD2-109, GDD2-220 (428) | GitOps controller, Argo CD, `main`, release branches | P1, P2; gitworkflows, Argo CD tracking strategies, GitFlow post |
| GDD2-221 (430) | Git three-way merge, Deployment selector and labels | P1, P2; git-merge, merge configuration, Deployment concept |
| GDD2-112 (434) | `git diff <merge-base>..<branch>`, cherry-pick | P1, P2; git-diff, git-cherry-pick |
| GDD2-114 (436) | merge, squash, rebase and merge, `git bisect`, `git revert` | P1 to P3; GitHub merge methods, git-merge, git-bisect, git-revert |
| GDD2-115 (438-447) | `git merge --ff-only`, `ort`, CI, Kubernetes manifests, rendering, schema version, server-side checks, octopus, cherry-pick, force-push, Module 3 | P1 to P7; git-merge, merge-strategies, `git-merge-octopus.sh`, git-cherry-pick, kubeconform README, kustomization task, git-rebase, Module 3 page. CI is the practice of checking changes, not a named tool. |
| GDD2-116 (449) | `git status`, `git log --graph --decorate --all`, merge base, rendering and schema validation, `git show` | P1 to P6; git-status, git-log, git-merge-base, kustomization task, kubeconform README, git-show |
| GDD2-125, GDD2-223 (474) | `git pull --rebase`, `git status`, rebase versus merge | P1 to P3; git-pull, git-rebase, git-status |
| GDD2-128, GDD2-224 (488) | `git add`, `git rm`, modify/delete conflicts | P1 to P3; git-merge, git-add, git-rm, git-status, `wt-status.c`, `merge-ort.c` |
| GDD2-225 (502) | maintenance branches | P1; gitworkflows, GitFlow post |
| GDD2-226 (509) | graph, base-to-branch diff, cherry-pick | P1 to P3; git-diff, git-merge-base, git-cherry-pick |
| GDD2-228 (918) | Deployment selector and template labels, strict schema | P1, P2; Deployment concept, Deployment schema |

The census found one member, Helm output, and the cut removes it. Every other name has a premise and a candidate.

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`) and the 81 retained fix-round-4 captures; external sources reuse them byte for byte. The claims proposal differs from the parent only in GDD2-107's text and in the author evidence reference. The final seed passes the pinned TruffleHog 3.99.0 scan with no redaction.

| Output | Value |
| --- | --- |
| Page | blob `887c6f4012e2b0f47f7e5f045faff84fa6e1693b`, SHA-256 `0966e9139bf805c644048388c05095afe8588637841c7ca2ae900592f5aa6883`, 963 lines |
| Seed | SHA-256 `637522f5b5c4e24cab67c724eda50d21db606eea954757c46d5d484474e35c36`, 229 claims, 39 guidance, 86 sources |
| Lab proof | page digest rebound; block lines, code digests and checks unchanged |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 4 set, no `--full-census`) exited 0. Its SHA-256 is `bfed6e0339e8046facf6e7b9b32bdf68c0643d5e85be392dc6a79e4563334c1a`, and it has no candidate coverage gap and no waiver. It carries 209 judgments and re-verifies 20 claims: 14 `affected` (GDD2-102, 103, 104, 105, 106, 108, 109, 110, 217, 218, 219, 220, 221 and 233), 1 `touched` (GDD2-107) and 5 `source_changed` (GDD2-002, 005, 080, 115 and 204). No claim is removed.

The five `source_changed` claims cite the Git Deep Dive Module 3 page, which changed on `main` after the parent seed (PR #4515), so its path candidate now binds blob `61508f99b17701a3424eda4bcf945cde0c950d0f` instead of `69b0905542caf13c669ad9f08a5930634c7a3793`. Path candidates bind at the current head, so this cannot be avoided.

Because the prior set reports an omission, the census scope is `page`, as procedure section 3 sets it; `--full-census` was not passed. The changed range is lines 405-431.

### Fix round 5 batch plan

The builder's plan is fixed: claim order, at most 12 claims per batch, 2 batches. Batch 1 owns the whole-page census.

| Batch | Claims |
| --- | --- |
| 1 | GDD2-002 to GDD2-110 (12 claims) |
| 2 | GDD2-115 to GDD2-233 (8 claims) |

## Editorial

The page changed and the guidance editorial record binds the page digest, so Gemini 4 Neon High (Google) on AGY made one read-only call at the final bytes. The route attested `gemini-4-neon-high` at high effort.

| Call | Task, run nonce | Pinned head | Page SHA-256 | Reply SHA-256 | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | `turn-kd-37-gdd2fix5-ed1`, `f6a70789a484479db11fc1b3fc74fc42` | `1ed9d5d1df876545a8cc6d9b6859f95daa98dfa9` | `0966e9139bf805c644048388c05095afe8588637841c7ca2ae900592f5aa6883` | `600876dfcb19edd0d6a8baba7572d537deb2c281985b4377ebec90d70d0bcc0b` | APPROVE; D 36/40 (D1 5, D2 4, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4), L 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4); 39 of 39 guidance claims and 31 of 31 contingent decisions approved; no finding |

Every score is at least 4, so the floors (every D at least 4 with a sum of at least 33, every L at least 4 with a sum of at least 21) hold, and the call found no material finding. The scores equal those of the fix-4 call 2 on the parent page. The 31 contingent advice decisions on factual claims that share a line with an advice label are the same set as in the fix-4 record: GDD2-013, 036, 037, 039, 047, 048, 049, 058, 059, 063, 065, 071, 072, 077, 078, 086, 088, 098, 103, 104, 105, 108, 110, 111, 113, 127, 130, 131, 132, 167 and 229.

The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-5-guidance-editorial.json) comes from this call. It binds the final page digest and names the same 39 guidance claim IDs as the seed, which equal the set that the fix round 4 verifier judged as advice.

## Lab

The page changed outside the Hands-On Exercise, so the lab proof rebinds its page digest only. No exercise statement or code block changed. The hosted **Lab proofs on kind** run on the pull request head is the pre-merge check; the fix round uses only the run on the push of the merge to `main`.

## Review fixes

Review round 1 (GPT-6.2 Sol, task `turn-kd-37-gdd2fix5-rv1`, head `1a214e4b`) requested changes for one P2 finding about this record, fixed here; the page, seed, proof and editorial record are unchanged.

| Finding | Fix |
| --- | --- |
| F1: the record said fix round 4's whole-page census found the omission, but that round's census scope was `changed`; it said the cut removed three words; and it said the 39 guidance claims are every claim on labelled lines, although 31 factual claims share those lines | The opening paragraph names fix round 4's changed-range census; the disposition says two words and a comma; the census section says every labelled line has at least one guidance claim and that 31 factual claims share those lines |

The census for this class (a record statement about scope or counts that its evidence does not match) covered every census, count and scope statement in this record and in the PR body; no other member was found.
