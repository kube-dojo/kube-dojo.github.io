# Git Deep Dive 9 baseline editorial (#2278)

Independent whole-page editorial on the main bytes before the repair. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd9prep-ed1`, run nonce `b6db96f6430a47c6bdfeb2583af296e9` |
| Pinned head | `5fca40103edb1b336e78a122af14d303e496d525` (empty pin; lesson bytes equal to `main` `994addafe136e6b24cd95b746affbac8fc87a82b`) |
| Prompt SHA-256 | `f540c52d2b20b64ea3efc6423c2d8ca4d781686c3c28b60f2fbcdf92c45eb6a2` |
| Lesson | SHA-256 `de39a695cf679c08a921880367c2f6aa0f04e5188e482ea7ee43fc47eb52607d`, 926 lines |
| Finished | 2026-12-08T21:13:48Z |
| Sealed reply SHA-256 | `32c02f70d23c4d27f6247e10e3d75950f61bf20ced98f0d9c20cd1e70c45a5a1` |
| Verdict | `NEEDS_CHANGES`; D1-D8 3, 3, 2, 3, 3, 3, 3, 3 (23/40); L1-L5 2, 3, 2, 2, 2 (11/25) |

The reply below is verbatim; it contains no local paths, so nothing was redacted.

---

VERDICT: NEEDS_CHANGES

## Rubric Tables

### Citation Gate (`docs/quality-rubric.md`)

- **Result**: **FAIL** (no `4/5` or `5/5` score is valid until cleared).
- **Reason**: Multiple concrete tool, safety, and Git-behaviour claims are untraceable to `## Sources` (`yamllint`, `Gitleaks`, `TruffleHog`, `Husky`, `git push --no-verify`, `git clone` templates, `git merge`/`git rebase`/`git reset`/`git clean`, Kubernetes 1.35 Deployments/Secrets/Sealed Secrets/Helm/Admission/Argo CD/Flux, hosted forge controls), several Git claims contradict the cited manuals (`git-rerere(1)`, `githooks(5)`, Conventional Commits v1.0.0), and `## Sources` includes an unrelated orphan link (`Kubernetes documentation: ConfigMaps`, never mentioned in the page).

### Teaching Rubric (D1–D8)

**Floor**: every D >= 4 and sum >= 33/40. **Result**: **FAIL** (sum 23/40; 0/8 dimensions meet the floor; Citation Gate failed).

| Dimension | Score | Reason |
|---|---|---|
| D1 Learning Outcomes | 3/5 | Measurable Bloom's Level 3–6 outcomes are stated, but LO1, LO2, LO4, and LO5 are not delivered faithfully across the content and exercise. |
| D2 Scaffolding & Structure | 3/5 | Logical progression across Parts 1–7, but disrupted by four post-reveal disclaimer lines, unheaded duplicate Cards A–D, generic prerequisites, and an ambiguous Task 5→6 repository handoff. |
| D3 Active Learning | 2/5 | All four Cards A–D duplicate the four in-body `Pause and predict` prompts, every `"Write ... before you continue"` instruction sits after its `<details>` reveal, and Card C/Part 5 teach an incorrect `rerere forget` claim. |
| D4 Real-World Connection | 3/5 | Uses realistic manifest/secret and long-lived rebase scenarios, but leaves third-party tools and safety claims unsourced, leaves practice advice unlabelled, and blurs server-side Git hooks with hosted forge controls. |
| D5 Assessment Alignment | 3/5 | Quiz Q1–Q7 test analysis well, but the exercise skips Conventional Commits (LO2), standardization comparison/frameworks (LO4), code-quality validation (LO1), and most diagnostic dimensions (LO5). |
| D6 Cognitive Load Management | 3/5 | Clean chunking and two diagrams, but undermined by heavy repetition of the local-hooks-are-not-security warning, a misleading `"Silently auto-resolves"` diagram, and mismatched `broken-deploy.yaml` line numbers. |
| D7 Engagement & Motivation | 3/5 | Clear, respectful practitioner prose overall, but weakened by four awkward post-reveal meta-disclaimers, repetitive caveats, and promotional frontmatter (`painless`, `peak productivity`). |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Includes dedicated Patterns, Decision Framework, and Common Mistakes sections, but omits `core.hooksPath`, misstates `git rerere forget` and `--no-verify` scope, and ships hooks that fail under `set -eu` or multi-line messages. |
| **Sum** | **23/40** | **Fails floor (23 < 33; all dimensions < 4; Citation Gate FAIL).** |

### Lab Rubric (L1–L5)

**Floor**: every L >= 4 and sum >= 21/25. **Result**: **FAIL** (sum 11/25; 0/5 dimensions meet the floor).

| Dimension | Score | Reason |
|---|---|---|
| L1 Scenario-Based Design | 2/5 | Brief task framing followed by prescriptive commands that mutate global config and `$HOME`, omit Git identity (failing in a clean environment), and do not clear inherited `GIT_DIR`. |
| L2 Progressive Difficulty | 3/5 | Tasks progress from template setup through hooks and rerere with a stretch task, but Task 5 contradicts its own global-config prompt and Task 6 regresses to a single trivial file rename. |
| L3 Understanding Over Memorization | 2/5 | Mostly verifies canned echo strings rather than reasoning, misses semantic-drift and comparison practice, and relies on a `git diff` check that prints no file content. |
| L4 Hint & Feedback Quality | 2/5 | Provides no tiered hints or troubleshooting loop—every task jumps straight to a single `<details>` block containing the full copy-paste solution. |
| L5 Transfer Potential | 2/5 | Tightly coupled to canned scripts with no generalization discussion, reflection prompt, or novel transfer challenge (Cards A–D only repeat earlier body prompts). |
| **Sum** | **11/25** | **Fails floor (11 < 21; all dimensions < 4).** |

---

