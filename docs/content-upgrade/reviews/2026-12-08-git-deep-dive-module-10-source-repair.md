# Git Deep Dive 10 source-round preparation (#2278)

## Baseline and scope

The 687-line English lesson at main `994addafe136e6b24cd95b746affbac8fc87a82b` has Git blob `b3d6784bee20a7dc0b17cc5f1e8f97688205db8a` and SHA-256 `0c267693186005b321137d85e4995e39b2d6ae1d16688d44fb4e233e7ecc61e4`. The canonical seed path is absent at that commit. Claude Opus 5.5 (Anthropic, Claude Code) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson is the last module of Git Deep Dive and bridges Git practice to GitOps. The repair keeps the teaching on the durable spine: the OpenGitOps v1.0.0 principles, Kustomize bases and overlays, tag-based promotion, drift diagnosis and repository controls. Argo CD is a labelled worked example, Flux equivalents and project facts sit in a dated snapshot, and advice carries a "Lesson advice" label. The task ends at preparation for the first source round.

## Baseline lab decision

The shared lab inventory finds nine fenced blocks under Hands-On Exercise: three Bash blocks (the setup, the directory layout and the two `kubectl kustomize` renders) and six YAML blocks the learner had to type into files by hand. The exercise asks the learner to run commands, so lab execution applies. The baseline setup works under the learner's home directory, sets no Git identity, runs no Git command after `git init`, has no cleanup and checks none of its success criteria.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` on the main bytes. Teaching scored 22/40 and the lab 10/25. The verbatim reply, provenance and digest are in [the baseline editorial record](2026-12-08-git-deep-dive-module-10-baseline-editorial.md). The reviewer had no `kubectl` and reviewed the exercise by reading.

