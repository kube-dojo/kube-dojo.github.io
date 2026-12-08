# Git Deep Dive 7 baseline editorial (#2278)

Independent whole-page editorial on the main bytes before the repair. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd7prep-ed1`, run nonce `758fcd4f44304dc6abaeac6bbfa898a9` |
| Pinned head | `b37e028082b6bf896f089672c47f334c5e7d9c5f` (lesson bytes equal to `main` `6e0438171fad746b946889f1ea39c895befde6d8`) |
| Lesson | blob `700fbcf0e00b06a2e92d3d235bfa6dc60e29573d`, SHA-256 `09b11a67c265ce9e0f1565b78e25626eca014842e84229003a368f03e8d9ecca`, 833 lines |
| Finished | 2026-12-08T12:01:28Z |
| Sealed reply SHA-256 | `9e751eeb6b5ec41c3f764e8e501f613fc93f01a70778f33350d8bc17a48d97ee` |
| Verdict | `NEEDS_CHANGES`; D1-D8 4, 3, 2, 3, 3, 3, 3, 3 (24/40); L1-L5 3, 3, 3, 2, 2 (13/25) |

The reply below is verbatim except that 1 local checkout link was shortened to `[redacted]/`; the sealed reply's digest is above.

---

VERDICT: NEEDS_CHANGES

Target: [module-7-remotes-prs.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md) (833 lines; HEAD `b37e028082b6bf896f089672c47f334c5e7d9c5f`). Lab and Git checks executed in disposable `mktemp -d` scratch directories under `git version 2.53.0` (`GIT_CONFIG_NOSYSTEM=1`, clean `HOME`). Citation Gate (`docs/quality-rubric.md`): **FAIL** (uncited factual/chronological claims, broken URL on L828, simulated CLI outputs, unscoped forge claims).

## Module Scores (D1–D8)

Pass floor: every D >= 4 and sum >= 33/40. Result: **24/40 (FAIL)**.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 4/5 | Five measurable Bloom's L3–L5 outcomes use strong action verbs, though LO4 (K8s review evidence) and LO5 (signed commits) are only partially delivered. |
| D2 Scaffolding & Structure | 3/5 | Logical arc from refs to PRs is broken by an incorrect fast-forward diagram, unexercised Kubernetes detours, an unexplained jump from atomic commits to squash-merge, and headingless Cards A–E inside Task 7. |
| D3 Active Learning | 2/5 | Violates all five Prediction and Transfer Cards clauses via five duplicate cards, post-reveal response instructions, and banned disclaiming transition copy across every in-body prompt. |
| D4 Real-World Connection | 3/5 | Practical collaboration tradeoffs are well framed, but unscoped forge claims, unsourced advice (§7, Did You Know), simulated outputs, and unexercised `kubectl` detours fail source-receipt hygiene. |
| D5 Assessment Alignment | 3/5 | Analytical quiz questions overlap with body prompts and Cards B/E, while the lab omits LO3 lease-rejection recovery, LO5 SSH signing verification, and runnable atomic-commit checks before branch deletion. |
| D6 Cognitive Load | 3/5 | Heavy bloat repeats the same five concepts across seven overlapping devices (e.g., the explicit-lease loop ~10 times) while under-explaining modern `git pull` defaults and SSH verification. |
| D7 Engagement & Motivation | 3/5 | Clear, respectful tone is undermined by repetitive framing, boilerplate post-reveal disclaimers, and unlabelled prescriptive editorializing in §7. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Includes Patterns, Anti-Patterns, and a Decision Framework, but technical defects (fast-forward diagram, `git pull` defaults, missing `--force-if-includes` and `allowedSignersFile`, invalid Conventional Commits footer) weaken practitioner accuracy. |

## Lab Scores (L1–L5)

Pass floor: every L >= 4 and sum >= 21/25. Result: **13/25 (FAIL)**.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | Bare-repo fork simulation is realistic, but Tasks 1–7 are copy-paste scripts that abort in a clean environment without local Git identity, `mktemp -d` isolation, or cleanup. |
| L2 Progressive Difficulty | 3/5 | Linear happy-path sequence includes no failure injection (no lease rejection to recover from, no-op rebase in Task 7) and no stretch challenge. |
| L3 Understanding Over Memorization | 3/5 | Tasks verify execution mechanically without in-lab diagnostic questions, place atomic-commit verification after branch deletion, and rely on simulated non-hex outputs. |
| L4 Hint & Feedback Quality | 2/5 | Provides no tiered hints (concept/component/command) or error-recovery feedback, only a single `<details>` Solutions block with simulated output. |
| L5 Transfer Potential | 2/5 | Contains no generalization discussion, reflection prompt, or open-ended transfer challenge after cleanup. |

## Findings

1. **MATERIAL — L128–L134 (`Fast-Forward Merge` Mermaid diagram is factually wrong):** `C1(("C (origin/main)")) --> C2(("C' (main, after pull)"))` depicts a fast-forward as creating a new commit `C'`, whereas a fast-forward advances `main` to the existing commit `C` with no new commit object (`git-merge`, `git-pull`). **Fix:** Replace `C1 --> C2` with a single commit `C` carrying both pointers (e.g., `C (origin/main, main after fast-forward)`), and show `main` starting at `B` before the pull.