## Scratch Execution Report

- **Target verified**: `src/content/docs/prerequisites/git-deep-dive/module-9-hooks-rerere.md`, SHA-256 `de39a695cf679c08a921880367c2f6aa0f04e5188e482ea7ee43fc47eb52607d`, 926 lines, identical to pinned head `994addafe136e6b24cd95b746affbac8fc87a82b`.
- **Tool versions**: `git version 2.53.0`; `yamllint` not installed.
- **Isolation**: All runs executed inside fresh disposable directories with `env -i`, isolated `HOME`, `GIT_CONFIG_NOSYSTEM=1`, and no modifications to real Git config; all temporary directories were removed on exit.

### Run 1: Clean Environment Verbatim (No Pre-Configured Git Identity)

| Block | Lines | Exit Status | Result / Observation |
|---|---|---|---|
| Workspace setup (`mkdir -p ~/git-hooks-lab && cd ~/git-hooks-lab`) | L621–624 | `0` | Passed inside isolated `HOME`. |
| Task 1 (`OLD_TEMPLATEDIR`, `mkdir -p ~/.git-templates/hooks`, `git config --global init.templatedir '~/.git-templates'`) | L635–639 | `0` | Passed inside isolated `HOME`. |
| Task 2 (create `~/.git-templates/hooks/pre-commit`, `chmod +x`) | L652–686 | `0` | Passed inside isolated `HOME`. |
| Task 3 Steps 1–2 (`git init -b main k8s-manifests-repo`) | L699–704 | `0` | Template hook copied and executable. |
| Task 3 Step 3 (`git commit` with `aws-credentials.sh`) | L708–716 | `128` | **Stopped / cannot run as written.** Failed with `Author identity unknown` / `fatal: unable to auto-detect email address` **before** the `pre-commit` hook executed. |
| Task 3 Step 5 (`git commit` with `clean-deployment.yaml`) | L731–736 | `128` | **Cannot run as written.** Same exit `128` (`Author identity unknown`). |

### Run 2: Isolated Environment with Injected Test Identity (`GIT_AUTHOR_*` / `GIT_COMMITTER_*`)

To verify every remaining block after Run 1's identity blocker, Run 2 injected test author/committer environment variables (and `GIT_PAGER=cat` where `env -i` removed `PAGER`, plus `GIT_EDITOR=true` for non-interactive `git rebase --continue`):

| Block | Lines | Exit Status | Result / Contradictions |
|---|---|---|---|
| Setup & Task 1 | L621–639 | `0` | `init.templatedir` set to `~/.git-templates`. |
| Task 2 (`pre-commit` script) | L652–686 | `0` | Created executable hook. |
| Task 3 Steps 1–2 (`git init -b main k8s-manifests-repo`) | L699–704 | `0` | Hook copied into `.git/hooks/pre-commit`. |
| Task 3 Step 3 (secret test + cleanup) | L708–716 | commit `1`, cleanup `0` | Printed `FATAL: Hardcoded AWS secret string identified in aws-credentials.sh` and `COMMIT ABORTED: Quality gates failed.` as expected. |
| Task 3 Step 4 (2 MiB binary test + cleanup) | L720–727 | commit `1`, cleanup `0` | Printed `FATAL: File massive_binary.bin violates size constraints. It is larger than 1MB (2097152 bytes).` and `COMMIT ABORTED: Quality gates failed.`. |
| Task 3 Step 5 (clean YAML commit) | L731–736 | `0` | Printed `Pre-commit validation passed.` and created root commit. |
| Task 4 install (`commit-msg` into template + `.git/hooks/commit-msg`) | L749–775 | `0` | Installed executable hook. |
| Task 4 test (rejected then accepted `--allow-empty` commits) | L779–785 | reject `1`, accept `0` | **Minor output omission**: inherited `pre-commit` ran first and printed `Pre-commit validation passed.` before `COMMIT REJECTED: Missing Jira Ticket ID.`. |
| Task 5 setup + 3 commits + `git merge feature` | L798–819 | commits `0`, merge `1` | Printed `CONFLICT (content): Merge conflict in app-config.yaml` and `Recorded preimage for 'app-config.yaml'`. |
| Task 5 resolve + `git diff app-config.yaml` + `git add` + `git commit` + `git reset --hard HEAD~1` | L821–827 | `0` | Commit printed `Recorded resolution for 'app-config.yaml'.`. |
| Task 5 `git checkout feature && git rebase main` | L829–831 | `1` | **Contradicts Part 5 diagram (L355) & truncated output (L430–434)**: Git did **not** silently auto-resolve; it printed `CONFLICT`, `error: could not apply ...`, five `hint:` lines, `Resolved 'app-config.yaml' using previous resolution.`, and `Could not apply ...`, stopping with exit `1`. |
| Task 5 `git diff` after rerere resolution | L833, L838 | `0` (with `GIT_PAGER=cat`) | **Directly contradicts L833 & L838**: `git diff` printed only the empty combined-diff header (`diff --cc app-config.yaml` / `index ...` / `--- a/app-config.yaml` / `+++ b/app-config.yaml`) with **zero content lines**—it does **not** display `version: "2.0-beta"`. |
| Task 5 `git add app-config.yaml && git rebase --continue` | L834–835 | `0` (with `GIT_EDITOR=true`) | Requires editor interaction unless `--no-edit` or `GIT_EDITOR=true` is supplied. |
| Task 6 rename/commit/restore + restore `init.templatedir` | L849–859 | `0` (unset verify `1`) | Ran inside `rerere-lab` (Task 6 omits repo `cd`); bypassed commit printed unexpected `Recorded resolution for 'app-config.yaml'.` leftover from Task 5's `git rerere forget` probe. |

### Targeted Probes (Rerere Forget, `set -eu` Hook Safety, Inherited `GIT_DIR`)