| Finding | Disposition |
| --- | --- |
| 1. Authorization "relies entirely on Git"; "Cannot access" in the diagram; unsourced "zero-trust" | Fixed. The authorization row adds the controller's own Kubernetes permissions (Flux's role-based access control section), the diagram has no attacker claim, and "zero-trust" is cut. |
| 2. Controllers always in-cluster; deleted Service always recreated | Fixed. The prose says the controllers run in a Kubernetes cluster without claiming it is the managed one, and the prediction answer conditions recreation on `selfHeal: true`, quoting the default from the Argo CD automated sync page. |
| 3. Argo CD and Flux conflated; `gitops-system`; log commands; self-updating Application | Fixed. The Application uses `argocd` with the apps-in-any-namespace rule, the controller log commands are cut, Argo CD terms are attributed to Argo CD and Flux's `GitRepository` plus `Kustomization` split is in the snapshot, and the app-of-apps pattern explains how a changed Application reaches the cluster. |
| 4. Loose OpenGitOps paraphrase; "the standard tool"; "in memory"; merge keys; "mathematically sound" | Fixed. The four principles are quoted from v1.0.0, Kustomize is described from the Kubernetes task page, the patch sentence states the `containers` merge key from the kubectl patch task page, and the other phrases are cut. |
| 5. Signing gaps; unsigned tags; "immutable" tags and history | Fixed. The illustration no longer repeats `-S`, the private-key and `ssh-agent` forms of `user.signingKey` are stated, `commit.gpgSign` is distinguished from `git tag -s` and `tag.gpgSign`, `gpg.ssh.allowedSignersFile` is explained, and the page states that objects are content-addressed while branch and tag names can move. |
| 6. Forge features presented as Git; code owners need a protection setting; tag rulesets | Fixed. Forge features are scoped to GitHub, the code-owner review setting is named, and GitHub rulesets for tags are added with their source. |
| 7. HPA guidance; Secrets sources; `1.35+` | Fixed. The page teaches removing `spec.replicas` first and `ignoreDifferences` with `RespectIgnoreDifferences=true` second; Secrets cite the Kubernetes good-practices page, Flux's decryption section and the SOPS README; the version claim is cut and the exercise names `kubectl` 1.37. |
| 8. Vendor specifics woven through the prose | Fixed. A dated Landscape Snapshot holds release, maturity, resource and change-detection facts; Argo CD is named as the illustrative worked example. |
| 9. Unsourced history and trivia; unpinned sources | Fixed. The 2017 origin item, the Crossplane item, the webhook "often" item and the scenario figures are cut; every source is pinned (Git v2.56.1, OpenGitOps v1.0.0, Argo CD v3.6.4, kustomize-controller v1.10.2, SemVer 2.0.0, SOPS v3.13.3) or is a current vendor page captured for the seed. |
| 10. No advice labels | Fixed. Advice carries "Lesson advice", and the Decision Framework and Common Mistakes tables have a "Lesson advice" column. |
| 11. Outcomes 2–5 unpractised; outcome 5 not achievable locally; quiz 2 and 4 | Fixed. Outcomes 4 and 5 are merged into one evaluation outcome that includes signing and verifying a release tag; the exercise now practises outcomes 1, 2 and 4 and the render-comparison step of outcome 3; quiz 2 (pruning tracking) is cut; after the final editorial, the hotfix scenario appears only in the in-body prediction and the exercise. |
| 12. Cards A–D and "Write ... before you continue" lines | Fixed. All four cards, all four lines and the in-line self-answered question are cut. |
| 13. Exercise isolation, YAML transcription, no checks, no Git | Fixed. The exercise is one isolated lab of seven Bash blocks with heredocs, goal, hint, solution and check per task, Git commits, an annotated tag, a worktree, a hotfix branch, a signed tag, cleanup and a transfer challenge. |
| 14. Repetition across sections | Fixed. Patterns and Anti-Patterns is cut; its distinct rows moved into Common Mistakes; the Decision Framework is one table and one advice line. |
| 15. Frontmatter time, banner, prerequisites, description, next module | Fixed. `timeToComplete` is removed (the course modules do not carry it), the banner uses the course plan's labelled estimate, Module 9 and Kubernetes Basics are linked, the description names the outcomes, and the next-module line is a title-and-route link. |
| 16 (nit). Unlabelled snippets, GNU `sed -i`, legacy image, "high availability" | Fixed. Both pipeline snippets are labelled illustrations, the `sed` pattern escapes its dots and names GNU `sed`, the exercise image is a practice name, and "high availability" is cut. |

## Cuts and outcome effect

| Baseline lines | Change | Effect on outcomes |
| --- | --- | --- |
| L1–14 | Description rewritten, `timeToComplete` removed, time labelled as a planning estimate, prerequisites linked. | None. |
| L18–24 | Five outcomes become four: outcome 5 ("implement branch protection and directory isolation") merges into the evaluation outcome, which now includes signing and verifying a release tag. | Implementing forge branch protection is no longer a stated outcome; it cannot be practised without a hosted forge. Directory isolation stays taught through the `CODEOWNERS` example. |
| L26–34 | Scenario kept as a labelled hypothetical without figures; the Kubernetes version sentence cut. | None. |
| L36–86 | Push and pull teaching kept with labelled illustrations; the AWS CLI line, the kitchen analogy, the `kubectl` alias sentence, the "limits" paragraph and the post-reveal line cut; the permissions paragraph becomes labelled advice. | Pre-apply schema and policy validation is no longer taught as a separate step. |
| L88–199 | Repository teaching, tree and YAML kept and corrected; the fintech scenario cut; branch-per-environment and repository separation become labelled advice; directory isolation moves to the security section. | None. |
| L201–269 | Promotion teaching kept; the Application fixed; the second-review paragraph and the release-mechanics paragraph shortened to labelled advice. | A separate promotion pull request is no longer taught as its own step; quiz 6 and the transfer challenge keep reviewed promotion. |
| L271–327 | Security teaching kept and corrected; the which-control question becomes labelled advice; the table rows rewritten; Secrets and break-glass sourced or labelled. | None. |
| L329–347 | Diagnosis kept as labelled advice and sourced facts; the `kubectl describe`, events and log commands, the admission and CRD paragraph and the alerting paragraph cut. | Inspecting Argo CD with those `kubectl` commands, CRD ordering and admission failures, and alerting on `OutOfSync` are no longer taught. |
| L349–366 | Patterns and Anti-Patterns cut; distinct rows moved into Common Mistakes. | None. |
| L367–386 | Decision prose becomes one labelled table and one advice line; the "use GitOps when" paragraph cut. | None. |
| L388–393 | Four Did You Know items replaced by three sourced items. | None. |
| L395–405 | Seven Common Mistakes rows become nine with a sourced "What goes wrong" column. | None. |
| L407–456 | Seven quiz questions become six; the pruning question relied on untaught tracking. | All four outcomes remain assessed. |
| L458–668 | Exercise rewritten as one isolated lab; Cards A–D cut. | Outcomes 1, 2 and 4 and the render-comparison step of outcome 3 are practised (the baseline practised outcome 1). |
| L670–687 | Sources pinned and extended; the next-module line is a title-and-route link. | None. |

