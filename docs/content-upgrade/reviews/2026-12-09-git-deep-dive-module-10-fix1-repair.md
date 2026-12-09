# Git Deep Dive 10 fix 1: repair of the round-1 negatives (#2278)

This repair answers the 63 negative judgments of [source round 1](2026-12-09-git-deep-dive-module-10-round1-round-record.md) (37 claims and 26 premises in 14 classes) for the English lesson `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md`. It is the author record of the fix-1 seed. Fix round 1 then re-verifies the changed claims against the round-1 verdicts as its prior set.

## Author

Claude Opus 5.5 (Anthropic) wrote the page changes, the seed and the scenario record, in task `turn-kd-38-gdd10fix1`; every commit carries the trailer `X-Agent: claude/turn-kd-38-gdd10fix1`. The author family is the same as the preparation's, so the round-1 verifier (GPT-6.2 Sol, OpenAI) stays independent and its carried judgments stay valid.

## Method

Each member was first tried seed-only, by adding a candidate that states it. The page changed only where no captured source supports the sentence as written; then the sentence was narrowed to the source's wording or cut. Five sources were captured for this repair: the Argo CD v3.6.4 notification catalog, the Kubernetes authorization page, GitHub's "About webhooks" and GitHub's Actions secure-use reference. A frozen record, [scenario and snapshot](2026-12-09-git-deep-dive-module-10-fix1-scenario-and-snapshot.md), states the opening scenario's stipulated facts and the retrieval dates behind the snapshot's month. Changed Git statements were checked in a scratch repository with Git 2.53.0: an SSH-signed tag fails `git tag -v` when the allowed-signers file lists only another key and passes when it lists the signer's key, and `git tag -s` on a named earlier commit tags that commit.

The four exercise-output members cannot bind `lab_run` evidence in this repair: the page bytes change here, and the existing main-push lab run names the old page digest, so its statements would be refused (`lab_run_page_mismatch`). The fix-round reseed after this merge binds the main-push run of the merged bytes to them, seed-only.

## Classes and dispositions