| Probe | Exit Status | Contradiction / Evidence |
|---|---|---|
| `git rerere forget app-config.yaml` immediately after `git reset --hard HEAD~1` (Part 5 L413–418, Card C L881–887) | `0` (no output) | **Directly contradicts L413–418 and L881–887**: `.git/rr-cache/*` still retained both `preimage` and `postimage`, and the immediately following `git rebase main` still printed `Resolved 'app-config.yaml' using previous resolution.`. `git rerere forget` only worked when invoked during an active conflict (printing `Forgot resolution for 'app-config.yaml'`). |
| Part 2 `pre-commit` (L116–176) run with `set -eu` + failing mock `yamllint` | `1` | **Not `set -eu`-safe**: aborted immediately on L137 (`git show ":$FILE" \| yamllint ...`); `if [ $? -ne 0 ]`, `CRITICAL:`, Phase 2 secrets scan, and `COMMIT ABORTED:` never executed. |
| Part 3 `commit-msg` (L245–278) & Task 4 `commit-msg` (L757–767) with `set -eu` and edge inputs | no-arg `1` (`$1: unbound variable`); multi-line bypass `0` | **Not `set -eu`-safe** on missing `$1`; both hooks also exit `0` when the subject line is invalid (`bad first line` / `no ticket here`) as long as any body line matches the regex; Task 4 regex also accepts unmatched `[KUBE-42: ...`. |
| Part 4 `pre-push` (L303–320) with `set -eu` and edge inputs | suffix match `1`; no-trailing-LF `0`; short line `0` | `[[ "$REMOTE_REF" == *"refs/heads/$PROTECTED_BRANCH" ]]` false-positives on `refs/heads/foo/refs/heads/main`; `read` lacks `-r` and skips non-LF-terminated final line. |
| Inherited `GIT_DIR` pointing to a separate repository during Task 3 `git init -b main k8s-manifests-repo` + `git add` | `0` | `git init` printed `Reinitialized existing Git repository in <other-repo>/.git/`, created no `k8s-manifests-repo/.git`, and `git add clean-deployment.yaml` staged the file into the foreign repository's index. |

---

## Class Census (Classes 1–10)

### Class 1 — Advice, practice recommendations, or trade-offs with no visible `"Lesson advice"` label
- **0 `"Lesson advice"` labels appear anywhere on the page.** Unlabelled advice, recommendations, and trade-offs appear at:
  - **Why This Module Matters**: L34–36 (intercepting defects locally; hooks do not replace CI/branch protection/server-side policy).
  - **Part 1**: L48 (use both local hooks and central controls), L69–75 (`pre-commit` must be fast; move slower checks to `pre-push` or CI), L88–90 (write hook messages as coaching; keep hook ownership visible).
  - **Part 2**: L113 & L156–157 (use Gitleaks/TruffleHog/hosted scanning in production), L183 (warn-and-continue vs fail-closed dependency trade-off), L185 (prefer Kubernetes Secrets / external secret management / sealed secrets / cloud identity), L232–234 (layered secret defense trade-off; staged-content habit for `git add -p`).
  - **Part 3**: L292 (replace dense regexes with named checks; treat hooks as production code).
  - **Part 4**: L323–325 (`pre-push` speed/actionability trade-off; move slow checks to CI).
  - **Part 5**: L337 (when rerere is useful vs risky; always inspect results), L436–440 (keep `rerere.autoupdate` off in most learning/team settings).
  - **Part 6**: L450 (practical alias set), L468 (`Anti-pattern — do not add a nuke alias...`), L470 (document global `pull.rebase`/`push.default` defaults during onboarding), L472–474 (alias transparency; keep repo instructions runnable in plain Git).
  - **Part 7**: L480, L489, L495, L502 (frameworks vs templates trade-off; combine tracked framework with CI).
  - **Patterns & Anti-Patterns**: L508–528 (entire section and both tables).
  - **Decision Framework**: L530–545 (entire section, table, design sequence, Kubernetes layering advice).
  - **Common Mistakes**: L554–564 (prescriptive `How to Fix It` guidance mixed with Git mechanics).
  - **Quiz answers & Cards**: L578, L585, L592, L606, L613, L868, L895.