2. **MATERIAL — L110–L126, L152–L156, L479 (Modern `git pull` default on diverged branches omitted/misstated):** L112–L124 hardcodes `git pull` as `git merge origin/main`, and L126/L479 imply `git pull` merges diverged branches by default; verified on Git 2.53.0 (current in v2.56.1), unconfigured `git pull` on diverged branches aborts with `fatal: Need to specify how to reconcile divergent branches.` (exit 128) and prompts for `pull.rebase false`, `pull.rebase true`, or `pull.ff only`. **Fix:** Document all three reconciliation modes (`pull.rebase=false`, `pull.rebase=true`, `pull.ff=only` / `--ff-only`), state that modern Git aborts on divergence when unset, and update the sequence diagram and Common Mistakes row to match `git-pull` v2.56.1.

3. **MATERIAL — L371–L387, L473 (SSH commit signing omits local verification, key prerequisites, and forge-scoped rules):** Configuring `gpg.format ssh`, `user.signingkey ~/.ssh/id_ed25519.pub`, and `commit.gpgsign true` without `gpg.ssh.allowedSignersFile` causes `git log --show-signature` to fail (verified on Git 2.53.0: `error: gpg.ssh.allowedSignersFile needs to be configured and exist for ssh signature verification` / `No signature`); the section also omits the private-key/`ssh-agent` requirement, conflates GitHub and GitLab registration without scoping each forge's current docs (e.g., GitHub requires adding the key specifically as a Signing Key), and leaves "As of Git 2.34" uncited. **Fix:** Add `gpg.ssh.allowedSignersFile` (with `<principal> namespaces="git" <keytype> <pubkey>` format) and `git log --show-signature` / `git verify-commit` grounded in `git-config`/`git-log` v2.56.1, note private-key access, cite Git 2.34 release notes, and scope badge/registration behavior to named forge docs (citing GitHub and GitLab or scoping strictly to GitHub).

4. **MATERIAL — L358, L472, L527–L530, L701–L706 (Conventional Commits v1.0.0 inaccuracies and invalid lab footer):** L358 places `!` "after the type", whereas Conventional Commits v1.0.0 requires `!` after the optional scope and immediately before `:` (`<type>(<scope>)!:`); L358 mixes spec-defined types (`feat`, `fix`) with non-spec types (`docs`, `chore`, `refactor`) without distinguishing spec vs. convention; L472 asserts Angular guidelines were "formalized in 2014" with no primary source; and Task 6 (L706) uses `Resolves PR #1`, which violates v1.0.0 footer token rules (spaces forbidden in footer tokens except `BREAKING CHANGE`). **Fix:** Correct `!` placement to `<type>[optional scope]!:`, distinguish v1.0.0-mandated `feat`/`fix`/breaking semantics from extended types, remove or source the 2014 claim from an authoritative Angular/Conventional Commits doc, and change L706 to a valid trailer such as `Resolves: #1`.

5. **MATERIAL — L233, L237–L251, L264, L448–L452 (`--force-with-lease` omits `--force-if-includes` and has imprecise descriptions):** L237–L251 explains the background-fetch blind spot of implicit `--force-with-lease` without teaching Git's documented companion `--force-if-includes` / `push.useForceIfIncludes` (`git-push` v2.56.1); L233 inaccurately says `--force` disables "lease checks" (it overrides ancestor/fast-forward checks); and L449–L450 ("Capture remote tip ID... -> `git pull --rebase`") does not clarify that the captured lease ID must be the *feature branch's* remote tip (`origin/<feature>`), not the upstream base branch. **Fix:** Add `--force-if-includes` / `push.useForceIfIncludes` alongside explicit `--force-with-lease=<ref>:<expect>`, tighten L233 to `git-push` wording, and clarify which remote ref is captured in the Decision Framework flowchart.