| Class | Member | Disposition | Change |
| --- | --- | --- | --- |
| 1 Hypothetical scenario details | GDD10-012 | page edit and seed | The scenario now states its facts in order (the job applied the variable; a later hand edit removed it; no commit has triggered the pipeline since). Candidate: the scenario record replaces the metadata record. |
| 1 | GDD10-013 | page edit and seed | Narrowed to the two answers the scenario states: the repository and the live object. Candidate: the scenario record. |
| 2 Push-pipeline side | GDD10-076 | page edit and seed | The sentence names the setups: this lesson's push pipeline and a repository protected with the controls above. Candidates: GitHub webhooks, protected branches. |
| 2 | GDD10-077 | seed-only | Added GitHub "About webhooks", which lists triggering CI pipelines on an external CI server when code is pushed. |
| 2 | GDD10-079 | cut | The Audit trail row is removed; no captured source states where push deployment history lives. Effect: the comparison table keeps credentials, drift and authorization; versioned history stays taught by the OpenGitOps principles and the Argo CD best-practices reasons. |
| 2 | GDD10-081 | page edit and seed | The push cell now says the CI job's cluster credentials decide what it can change, and that on GitHub Actions any user with write access has read access to all repository secrets. Candidates: Kubernetes authorization, GitHub secure-use reference. |
| 3 Shown manifest and command details | GDD10-017 | page edit | The apply line gains `-n production`, the namespace the rollout line watches. |
| 3 | GDD10-042 | page edit | The production patch sets only the replica count and a memory limit, the fields of the captured Kubernetes example; CPU and requests are removed. |
| 3 | GDD10-045 | page edit | The prediction answer names five replicas and the memory limit, as the captured render shows. The overlay description on the same block now says "the container's memory limit" (GDD10-039). |
| 4 Exercise outputs without lab evidence | GDD10-059 | cut | The pointer "The exercise practises this with `git switch -c <branch> <tag>`" is removed. Effect: none on the outcomes; Task 5's hint teaches the same command. |
| 4 | GDD10-132, GDD10-134, GDD10-138 | lab_run after merge | Seed-only in the fix-round reseed: the main-push run of the merged bytes is bound to each output statement; the `git tag -v` claim splits into its stdout and stderr parts. |
| 4 | GDD10-146 | seed now, lab_run after merge | Added `rev-list-options.adoc` now; the fix-round reseed binds the run's verification statements. |
| 5 Promotion target mapping | GDD10-053 | page edit | The diagram tags the tested commit by name: "git tag -a v1.5.0 on the tested commit". |
| 5 | GDD10-141 | page edit | The challenge names a published repository URL and the `catalog-api/overlays/prod` path the Application must deploy at `v1.0.1`. |
| 6 Statements beyond any candidate | GDD10-065 | page edit | Cut "These are GitHub features; other forges have their own settings." |
| 6 | GDD10-092 | seed-only | Added the scenario and snapshot record, which dates each snapshot row's captures (all retrieved 2026-12-08). |
| 6 | GDD10-101 | seed-only | Added the captured Kubernetes images page. |
| 7 Overgeneralized tool rule | GDD10-073 | page edit | Uses the gpg.adoc rule: the file can also trust an SSH certificate authority (`cert-authority`); verification fails when the file trusts neither the key nor a certificate authority for it. |
| 7 | GDD10-G19 (+I1) | page edit | Without self-healing, a live change "does not by itself trigger" automated sync, the auto_sync.md wording. |
| 7 | GDD10-G23 (+I1) | page edit and premise | Quotes the auto_sync.md rule and adds that a configured `retry` policy retries the failed operation; new premise P2. |
| 7 | GDD10-G24 (+I1) | page edit and premises | Remove `spec.replicas` following the HPA migration steps (avoids the one-time drop to one replica); ignore during sync only for an existing Deployment. New premises P3, P4. |
| 7 | GDD10-G25 (+P2) | page edit and premise | A base change reaches every overlay that does not patch the same field; P2 rewritten. |
| 8 Hotfix release premises | GDD10-G06 (+P2, I3) | page edit and premise | A tag on current `main` releases the tree of `main`'s latest commit; the prediction prompt states the fix does not depend on the upgrade; P2 rewritten to the tag-to-tree rule. |
| 9 Emergency access premises | GDD10-G01 (+I3) | cut | Cut "and keep human write access for documented emergencies". Effect: the advice keeps the controller as routine writer. |
| 9 | GDD10-G10 (+I2) | cut | Cut the break-glass clause; the advice now covers any direct live change: commit the intended state or let the controller restore it. |
| 10 Secret delivery premises | GDD10-G09 (+I2) | page edit and seed | Narrowed to files encrypted with a tool such as SOPS and a controller that can decrypt them, such as Flux's Kustomization. Candidate: SOPS README. |
| 10 | GDD10-G16 (+I1) | seed, then page edit | Added the Flux Kustomization spec and SOPS README; new premise P2 (Flux decrypts SOPS-encrypted Secrets). After editorial ed1 (NIT 2), the advice cell drops "or secret-store references" to match the narrowed GDD10-G09. |
| 11 Environment layout premises | GDD10-G02 (+I2, I3) | page edit and seed | "a single review shows every environment's difference" narrowed to "each environment's difference from the base is a patch in its own overlay directory"; third page premise and seed P3 on the Application's `path`. Candidate: Argo CD application.yaml. |
| 11 | GDD10-G18 (+I2) | page edit | "lives in branch history" becomes "can end up in its branch's history". |
| 12 Controller status and drift | GDD10-G11 (+P3) | seed-only | Added the Argo CD notification catalog (Application `status.sync.status`, `status.health.status`); P3 reworded to the Application's status. |
| 12 | GDD10-G15 (+I1, I2) | cut and seed | Cut "unauthorized Services" (I1: no source states that a controller removes resources it does not manage); "with self-healing" added and auto_sync.md cited for I2; new premise P3. |
| 12 | GDD10-G27 (+I2, I3) | page edit, cut and seed | "errors" narrowed to "the error message of its last sync operation" (notification catalog, new P2); cut "Repeated syncs do not fix a rendering, permission or policy error" (I3). |
| 13 Signing and credential premises | GDD10-G08 (+I3, I4) | page edit and premises | Reviews bind "the people the rule applies to"; a valid signature shows "a key you trust signed the commit"; the stolen-credential case is cut. P1 and P3 reworded; gpg.adoc added. |
| 13 | GDD10-G22 (+P2) | seed-only | Added the Kubernetes authorization page; P2 reworded to its rule (requests are denied by default and need an allowing authorizer). |
| 14 Completeness of production controls | GDD10-G28 (+I2 to I6) | page edit and premises | Adds stale-approval dismissal (I3), code owners for the production Application's manifest and for `CODEOWNERS` itself (I5, I6), and states two gaps: no control checks that a new tag points to a reviewed commit (I2), and admins can still edit or delete rulesets (I4). New premises P6 to P8. |