### Class 2 — Git or tool behaviour stated beyond cited sources, including universals where the manual names an exception
1. **Part 5 L413–418, Task 5 L838, Card C L881–887**: Claims `git rerere forget app-config.yaml` right after `git reset --hard HEAD~1` (no active conflict) discards the recorded resolution so the next rebase stops for manual resolution. Contradicts `git-rerere(1)` (`"for the current conflict in <pathspec>"`) and live execution.
2. **Part 5 Mermaid diagram L355**: Claims `"Silently auto-resolves to: spec.replicas: 5"`. Contradicts `git-rerere(1)` and live execution (Git prints `CONFLICT`, prints `Resolved '...' using previous resolution.`, exits `1`, and leaves the path unmerged in the index unless `rerere.autoUpdate` is `true`).
3. **Part 1 L44**: `"it only cares that the file has the exact hook name, lives in the correct hooks directory, can execute on the operating system, and returns an exit status that tells Git whether to continue"` — universal `"only"` and blanket exit-status claim ignore `githooks(5)` exceptions (`post-commit`, `post-merge`, `post-applypatch`, `post-receive`, `post-update` cannot affect command outcome; `reference-transaction` ignores exit status outside `"prepared"`).
4. **Part 2 L119–120, L179**: `"Redirect all output to standard error to ensure it's visible in all Git GUIs"` — unsupported universal `"all Git GUIs"`; `githooks(5)` makes no such guarantee across Git GUIs.
5. **Part 2 L135**: `"completely ignoring the working directory"` — overstated universal `"completely"` (the hook runs in the working-tree/repo context and `yamllint` is unsourced).
6. **Part 2 L98, L105 & Common Mistakes L558**: Presents `.git/hooks` as the hook directory and states new repositories contain `.sample` files (`pre-commit.sample`, `commit-msg.sample`, `pre-push.sample`) without naming `githooks(5)`'s `core.hooksPath` override or `git-init(1)`'s custom template directory exception (when `init.templateDir` is set, default `.sample` files are not copied).
7. **Part 3 L240, L254, L262, L269**: Claims `"This repository strictly enforces the Conventional Commits specification"` using a closed 11-type list and whole-message `grep -qE`. Contradicts the cited Conventional Commits v1.0.0 spec (which permits types beyond `feat`/`fix`, allows broader scope nouns, checks the header line rather than any body line, and allows `BREAKING CHANGE:` footers).
8. **Part 3 L294**: `"As long as the client invokes Git normally, the hook sees the same message file and applies the same rule"` — unsupported beyond cited sources and contradicted by the page's own Quiz Q7 (L611–613) on IDE `PATH`/environment differences.
9. **Part 4 L300, L309**: Omits `pre-push`'s two positional arguments (`<remote-name>`, `<remote-location>`), calls object names `sha1` unconditionally (Git supports SHA-256 repositories; `githooks(5)` uses `<local-object-name>`/`<remote-object-name>`), and omits `(delete)` / all-zeroes object-name cases.
10. **Part 5 L329**: `"rerere is usually disabled by default"` omits `git-config(1)`'s exact rule that `rerere` is enabled by default whenever `$GIT_DIR/rr-cache` already exists.
11. **Part 6 L455–470 & Part 7 L480–482 & Did You Know L549**: Describes `git log`, `git reset`, `git branch --contains`, `git push -u`, `git push --no-verify`, `git clean -fd`/`-nd`, `git checkout .`, `git merge`, `git rebase`, and `git clone` template copying with none of those manpages in `## Sources`; also L482 omits `git-init(1)`'s rule that dotfiles in a template directory are **not** copied, and L482/L770 omit `git-init(1)`'s reinitialization (`git init` in an existing repo safely copies newly added template files) and `git-config(1)`'s `core.hooksPath`.
12. **Task 5 L833, L838**: Claims `git diff` confirms the file contains `version: "2.0-beta"` without conflict markers. Contradicted by live Git 2.53.0 execution (`git diff` prints an empty `diff --cc` header).