## Final lesson metadata and exercise

The metadata values and their basis are fixed in [the metadata record](2026-12-08-git-deep-dive-module-10-metadata.md), which the seed cites for frontmatter, banner and exercise-framing claims. The course index is unchanged; its Module 10 row (title, 80–110 minutes, topics) still matches the page.

The exercise uses Bash, Git, OpenSSH `ssh-keygen` and `kubectl` 1.37 in one temporary directory, with no cluster. The setup removes the session's aliases and any shell functions named `git`, `kubectl` or `ssh-keygen`, clears Git's repository variables and the variables that change `cd`, `git init` and Git's diffs, ignores global and system configuration and attributes, and creates `infra` on `main` with a local identity. Task 1 writes the base and renders it. Task 2 writes the staging and production overlays and checks both renders. Task 3 commits and creates the annotated tag `v1.0.0`. Task 4 lands an image change on `main` through the Kustomize `images` field and compares the production renders at `v1.0.0` (through a detached worktree) and at `main`. Task 5 cuts `hotfix-1.0.1` from `v1.0.0`, adds a memory limit, creates a practice SSH key and allowed-signers file, signs and verifies `v1.0.1`, and shows that it is one commit after `v1.0.0`, does not contain `main` and still renders image `1.4.0`. Cleanup removes the directory.

## Lab decision and proof

Lab execution applies. The final inventory has seven required Bash blocks and 54 statements. `scripts/labs/proofs/gdd-10-gitops-bridge.json` checks the isolated setup (repository variables, `CDPATH`, `GIT_TEMPLATE_DIR`, aliases and shell functions, no active hook in the new repository, configuration and attribute isolation, branch and identity), the base files and the rendered replica and image lines, both overlay renders (staging variable and replica count, production replicas and CPU limit, no staging variable, the image coming only from the base), the annotated tag and its commit, the detached release worktree, the single changed image line between the two renders and the one-commit range, the signed tag (its SSH signature block and a good signature for the practice principal), the hotfix range, ancestry and render, and the removal of the practice directory. A local run with the pinned `kubectl` v1.37.3 (Kustomize v5.8.1), Git 2.53.0 and OpenSSH 10.2 passed all 54 statements. A hostile-session run (an inherited `GIT_DIR` and `GIT_WORK_TREE` pointing at another repository, a `CDPATH` decoy directory named `infra`, `GIT_CONFIG_PARAMETERS`, `GIT_EXTERNAL_DIFF`, a global `.gitconfig`, global attribute and ignore files for `*.yaml`, a `GIT_TEMPLATE_DIR` whose `pre-commit` hook always fails, and an exported `git` shell function) also passed all 54 statements and left the decoy and the other repository untouched.

## Final editorial and repair

The verbatim replies, provenance and digests of the calls below are in [the final editorial record](2026-12-08-git-deep-dive-module-10-final-editorial.md).