6. **MATERIAL — L88–L91, L189–L194, L286–L298, L791–L811 (Simulated CLI outputs presented as real):**
   - `git remote -v` (L89–L90, L190–L193, L792–L795) uses space-padded columns, whereas real Git outputs `<name>\t<url> (fetch|push)` with a literal tab (verified on Git 2.53.0: `origin\t../origin.git (fetch)`).
   - `git add -p` (L286–L298) omits `index`/`---`/`+++` headers and the `(1/1)` counter, and includes `s` (split) on an unsplittable contiguous addition hunk (real Git 2.53.0 prints `(1/1) Stage this hunk [y,n,q,a,d,e,p,P,?]? `).
   - Solutions `git log --oneline` (L801–L810) uses impossible non-hex hashes (`e4f5g6h`, `i7j8k9l`, `m0n1o2p`) and shows `(HEAD -> ...)` decorations without `--decorate=short` (omitted when non-TTY under `log.decorate=auto`).
   **Fix:** Replace every CLI output block with verbatim captured output from a real Git run (explicitly using `--decorate=short` for logs and noting commit hashes vary per run), or label illustrative schemas explicitly without fake hashes.

7. **MATERIAL — L548–L585, L709–L729 (Hands-On Exercise fails in a clean environment and lacks isolation/cleanup):** Running Task 1 as written in a clean `HOME` on Git 2.53.0 fails at L582 (`git commit`) with exit code 128 (`Author identity unknown`). It also creates `git-collab-workspace` in the current directory instead of `mktemp -d`, initializes bare repos without `-b main` (leaving bare `HEAD` at `refs/heads/master` and emitting default-branch hints), leaves `origin/feat/nginx-deployment` unpruned on `origin.git`, makes Task 7's `git fetch upstream && git rebase upstream/main` (L726–L727) a guaranteed no-op immediately after `git push upstream main` (L714), and provides no final workspace teardown. **Fix:** Start in `LAB_DIR=$(mktemp -d)`, initialize bare repos with `git init --bare -b main`, set repo-local `user.name`/`user.email`, simulate an upstream commit (e.g., from a second clone) so Task 7's `git fetch upstream` + `git rebase upstream/main` genuinely reconciles divergence, delete the remote feature branch with `git push origin --delete feat/nginx-deployment`, and add a final `rm -rf "$LAB_DIR"` cleanup step.

8. **MATERIAL — L657–L679, L776–L814 (Lab checkpoints broken/unverified and missing LO3/LO5 coverage):**
   - Solutions L798 tells the learner to run `git log --oneline` "before squashing" *after* Task 7 (L720) already deleted `feat/nginx-deployment`, leaving Success Criterion 2 (L779) unverified.
   - Task 5 never simulates a remote update to trigger a `--force-with-lease` rejection and recovery (LO3).
   - No lab task exercises SSH commit signing, `gpg.ssh.allowedSignersFile`, or `git log --show-signature` (LO5), nor `git add -p` (LO4).
   - No command verifies `replicas: 3` landed on `origin/feat/nginx-deployment` or `main` (Success Criteria 4–5).
   **Fix:** Move the atomic-commit `git log --oneline --decorate=short` checkpoint into Task 3/4 before Task 7, add a simulated conflicting push to `origin.git` in Task 5 so learners experience and recover from a lease rejection, add an SSH signing/verification task using a temporary `ssh-keygen` key + local `allowed_signers` + `git log --show-signature`, verify `replicas: 3` via `git show main:deployment.yaml`, and add tiered hints plus a transfer/reflection prompt.

9. **MATERIAL — L93–L102, L162–L171, L212–L221, L253–L262, L405–L414, L731–L774 (Systemic violation of Prediction and Transfer Cards rubric):**
   - Cards A–E (L731–L774) have no dedicated heading or opening outcome/task sentence (Clause 1), exceed the 0–4 card limit with 5 cards (Clause 4), omit an explicit question/decision prompt before `<details>` (Clause 3), and are 1-to-1 duplicates of all five in-body Pause-and-predict prompts (Clause 2; Card B also duplicates Quiz Q4, Card E overlaps Quiz Q6).
   - All five in-body Pause-and-predict blocks place the response instruction ("Write ... before you continue.") *after* `</details>` (Clause 3) paired with banned disclaiming transition copy ("The next paragraph/section is ... It does not ...", Clause 5).
   **Fix:** Delete the five post-reveal lines (L102, L171, L221, L262, L414) completely; retire duplicate Cards A–E (or replace with at most 3–4 genuinely *distinct* transfer scenarios under a dedicated `### Check Your Understanding` heading placed between Task 7 and Success Criteria with an explicit question before each `<details>`); and deduplicate Quiz Q4/Q6 against remaining in-body prompts.