### Class 3 — Stated command output whose format no source on the page states
1. **Part 2 L216–228**: `yamllint` output (`stdin` / `7:5 error wrong indentation: expected 2 but found 4 (indentation)`) plus unlabelled hook output (`Running KubeDojo pre-commit validation suite...`, `CRITICAL: ...`, `blocked: ...`, `COMMIT ABORTED: ...`). No `yamllint` source exists on the page (and if L188's `# broken-deploy.yaml` header is included, `selector:` is on line 8, not line 7).
2. **Part 2 L105**: States `ls -l .git/hooks` shows `pre-commit.sample`, `commit-msg.sample`, and `pre-push.sample`; none of those filenames appear in `git-init(1)` or `githooks(5)`.
3. **Part 5 L385–390 & Task 5 L819**: `Auto-merging app-config.yaml`, `CONFLICT (content): Merge conflict in app-config.yaml`, `Recorded preimage for 'app-config.yaml'`, `Automatic merge failed; fix conflicts and then commit the result.` — none of these literal strings are stated in `git-rerere(1)` (and `git-merge(1)` is not cited).
4. **Part 5 L401–404 & Task 5 L825**: `Recorded resolution for 'app-config.yaml'.` and `[main 7f3a8b2] Merge feature branch` (with an unlabelled illustrative commit hash) — not stated in `git-rerere(1)` or `git-commit(1)`.
5. **Part 5 L430–434 & Task 5 L831, L838**: `Resolved 'app-config.yaml' using previous resolution.` — not stated in `git-rerere(1)` (and `git-rebase(1)` is not cited; moreover L430–434 omits the `error: could not apply ...` and `Could not apply ...` lines Git actually prints).
6. **Task 3 L712–713, L724, L735 & Task 4 L781, L784**: Expected output comments for the custom hooks omit Git's commit output lines and omit `Pre-commit validation passed.` before Task 4's `COMMIT REJECTED` message.

### Class 4 — Frontmatter, banner time, complexity, or `"Next Module"` text paraphrasing another lesson or stating unsupported facts
1. **Frontmatter L3**: `description: "Master Git hooks for automated quality gates, leverage Rerere for painless conflict resolution, and customize Git for peak productivity."` — promotional, unsupported claims (`painless conflict resolution`, `peak productivity`).
2. **Banner L12**: `> **Time to Complete**: 100–140 minutes (long-form read + hands-on exercise)` — specific time estimate with no page-specific basis.
3. **Banner L14**: `> **Prerequisites**: Previous module in Git Deep Dive` — vague placeholder with no concrete module title or prerequisite skills.
4. **Banner L16**: `> **Next Module**: [Module 10: Bridge to GitOps](../module-10-gitops-bridge/)` — uses a route and shortened title (actual Module 10 title in `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` is `Module 10: Bridge to GitOps — The Infrastructure Source`).
5. **Bottom `## Next Module` L924–926**: `[Module 10: Bridge to GitOps](../module-10-gitops-bridge/) - Transition from manual Git operations to automated, fully declarative Kubernetes cluster state management with Argo CD and Flux.` — violates `"title and a route only"`, paraphrases Module 10, and introduces unsourced third-party tools (`Argo CD`, `Flux`).

### Class 5 — Exercise steps that change global configuration, write outside a disposable directory, skip Git identity, or leave inherited `GIT_DIR` active
1. **Changes global Git configuration**: Exercise intro L619, Task 1 L636 & L638 (`git config --global init.templatedir '~/.git-templates'`), Task 5 prompt L791 (`Enable rerere globally`, contradicting Solution L804's local `git config rerere.enabled true`), and Task 6 L854–858 (relies on shell variable `OLD_TEMPLATEDIR` surviving across the whole session to undo `~/.gitconfig` edits). (In-body L334, L447, L492 also modify `--global` config.)
2. **Writes outside a disposable directory**: Setup L622–623 writes to fixed `~/git-hooks-lab` (never cleaned up); Task 1 L637, Task 2 L653–657, and Task 4 L750–754 write to `~/.git-templates/hooks/*` in real `$HOME` (never removed in Task 6). (In-body L486 also writes to `~/.git-templates/hooks`.)
3. **Skips Git identity**: Neither Setup (L621–624), Task 3 (L699–736), nor Task 5 (L798–836) configures `user.name` or `user.email`, causing `git commit` to fail with exit `128` before hooks run in a clean environment.
4. **Leaves inherited `GIT_DIR` able to act on another repository**: Exercise never unsets `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, or `$(git rev-parse --local-env-vars)`; verified to redirect `git init` and `git add` into a foreign repository.

### Class 6 — Sample hooks not safe to run with `set -eu` or reaching outside their repository
1. **Part 2 `pre-commit` (L116–176)**: Missing `set -eu` and **unsafe with `set -eu`** — L137 runs `git show ":$FILE" | yamllint ...` outside a conditional before `if [ $? -ne 0 ]`, so under `set -e` any `yamllint` failure terminates the script immediately before logging `CRITICAL:`, running Phase 2, or printing `COMMIT ABORTED:`.
2. **Part 3 `commit-msg` (L245–278)**: Missing `set -eu` and **unsafe with `set -eu`** — L250 `MESSAGE_FILE=$1` throws `$1: unbound variable` if called with no argument. (Also bypassable via multi-line messages.)
3. **Part 4 `pre-push` (L303–320)**: Missing `set -eu`; uses `read` without `-r` (silently skips lines without trailing LF; leaves `REMOTE_REF` empty on short lines) and overly broad `*"refs/heads/$PROTECTED_BRANCH"` suffix matching.
4. **Task 2 `pre-commit` (L660–685)**: Missing `set -eu`; `SIZE=$(git show ":$FILE" | wc -c)` silently yields `0` if `git show` fails (e.g., on a gitlink/submodule) unless `pipefail` is handled cleanly. Does not reach outside its repo at runtime, though Task 2 installs it in `~/.git-templates/hooks/`.
5. **Task 4 `commit-msg` (L757–767)**: Missing `set -eu` and **unsafe with `set -eu`** — L758 `MESSAGE_FILE=$1` throws `$1: unbound variable` if called without an argument. (Also bypassable via multi-line messages and accepts unmatched `[`.)
- *Outside-repository reach at runtime*: None of the five scripts hardcode paths outside their repository at runtime (all operate on stdin, `$1`, or current repo index); the outside-repo writes are in the exercise installation steps (Class 5).

### Class 7 — Client-side vs server-side hook scope, `--no-verify` scope, and forge server-hook claims
1. **Incomplete/vague `--no-verify` scope**: Part 1 L48 (`"bypass many of them with --no-verify"`), L77–84 (`"skips the local hook execution that the flag is allowed to bypass"`), Part 4 L323 (`"bypass many client-side hooks"`), Did You Know L549 (`"can skip many local hooks"`), and Card A L863–868 never state the actual manual boundary: `git commit --no-verify` skips `pre-commit` and `commit-msg` **only** and does **not** suppress `prepare-commit-msg` or `post-commit` (`githooks(5)`, `git-commit(1)`); `git push --no-verify` skips `pre-push` (`git-push(1)`, uncited); and `core.hooksPath=/dev/null` disables all hooks (`git-config(1)`).
2. **Server-side hooks vs hosted forge controls blurred**: Part 1 L44, L48, L82, Patterns L523, Decision Framework L538, and Card A L868 repeatedly bundle `"protected branches, required reviews, and server-side validation"` / `"server-side hooks and hosted platform controls"` without ever naming actual Git server-side hooks (`pre-receive`, `update`, `post-receive`) or stating that standard hosted forges do not let repository owners install arbitrary Git server hooks (they use platform branch protection/rulesets and CI status checks instead). No forge documentation is cited.

### Class 8 — Third-party tools stated as fact without a pinned source or unlabelled as illustrative
- **`pre-commit` framework** (L480): Cited only via unpinned homepage `https://pre-commit.com/` (L920), not a pinned page supporting the claimed hook-wiring mechanism.
- **`Gitleaks`** (L113, L157): Zero source; unlabelled as illustrative/lesson advice.
- **`TruffleHog`** (L113, L157): Zero source; unlabelled as illustrative/lesson advice.
- **`yamllint`** (L133–145, L183, L219–220, L611–613, L849): Zero source despite concrete CLI flags (`-d "{extends: relaxed, rules: {line-length: disable}}" -`) and exact stdout format.
- **`Husky`** (L480): Zero source; grouped under wiring `.git/hooks` without citing how modern Husky configures hooks (`core.hooksPath`).
- **`lefthook`**: 0 occurrences on this page.
- **`Kubernetes`** (L32 `Kubernetes 1.35 manifests`, L94 `Helm values files`, L185 `Kubernetes Secrets`/`sealed secrets`, L189–208 `apps/v1` `Deployment` with `nginx:1.26`, L343/L362 `spec.replicas`, L472, L497, L545 `admission policy`, L890): Zero matching Kubernetes sources—the sole Kubernetes link in `## Sources` (L922) is `ConfigMaps`, which never appears anywhere on the page.
- **Additional unsourced third-party tools**: `Jira` (L742, L763, L781, L802, L906), `Argo CD` and `Flux` (L926), `.github/` CI workflows (L528).

### Class 9 — Prediction/transfer cards repeating in-body questions, and `"Write X before you continue"` lines
- **All 4 transfer cards duplicate the 4 in-body `Pause and predict` prompts**:
  1. **Card A (L863–870)** repeats **Part 1 Pause and predict (L77–84)** (`git commit --no-verify` on a client-hook-only repo).
  2. **Card B (L872–879)** repeats **Part 3 Pause and predict (L281–288)** (`git commit -m "WIP: fixing stuff"` against the `commit-msg` hook).
  3. **Card C (L881–888)** repeats **Part 5 Pause and predict (L413–420)** (`git rerere forget app-config.yaml` before rebase).
  4. **Card D (L890–897)** repeats **Part 7 Pause and predict (L497–504)** (hook strategy for dozens of Kubernetes add-on repos).
- **Card section also violates `docs/quality-rubric.md` Prediction and transfer cards Clauses 1 & 3**: Cards A–D have no dedicated heading and no opening sentence tying them to an outcome or exercise task.
- **All 4 `"Write X before you continue"` lines sit AFTER the `<details>` reveal and include forbidden transition-disclaimer copy** (Clauses 3 & 5):
  1. L86: `Write skipped or still enforced before you continue. The next paragraphs are about how a failed hook should talk to the author. They do not say what this flag does.`
  2. L290: `Write accept or reject before you continue. The next steps show how to install the hook. They do not score this message.`
  3. L422: `Write reused or stopped before you continue. The commands below are the normal record-and-replay path. They do not show this forget.`
  4. L506: `Write the layers before you continue. Blast radius still matters, and the catalog below is not the grade for the add-on team you just considered. Read your own placement before you use that catalog.`

### Class 10 — Learning outcomes the exercise never practises
1. **LO2 (L25 — Implement Conventional Commits enforcement via `commit-msg`)**: **Never practised.** Task 4 is labelled a `"Stretch Task"` and implements a Jira ticket-ID regex (`KUBE-42:`) instead of Conventional Commits.
2. **LO4 (L27 — Compare methods for standardizing Git configurations: global configs, wrapper frameworks, template directories)**: **Never practised.** Task 1 only configures `init.templatedir`; wrapper frameworks, `core.hooksPath`, and any comparison/decision activity are absent from Tasks 1–6.
3. **LO1 (L24 — Design client-side hooks to validate code quality and prevent sensitive data exposure)**: **Partially unpractised.** Tasks 2–3 check file size (>1 MiB) and a literal `AWS_SECRET_ACCESS_KEY` string; code/syntax quality validation is never practised in the exercise.
4. **LO5 (L28 — Diagnose failing Git hooks by debugging file names, permissions, exit codes, staged content, and execution environment context)**: **Partially unpractised.** Task 6 only practises renaming `.git/hooks/pre-commit` to `pre-commit.sh` and restoring it; permission failure, wrong exit code, staged-vs-working-tree mismatch, and `PATH`/environment diagnosis are never actually executed.

---

## Findings

### Material Findings

1. **Factually wrong `git rerere forget` timing and behaviour**
   - **What is wrong**: The page claims running `git rerere forget app-config.yaml` immediately after `git reset --hard HEAD~1` discards the stored resolution so the next rebase stops for manual resolution.
   - **Where**: Part 5 (`Pause and predict`, L413–420), Task 5 (L838), Card C (L881–888).
   - **Evidence**: `git-rerere(1)` states `forget <pathspec>` resets recorded resolutions `"for the current conflict in <pathspec>"`. In Git 2.53.0, running `git rerere forget app-config.yaml` after `git reset --hard HEAD~1` exited `0` with no output, left `.git/rr-cache/*/postimage` intact, and the next `git rebase main` still printed `Resolved 'app-config.yaml' using previous resolution.`.
   - **Smallest fix**: Teach `git rerere forget <pathspec>` at the actual lifecycle point where it works—**while the conflict is active** (after `git rebase main` stops and applies the old resolution, before `git add` / `--continue`, followed by `git checkout --conflict=merge <path>` or re-running the merge/rebase)—and fix both Part 5 and Task 5 to match.

2. **Misleading rerere replay behaviour and broken `git diff` verification**
   - **What is wrong**: The Mermaid diagram says Git `"Silently auto-resolves"`, the Part 5 output snippet hides Git's rebase stop/error lines, and Task 5 tells learners to run `git diff` to `"confirm the file contains version: \"2.0-beta\" without conflict markers"`.
   - **Where**: Part 5 Mermaid diagram (L355), Part 5 output block (L430–434), Task 5 (L833, L838).
   - **Evidence**: `git-rerere(1)` states rerere writes the resolved result to the working tree and leaves the index unmerged (`git rebase main` exited `1`, printed `CONFLICT`, `error: could not apply ...`, `Resolved 'app-config.yaml' using previous resolution.`, and `Could not apply ...`). Running `git diff` at L833 printed only the empty combined-diff header (`diff --cc app-config.yaml`) with zero file content lines.
   - **Smallest fix**: Replace `"Silently auto-resolves"` with `"Applies recorded postimage; stops for review & staging"`, include the rebase stop message (or clearly label the excerpt as illustrative), and replace the verification command with `cat app-config.yaml` and `git diff --ours` / `git rerere diff` so learners actually see `version: "2.0-beta"`.

3. **Hands-on exercise fails in a clean environment, mutates real global config/`$HOME`, and is vulnerable to inherited `GIT_DIR`**
   - **What is wrong**: The exercise omits Git identity (`user.name`/`user.email`), writes directly to `~/.gitconfig`, `~/git-hooks-lab`, and `~/.git-templates` (never cleaning up the directories), contradicts itself in Task 5 (`Enable rerere globally` vs local `git config`), and never clears inherited `GIT_DIR`/`GIT_WORK_TREE`.
   - **Where**: Hands-On Exercise intro and Tasks 1–6 (L619–859).
   - **Evidence**: Run 1 in a clean environment stopped at Task 3 Step 3 with exit `128` (`Author identity unknown`) before the `pre-commit` hook ever ran. With an inherited `GIT_DIR`, Task 3's `git init -b main k8s-manifests-repo` reinitialized the foreign repository and `git add` staged files into it.
   - **Smallest fix**: Start the exercise inside a disposable directory (`LAB_DIR=$(mktemp -d)`), clear inherited Git repo variables (`unset $(git rev-parse --local-env-vars)`), isolate global config with `export GIT_CONFIG_GLOBAL="$LAB_DIR/gitconfig"` and `init.templateDir` pointing to `"$LAB_DIR/git-templates"` (or use `git init --template="$LAB_DIR/git-templates"`), set local/isolated `user.name` and `user.email`, align Task 5's prompt with local `git config rerere.enabled true`, explicitly `cd` to the target repo in Task 6, and add a clean `rm -rf "$LAB_DIR"` teardown.

4. **Sample hooks are unsafe under `set -eu` and have logic bugs that undermine their stated checks**
   - **What is wrong**: None of the five sample hooks use `set -eu`. Part 2 `pre-commit` aborts on L137 under `set -eu` when `yamllint` fails—skipping its own `CRITICAL:` log, Phase 2 secrets scan, and `COMMIT ABORTED:` footer. Both `commit-msg` hooks crash on unbound `$1` under `set -eu` and allow any multi-line commit message whose *body* matches the regex; Part 3's hook falsely claims to `"strictly enforce the Conventional Commits specification"` while enforcing a closed 11-type list; Task 4's regex accepts unmatched `[KUBE-42: ...`; Part 4's `pre-push` uses `read` without `-r` and a wildcard suffix `*"refs/heads/$PROTECTED_BRANCH"`.
   - **Where**: Part 2 `pre-commit` (L116–176), Part 3 `commit-msg` (L245–278), Part 4 `pre-push` (L303–320), Task 2 `pre-commit` (L660–685), Task 4 `commit-msg` (L757–767).
   - **Evidence**: Verified live under `set -eu`: Part 2 aborted on L137 without running Phase 2; Part 3 & Task 4 crashed with `$1: unbound variable` and returned exit `0` on multi-line invalid-subject messages; Part 4 matched `refs/heads/foo/refs/heads/main`. Conventional Commits v1.0.0 allows types beyond `feat`/`fix` and validates the first line.
   - **Smallest fix**: Add `set -eu` to every sample hook; wrap `yamllint` in `if ! git show ":$FILE" | yamllint ...; then`; guard `MESSAGE_FILE="${1:?...}"` and check only the first line (`head -n 1 "$MESSAGE_FILE"`); describe Part 3's type list as a repository policy built on Conventional Commits rather than strict spec equivalence; fix Task 4's bracket regex; use `IFS=' ' read -r` and exact `== "refs/heads/$PROTECTED_BRANCH"` with stderr output in `pre-push`.

5. **Vague `--no-verify` scope, blurred server-side hooks vs hosted forge controls, and missing `core.hooksPath`**
   - **What is wrong**: The page repeatedly says `--no-verify` skips `"many local hooks"` without naming which hooks it skips and which it does not; it groups Git server-side hooks with hosted forge branch protection without explaining that hosted forges do not expose arbitrary repository server hooks; and it completely omits `core.hooksPath` despite citing `githooks(5)` and `git-config(1)`.
   - **Where**: Part 1 (L44, L48, L77–84), Part 2 (L98), Part 4 (L323), Part 7 (L478–495), Patterns/Decision Framework (L523, L538), Did You Know (L549), Card A (L863–868).
   - **Evidence**: `githooks(5)` and `git-commit(1)` state `git commit --no-verify` bypasses `pre-commit` and `commit-msg` only and does **not** suppress `prepare-commit-msg` or `post-commit`; `git-push(1)` states `git push --no-verify` bypasses `pre-push`; `githooks(5)` and `git-config(1)` document `core.hooksPath` (including `/dev/null` to disable all hooks and repo-tracked paths as an alternative to `init.templateDir`).
   - **Smallest fix**: State the exact `--no-verify` skip/non-skip list per command, distinguish self-hosted Git server hooks (`pre-receive`, `update`, `post-receive`) from hosted forge controls (branch protection/rulesets and CI), and include `core.hooksPath` alongside `init.templateDir` and wrapper frameworks in Part 7.

6. **Citation Gate failure: orphan ConfigMaps source, missing Git manuals, unpinned/unsourced third-party tools, and unsourced command output formats**
   - **What is wrong**: `## Sources` cites `Kubernetes documentation: ConfigMaps` (never mentioned on the page) while omitting `git-push`, `git-clone`, `git-merge`, `git-rebase`, `git-reset`, `git-clean`, and every source for `yamllint`, `Gitleaks`, `TruffleHog`, `Husky`, Kubernetes Deployments/Secrets/Helm, `Argo CD`, and `Flux`. Command outputs (including `yamllint` diagnostics and rerere status lines) are presented without sources or expected/observed labels.
   - **Where**: Part 2 (L113, L137, L157, L185, L216–228), Part 5 (L385–434), Part 6 (L455–470), Part 7 (L480), `## Sources` (L910–922), `## Next Module` (L926).
   - **Evidence**: Search confirms `ConfigMap` appears only on L922; `git-rerere(1)` and `git-commit(1)` do not define the literal rerere status strings or `[main 7f3a8b2]` format; `yamllint` is not installed and has no source on the page.
   - **Smallest fix**: Remove the orphan ConfigMaps link; add the missing Git manpage links (`git-push`, `git-clone`, `git-merge`, `git-rebase`, `git-reset`, `git-clean`) and pinned sources for any retained third-party tool claims (or explicitly mark optional tools as illustrative examples); label tool outputs as illustrative/observed on a named Git version and remove unverified `yamllint` output unless verified and sourced.

7. **All four transfer cards duplicate in-body prompts, lack a heading/outcome line, and all four `"Write ... before you continue"` lines follow their reveals**
   - **What is wrong**: Cards A–D (L863–897) repeat the exact four `Pause and predict` questions from Parts 1, 3, 5, and 7; sit unheaded between Task 6 and the checklist; and every in-body `"Write ... before you continue"` line sits *after* its `<details>` reveal with transition-disclaimer prose.
   - **Where**: L77–86, L281–290, L413–422, L497–506, L863–897.
   - **Evidence**: Direct comparison against `docs/quality-rubric.md` Prediction and transfer cards Clauses 1–5.
   - **Smallest fix**: Delete the four post-reveal `"Write ... before you continue"` + disclaimer lines (move any needed response prompt before the `<details>`), and either retire duplicate Cards A–D or replace them under a dedicated `### Transfer Checks` heading (with an opening outcome-mapping sentence) using genuinely new scenarios not already asked in the body or quiz.

8. **Hands-on exercise fails to practise LO2, LO4, and major parts of LO1 and LO5, and lacks tiered hints**
   - **What is wrong**: LO2 promises Conventional Commits enforcement via `commit-msg`, but Task 4 is a `"Stretch Task"` checking Jira ticket IDs; LO4 promises comparing team standardization methods, but the exercise only creates one template directory; LO1's code-quality validation is missing from Tasks 2–3; LO5 only practises renaming a hook file; and all six tasks provide only full copy-paste solutions with no tiered hints.
   - **Where**: Learning Outcomes (L24–28), Hands-On Exercise Tasks 1–6 (L628–861), Success Criteria Checklist (L899–908).
   - **Evidence**: Task-by-task mapping against L24–28 and `docs/quality-rubric.md` L4 (`2 = Hints are just the answer in a <details> tag`).
   - **Smallest fix**: Make Task 4 required and practise Conventional Commits (matching LO2); add a lightweight deterministic quality check (e.g., trailing whitespace or simple YAML structure check with no external dependency) to Task 2 (LO1); add a short `core.hooksPath` vs template vs framework comparison task (LO4); expand Task 6 to diagnose at least two distinct failure modes (permissions/exit code/staged-vs-working-tree, LO5); and add tiered hints before each solution `<details>`.

9. **Unlabelled advice/trade-offs throughout the page**
   - **What is wrong**: Extensive practice recommendations, engineering trade-offs, and anti-patterns are presented throughout Parts 1–7, Patterns & Anti-Patterns, Decision Framework, and Common Mistakes with no visible `"Lesson advice"` label separating opinionated guidance from tool facts.
   - **Where**: L34–36, L48, L69–75, L88–90, L113, L183–185, L232–234, L292, L323–325, L337, L438, L468–474, L480–495, L508–564.
   - **Evidence**: Zero occurrences of `"Lesson advice"` in the file.
   - **Smallest fix**: Add a visible `"Lesson advice"` label/callout prefix to each recommendation, trade-off block, and opinionated guidance section (Patterns & Anti-Patterns, Decision Framework, anti-pattern notes, and advice paragraphs).

10. **Frontmatter, banner metadata, and `## Next Module` violate scope and next-module rules**
    - **What is wrong**: `## Next Module` (L926) paraphrases Module 10 and introduces unsourced `Argo CD` and `Flux` instead of giving only a title and route; frontmatter `description` (L3) makes promotional unsupported claims (`painless conflict resolution`, `peak productivity`); banner time (L12) states an unsubstantiated `100–140 minutes`; banner prerequisites (L14) are a generic placeholder (`Previous module in Git Deep Dive`).
    - **Where**: L3, L12, L14, L16, L924–926.
    - **Evidence**: Module 10 (`src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md`) title is `Module 10: Bridge to GitOps — The Infrastructure Source`; L926 paraphrases Module 10's description and body.
    - **Smallest fix**: Reduce L926 (and align L16) to the exact Module 10 title and route only (`[Module 10: Bridge to GitOps — The Infrastructure Source](../module-10-gitops-bridge/)`), rewrite L3 to describe the taught mechanisms factually without hype, name the actual prerequisite module/skills in L14, and ground or align the banner time estimate.

### Nits

1. **Line-number drift in `broken-deploy.yaml` vs `yamllint` output (L188–209 vs L220)**: Including the `# broken-deploy.yaml` comment as line 1 shifts `selector:` to line 8, contradicting `7:5` in L220; also `- name: app` (L204) is at the same indent level as `containers:` (L203).
2. **Inline reveal with no pause (L105)**: `"Before running this, predict what you expect to see in a new repository. You should see sample files..."` gives away the answer in the next sentence with no `<details>` pause.
3. **Config key casing consistency (L438, L550, L638)**: `git-config(1)` canonical camelCase is `rerere.autoUpdate`, `gc.rerereResolved`, `gc.rerereUnresolved`, and `init.templateDir` (Git accepts lowercase, so functional, but matching manual casing improves searchability).
4. **Task 6 references `yamllint` (L849)** even though Task 2's exercise hook does not use `yamllint`.
5. **Part 3 regex comment mismatch (L260 vs L262)**: Comment documents `: \s+` ("at least one space"), while the regex uses literal `: .+`.
6. **Non-interactive `git rebase --continue` note (L835)**: Mentioning that `git rebase --continue` opens an editor (or using `GIT_EDITOR=true` / saving the default commit message) avoids confusion during Task 5.
7. **Streamlined byte-size check in Task 2 (L666)**: `git cat-file -s ":$FILE"` reports staged blob byte size directly without piping large blobs through `wc -c`.