Gemini 4 Neon High (Google, native AGY, high effort) reviewed head `aca9dd1e20fb1024cfa87b58bda54f17fa27d1ef` (page SHA-256 `0782eda2cef379cf649ca1507e6f2767ac749e5634b5ed4ead39b2b99e0152a7`) as task `turn-kd-38-gdd10prep-ed2`. It returned `NEEDS_CHANGES`. Teaching scored 33/40 (D1–D8: 4, 5, 4, 4, 3, 5, 4, 4) and the lab 21/25 (L1–L5: 4, 5, 4, 4, 4). It found 13 baseline findings resolved and 3 partly resolved, approved 28 of the 29 guidance claims and rejected `GDD10-G28`. It had no `kubectl`; it ran the Git and `ssh-keygen` statements of every block, which printed the stated results, and the proof's binding check.

| Finding | Disposition |
| --- | --- |
| ED2-1 (material). Quiz question 3 repeated the hotfix prediction; automated-sync rollback was not assessed. | Fixed. Question 3 now asks how to return an automated-sync Application from a faulty `v1.5.1` to `v1.5.0`; the labelled answer changes `targetRevision` in Git, cites the rollback restriction and the re-tagging advice, and is guidance claim `GDD10-G26`. |
| ED2-2 (material). The snapshot attributed Flux's Git polling to the Kustomization interval. | Fixed. The Flux cell says Git is fetched at each `GitRepository`'s `.spec.interval` and each `Kustomization` reconciles at its own interval and when the source revision changes; the source-controller v1.10.2 GitRepository specification is captured and listed in Sources. |
| ED2-3 (material). GitHub branch protection and quiz question 6 omitted the administrator bypass and the organization-only push restriction (`GDD10-G28` rejected). | Fixed. The security paragraph states the default administrator and bypass-role exemption, the "Do not allow bypassing the above settings" setting and that push restrictions are for organization repositories; question 6's answer disallows bypassing and asks for a tag ruleset with no bypass actors. A census of every forge rule on the page found one more member, ruleset bypass lists, now stated beside the tag ruleset sentence. |
| ED2-4 (nit). The controller's reach was stated before the Kubernetes permission limit. | Fixed. The first sentence of the security section now ends at what the controller's Kubernetes permissions let it apply. |
| ED2-5 (nit). The self-heal Did You Know item read as contradicting the no-retry row. | Fixed. The item states the one-sync-per-commit rule and that `selfHeal` re-attempts after the timeout. |

Gemini 4 Neon High reviewed head `c43838f98e1a25f98a6f76602d5a4f97f41a9860` (page SHA-256 `56687d9441da2893d3d0730f842cde4b486d69e01da44a0df0d7b74c4a092818`, the bytes after the ED2 fixes) as task `turn-kd-38-gdd10prep-ed3`. It returned `APPROVE` with teaching at 37/40 (D1–D8: 4, 5, 5, 4, 5, 5, 4, 5) and the lab at 21/25 (L1–L5: 4, 5, 4, 4, 4), found all 16 baseline findings and all five ED2 findings resolved, approved all 29 guidance claims and raised no material finding. The review of record then changed the page (F1 below), so ed3's approval binds earlier bytes.

| Finding | Disposition |
| --- | --- |
| ED3-1 (nit). The snapshot's release row names only kustomize-controller v1.10.2, while the change-detection row and Sources also use source-controller v1.10.2. | Declined. The row records the release whose controller the lesson's Flux resource examples come from; the Sources list names the source-controller v1.10.2 specification. Editing the page would move the digest that ed3's guidance approval binds. |

## Review of record, round 1

Gemini 4 Neon High (Google, native AGY, high effort), the resolver's pick, reviewed head `479c13d0a1f9fa804e39bb247e432b488a1609f3` as task `turn-kd-38-gdd10prep-rv1` and returned `APPROVED` with two P3 notes. The verdict is recorded on the PR. It audited the 208 claims against their captured sources, the proof and seed bindings, the packet build and the records.