## Census

Every class was censused over the page and the seed with `git grep` before the push (patterns for other forges, emergency or break-glass access, secret-store references, stolen credentials, CPU requests, single review, "necessarily", unauthorized resources, repeated syncs and CI logs). After the ed1 changes below, no pattern has a hit on the page.

## Editorial

Gemini 4 Neon High (Google) wrote editorial call ed1 on the first repaired bytes (page SHA-256 `ddc0946a8350b28fb15a2368f817d4ad122270f779f451bbe443a5409d844c53`): `NEEDS_CHANGES`, D 36/40, L 21/25, all 29 guidance claims approved, one MATERIAL finding and three NITs. The MATERIAL finding: the Quiz 6 answer named controls and limits (stale-approval dismissal, owners for the production Application manifests and for `CODEOWNERS`, administrators editing rulesets, the tag-to-commit gap) that the security section did not teach. The fix adds five sourced sentences to that section (new claims GDD10-180 to GDD10-184: stale-approval dismissal, an owner for `CODEOWNERS` itself, the illustration's owners, ruleset operations on tags, administrators editing rulesets), adds the production Application manifests directory and `/.github/CODEOWNERS` to the illustrative `CODEOWNERS` file (GDD10-066), and asks in the Quiz 6 question "and what gaps remain?" (GDD10-107). NIT 2 was taken (GDD10-G16 above). NIT 3 (wording of the "Pressing sync repeatedly" cell) and NIT 4 (adding the sync-operation message to step 3 of the path of intent) were declined: NIT 3's cell already states both sourced rules, and NIT 4 would reopen the unchanged diagnosis section.

Call ed2 on the final page bytes (SHA-256 `3ad6a5919329e7b87380acc1205bf6084500fbb5fb81bb413e7e5884630aa5e4`, 721 lines) returned `APPROVE`: D 37/40 (every D at least 4), L 21/25 (every L at least 4), all 29 guidance claims approved, the MATERIAL finding resolved and no MATERIAL finding open. Its three NITs (a long security paragraph, and ed1's NITs 3 and 4 carried) are left for a later touch, since each would reopen claims for wording only. Both calls are recorded verbatim in the [fix-1 editorial](2026-12-09-git-deep-dive-module-10-fix1-final-editorial.md); the [guidance record](2026-12-09-git-deep-dive-module-10-fix1-guidance-editorial.json) binds the final page digest and approves the 29 guidance claim IDs, the same set the seed classes as advice.

## Reseed and packet

The seed was rebuilt with `--parent-seed` (the round-1 seed, SHA-256 `203b2316f618700cc47e926602a24bdac551076fc10ffb4c9464d9a412bdabf5`). The packet was built with main's builder, the round-1 verdicts as prior set (SHA-256 `36c569e5e8893100543d8cddb9f91021bf86a62b85d5f160cd8af2ce478d89e7`) and `--reverify GDD10-094 --reverify GDD10-099 --reverify GDD10-G17`; it exited 0 with no coverage gap and no waiver. Results are in the PR body.