10. **MATERIAL — L14, L30–L32, L104, L160, L274–L339, L363–L369, L392–L403, L463, L486, L527 (Unexercised Kubernetes detours and volatile version claims):** The module repeatedly invokes Kubernetes 1.35+, `kubectl apply --dry-run=server`, ConfigMap/Secret/Deployment semantics, `cert-manager`, and `helm 3.16`, none of which are executed by the lab or needed to teach Git remotes/PRs (and L14's full `kubectl` rule conflicts with `.claude/rules/module-quality.md` L59). **Fix:** Strip unexercised `kubectl` dry-run commands, Kubernetes 1.35+ API claims, and `cert-manager`/`helm` detours; keep examples focused on plain repository files (or minimal neutral YAML manifests clearly framed as text fixtures, without cluster-validation claims) so every technical claim is backed by Git/forge docs or the hosted Git lab.

11. **MATERIAL — L38, L175, L187, L217, L223–L227, L371–L386, L388–L404, L418–L436, L470–L473, L683, L711, L816–L830 (Source-receipt failures: unscoped forge statements, unlabelled advice, missing/broken sources):**
    - Forge behavior (PRs vs. Merge Requests, branch protection, verified badges, HTTP/SSH permission errors, "Merge PR") is attributed generically to "hosting platforms" or "GitHub and GitLab" without scoping each claim to a named forge's current docs (GitLab is never even cited in `## Sources`).
    - Section 7 (L388–L404: Rubber Stamp/Syntax Sniper/Ghost Reviewer/Monolith Approver, next-working-day SLA, tone scripts) and generalizations across L32, L80, L145, L227, L342, L373, L418–L436 are unlabelled advice / unsourced generalizations.
    - Did You Know #1–#4 (L470–L473) have zero citations (#4 also duplicates L373).
    - `## Sources` (L828) has an unlinked plain-text entry (`GitHub Docs: About pull requests`) and omits core Git docs used by the module (`git-remote`, `git-merge`, `git-branch`, `git-rebase`, `git-log`, `git-rev-parse`, `git-format-patch`, `git-faq` / Git 2.34 release notes) and GitLab docs.
    **Fix:** Scope every forge claim to a named forge (e.g., GitHub Docs, or explicitly separate GitHub Pull Requests vs. GitLab Merge Requests with current official URLs); cut or explicitly label engineering heuristics/conventions (trimming §7 to source-backed Git/GitHub review mechanics); cite every retained Did You Know fact (or cut unsupported trivia); fix L828's URL and add missing Git v2.56.1 reference citations with inline traceability.

12. **MATERIAL — L274–L276 vs. L681–L707 (Unresolved contradiction between atomic commits for surgical revert and squash-merging):** §5 argues atomic commits are essential so `git revert` is surgical during production incidents, then Task 6 squashes both atomic commits (`namespace.yaml` and `deployment.yaml`) into one commit on `main` without reconciling the tradeoff (losing per-commit revert granularity on `main`, and omitting `.git/SQUASH_MSG` and why squash-merge drops merge ancestry). **Fix:** Explicitly contrast merge-commit (`--no-ff`), rebase-merge, and `--squash` tradeoffs (citing `git-merge` v2.56.1 and GitHub's merge-method docs), explain `.git/SQUASH_MSG`, and state why a team chooses squash-merge despite coarser revert units on `main`.

13. **MATERIAL — L416–L487 (Bloat and repetitive restatement across overlapping summary sections):** The core mechanics (`fetch` vs. `pull`, fork triangle, explicit `--force-with-lease`, atomic commits) are restated nearly verbatim across §§1–6, Patterns & Anti-Patterns (2 tables + 3 paragraphs), Decision Framework (diagram + table + 2 paragraphs), and Common Mistakes (8-row table), inflating the page to 833 lines without adding new reasoning. **Fix:** Consolidate Patterns/Anti-Patterns, Decision Framework, and Common Mistakes into concise, non-overlapping tables where each row adds a distinct failure mode or decision boundary not already stated verbatim above.

14. **NIT — L68, L70, L104, L206 (Minor Git precision refinements):** L70 should state that `+` in `+refs/heads/*:refs/remotes/origin/*` permits non-fast-forward updates to the local remote-tracking ref (`git-fetch`); L104 should state that `--prune` removes stale remote-tracking refs under `refs/remotes/`, not local branches; L206 (`git rebase upstream/main` on local `main`) is safer as `git merge --ff-only upstream/main` when local `main` should mirror `upstream/main` without silently replaying accidental local commits. **Fix:** Refine wording per `git-fetch`/`git-merge` v2.56.1 docs.

15. **NIT — L47–L61, L203, L592, L688 (Minor diagram marker and legacy command):** The §1 Mermaid diagram puts `*` in front of every branch label (`* main`, `* feature/add-redis`, `* origin/main`), which mimics `git branch`'s single-active-branch indicator; L203/L592/L688 use `git checkout` / `git checkout -b` rather than modern `git switch` / `git switch -c`. **Fix:** Remove decorative `*` prefixes from non-active branch nodes in the §1 Mermaid diagram, and consider using (or noting) `git switch` / `git switch -c` for branch switching/creation.