| Finding | Disposition |
| --- | --- |
| F1 (P3). The setup ran `git rev-parse` before `unalias -a`, and an inherited `GIT_TEMPLATE_DIR` with an active `pre-commit` hook blocked Task 3's commit. | Fixed as a class of inherited shell and Git state that acts before or survives the setup: `unalias -a` and `unset -f git kubectl ssh-keygen` now run first, and `GIT_TEMPLATE_DIR` is unset, so `git init` uses the default template, whose hooks are samples. The proof checks that no alias, function or `GIT_TEMPLATE_DIR` remains and that the new repository has no non-sample hook; the hostile-session run adds both inputs. The page bytes changed, so the seed and proof were regenerated and a post-review confirmation editorial is run under the lead's ruling. |
| F2 (P3). The census sentence did not name the frontmatter `sidebar:` key and the structural delimiters. | Fixed in the census sentence below; the census itself is unchanged. |

## Post-review confirmation editorial

With the lead's approval of one confirmation call, Gemini 4 Neon High reviewed head `d9b53f824827d8acd02da3ec467f5e3b5d239843` (page SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`, the final page bytes) as task `turn-kd-38-gdd10prep-ed4`. It returned `APPROVE` with teaching at 37/40 (D1–D8: 4, 5, 5, 4, 5, 5, 4, 5) and the lab at 21/25 (L1–L5: 4, 5, 4, 4, 4), found the setup change correct and complete, approved all 29 guidance claims for the final digest and raised no finding. Its control run showed that the failing template hook blocks a commit when `GIT_TEMPLATE_DIR` is not unset, and that Task 3's commit succeeds with the new setup. The verbatim reply is the "Call ed4" section of [the final editorial record](2026-12-08-git-deep-dive-module-10-final-editorial.md), and [the guidance editorial record](2026-12-08-git-deep-dive-module-10-guidance-editorial.json) lists the approved claim IDs for this page digest.

## Seed and source-round hand-off

The canonical seed binds the page bytes of this preparation. It holds 208 claims, 29 of them labelled `author_guidance` with 59 premises, and 77 sources: 71 captured upstream sources and 6 repository files. Git behaviour is cited from Documentation and source files at tag `v2.56.1`; Argo CD from its documentation at tag `v3.6.4`; Flux from the kustomize-controller and source-controller specifications at tag `v1.10.2`; Kustomize field names from its type definitions at tag `kustomize/v5.8.1`, the version that `kubectl` 1.37 embeds; OpenGitOps from its v1.0.0 documents; Kubernetes from kubernetes.io; GitHub features from GitHub Docs; project maturity from the CNCF project pages; and shell tools from their man pages. Argo CD's declarative-setup page was not used: its example GCP credential makes the seed's secret scan refuse it, so the example Application spec, the apps-in-any-namespace page and the cluster bootstrapping guide are cited instead. No lab-proof file is a candidate. The packet from main's builder exits 0 with no literal or link gap and no waiver. Every guidance premise was replayed against a captured quote with `validate_positive_evidence` before seeding and again against the seed. A per-claim token census compared every flag, environment variable and dotted key in each claim with that claim's candidates; the only names not found are the practice variable `ENV_NAME`, the combined `rm -rf` flags (the `rm` manual documents `-r` and `-f`) and the host part of the two CNCF source links.

The author omission census covers every line of the page: frontmatter, banner, prose, lists, tables, diagrams, quiz questions and answers, commands, success criteria, sources and the next-module link. Every non-blank line outside headings, table header and separator rows, fence delimiters, disclosure markup, the frontmatter delimiters and its `sidebar:` key, the banner's empty quoted lines and the horizontal rule lies inside a claim (the `order: 10` line under `sidebar:` is claim `GDD10-004`), and a character-level pass finds no letter or digit outside a claim span on those lines. The evidence archive retains the census table.

The round plan has 18 batches of at most 12 claims each, in claim order. Batch 1 also checks the whole-page omission census.
