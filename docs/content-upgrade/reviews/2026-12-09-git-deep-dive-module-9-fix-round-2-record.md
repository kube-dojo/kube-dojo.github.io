# Git Deep Dive 9 source fix round 2

After 7 Gemini 4 Neon High adjudications, the 225 final claim verdicts are 219 supported, 6 unsupported, 0 contradicted. Premise judgments were 68 supported, 0 unsupported, 0 contradicted. The changed-range census found 0 material omissions. The receipt builder refused with `claim_verdict`. The first refused item is GDD9-029. [Combined verdicts](2026-12-09-git-deep-dive-module-9-fix-round-2-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4572](https://github.com/kube-dojo/kube-dojo.github.io/pull/4572) at `9e8074ed2ccf2861e62a27472f0d558b54ee0928`. Grok 4.7 (xAI) authored the lesson and its seed and made the repair. The English lesson has Git blob `a211c66fc21e5688279d3862b3ac1470b2658b63` and SHA-256 `6de51506fed629ada66b97bcb57c7a95eecce0cb5d110ff66baf9e7ce5354946`. The canonical seed SHA-256 is `a63347abe7660beca255b9f11b39087d882f0a350ea5f728092d3ea4a81bf714`. [Repair record](2026-12-09-git-deep-dive-module-9-fix-2-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-9-hooks-rerere.json)

Main's builder reproduced packet SHA-256 `f52c44626f393ff1d7e71dc86e528247db674fac39392fe86cd5566aed9e857f` byte for byte from the repaired seed, parent seed `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`, and prior verdicts `d870ef7f57d1fdc751525186d8fbcf1fccda33a7be017d3d23cb5f4e9f2c0506`. It carried 125 judgments, reopened 100 claims and removed one prior ID, `GDD9-004`. The reasons for reopening were 1 `added`, 25 `affected`, 2 `prior_disputed`, 70 `source_changed`, 2 `touched`. Batch 1 checked changed page ranges 18–29, 197–246, 484–548 and 848–900. The nine reduced packets match the repair batch plan. The single unpublished packet commit is `ce51c53258896f73ec500955761d597105e5a1cc`. [Fix round 1 verdicts](2026-12-09-git-deep-dive-module-9-fix-round-1-source-verdicts.json)

The existing builder replayed all 22 retained external captures. The seed includes five Git sources and zero hosted lab candidates. The module verifier passed arithmetic. Its separate live reachability probe returned `fetch_failed` for all 18 URLs.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the repaired bytes with scores of 36/40 for the lesson and 22/25 for practice. Every dimension met its floor and the guidance record approved all 26 advice claims. [Final editorial](2026-12-09-git-deep-dive-module-9-fix-2-final-editorial.md) · [Guidance editorial](2026-12-09-git-deep-dive-module-9-fix-2-guidance-editorial.json)

Main-push run 48230781397 at the repair merge was cancelled before it created a job. The stream lead authorized the next main-push run subject to an exact page and proof match. The Git diff for both files is empty across the two commits. The main-push lab job concluded `success` on attempt 1 at `7c6e4f5e8b277c7f41aba0205c8c28bb81f9ec66`. Artifact `16250773133` has digest `sha256:be801c431176d1389f8cdeffbefdea2e65a66e613cc11d1c6d7fb8f2f7c8999b` and binds the page digest above and proof SHA-256 `8f1ef1e127632c9a27359c3c82f0f176946a9baf541a2a4e00b327ef6e88ccf7`. All 9 blocks passed, including 130 lab statements and 31 verification statements. The job summary counts the lab statements. The observation artifact's index counts both. [Cancelled run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48230781397) · [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48231697497/job/148059269248) · [Lab observation artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48231697497/artifacts/16250773133)

The live page returned HTTP 200 at `2026-12-09T05:43:49.549089+00:00` with all 5 exact HTML checks passing. The deployment at `cff4ca5c31a2a8116b77c851236d63264759da00` contains the repaired page digest. HTML SHA-256 `b03361d66cc7741c37d815daf68019ba8c1e802a895d7f1f1b6252c268e70fd4`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48236757040) · [Deployed smoke](2026-12-09-git-deep-dive-module-9-fix-round-2-deployed-smoke.json)

## Validated batches before adjudication

All accepted batches ran read-only on Claude Code at high effort. The dispatcher attested Claude Opus 5.5 (Anthropic), the verifier in both earlier rounds. Each accepted reply passed the packet binding, assigned claim IDs, candidate digests and literal single-line quotations, including citations on negative judgments.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-gdd9f2round-b01a` | `e712a06b8f2541aa9ff8ce6e3db19e76` | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-39-gdd9f2round-b02a` | `27120abde1f047a39e424430cabe601d` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-39-gdd9f2round-b03a` | `7bd356bc4c124e1a96471b47b59af7f2` | 8 | 4 | 0 | 0 |
| 4 | `turn-kd-39-gdd9f2round-b04b` | `2620004aac754d05a13a678137922b4b` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-39-gdd9f2round-b05a` | `8a5ec9952d304649b58839abb0de3707` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-39-gdd9f2round-b06a` | `7c362d5f36fb4dee809d4f34176eb6da` | 9 | 3 | 0 | 0 |
| 7 | `turn-kd-39-gdd9f2round-b07a` | `20fe7c62a4a04cc88fbfb8575ab6c92c` | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-39-gdd9f2round-b08a` | `9b80c377d78d446a8408f2a7bed37a06` | 10 | 2 | 0 | 0 |
| 9 | `turn-kd-39-gdd9f2round-b09a` | `312968751d3c4c8c8780a1c279cf6679` | 4 | 0 | 0 | 0 |

## Rejected attempts

- `turn-kd-39-gdd9f2round-b04a`, nonce `edeeb408367d4b35bc87b711ff3e7b64`. b04a: claim GDD9-G09 premise P1: guidance premises require evidence outside the reviewed page.

## Verdict flips

Each row covers one unchanged claim digest. The Neon adjudication determines the final verdict.

| Claim | Prior verdict | Opus batch verdict | Neon adjudication | Neon task and run nonce |
| --- | --- | --- | --- | --- |
| `GDD9-060` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-39-gdd9f2round-f060a`, `767bcbe2c5264f10ba4ef9f531d51f41` |
| `GDD9-067` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-gdd9f2round-f067a`, `7bfe960878ae4a708cb9454dd61e724a` |
| `GDD9-068` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-gdd9f2round-f068a`, `6c1cf7aaa8f14525b991048bf5f0995d` |
| `GDD9-069` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-39-gdd9f2round-f069a`, `914ef4e84eca4553ab7e3ce3a0ace9b1` |
| `GDD9-131` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-39-gdd9f2round-f131a`, `a9b826282bf2428daa9adda8bb8e6e7d` |
| `GDD9-132` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-39-gdd9f2round-f132a`, `88108c0f55b54a00af79927d24ea09a8` |
| `GDD9-188` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-39-gdd9f2round-f188a`, `b4dceec77e7346e3b10364e8590c039e` |

### Opus batch rationales before adjudication

**GDD9-060, UNSUPPORTED.**

> Manual parts (templateDir wording, lookup order, dot rule, disabled samples, safe rerun) are supported. The final sentence about what the exercise sets, runs and checks has no candidate: the page is not bound to this external claim, so that assertion lacks evidence.

**GDD9-067, UNSUPPORTED.**

> The --soft wording, HEAD~5 example and --hard behavior are supported. The claim that the exercise defines no such alias because the lab uses reset --hard has no candidate; the page is not bound to this claim.

**GDD9-068, UNSUPPORTED.**

> --global file choice, GIT_CONFIG_GLOBAL and GIT_CONFIG_NOSYSTEM are supported. The sentence on what the exercise sets and checks with --show-origin has no candidate; the page is not bound to this claim.

**GDD9-069, UNSUPPORTED.**

> The default-name and init.defaultBranch statements are supported. That the exercise passes git init -b main has no candidate; the page is not bound to this claim, so that assertion lacks evidence.

**GDD9-131, UNSUPPORTED.**

> The executable-bit half is supported. But no captured githooks line says Git picks a hook by its exact file name or skips a renamed file; the synopsis only names the directory. So the claim that the commit succeeds with the renamed hook is unproven.

**GDD9-132, UNSUPPORTED.**

> The heading asserts that Git looks up a hook by name. githooks describes hooks as programs in a hooks directory and lists the hook names. No captured line says the file must have that exact name, or that Git skips a renamed file.

**GDD9-188, UNSUPPORTED.**

> githooks supports the non-executable half: such hooks are ignored. It never states that Git selects a hook by exact file name, so a renamed pre-commit not running is not established by this claim's only candidate.

### Neon rationales for the claims restored to supported

**GDD9-060, SUPPORTED.**

> Factual claim with no advice label. `config/init.adoc` defines `init.templateDir` verbatim. `git-init.adoc` supports template precedence, copying non-dot entries to `$GIT_DIR`, disabling/enabling `.sample` hooks, and safely rerunning `git init` to pick up new templates without overwriting existing files. `config/core.adoc` supports `core.hooksPath` redirecting hooks centrally instead of copying into `$GIT_DIR`. Page Setup lines 423-438 match the final exercise summary.

**GDD9-069, SUPPORTED.**

> `git-init.adoc` states omitting `-b` falls back to the default (`master`, changing to `main` in Git 3.0), `config/init.adoc` confirms `init.defaultBranch` overrides it, and the exercise invokes `git init` with `-b main` (lines 425, 802).

**GDD9-131, SUPPORTED.**

> In exercise context, githooks(5) names pre-commit as the supported git-commit hook that aborts on non-zero exit and ignores non-executable hooks, so a wrong name or unset bit lets the token commit; restoring them is procedural.

**GDD9-132, SUPPORTED.**

> In Task 4 context, the hint heading refers to the hook filename Git invokes. githooks(5) places hooks at $GIT_DIR/hooks/* (or core.hooksPath/*) and lists supported hook names including pre-commit for git commit.


## Receipt check

The combined verdicts SHA-256 is `35549d1d1392dee64c482ee90b49a2c442ff5a3f42092b688970987579d1c097`.

`receipt` exited 1 with `claim_verdict` and `retryable: false`. The exact refusal was `claim GDD9-029 is not SUPPORTED (UNSUPPORTED)`.

## Finding classes

Classes follow the final judgments. GDD9-068 has two distinct findings.

| Class | Members | Smallest fix |
| --- | --- | --- |
| First-line check compared with an uncited specification | `GDD9-029` | Attach the existing Conventional Commits 1.0.0 capture alongside the committed code that reads and checks the first line. |
| Manual citations do not establish what the exercise does | `GDD9-068` | Bind the final exercise sentence in GDD9-068 to the committed block that configures the lab and checks the config origin, or split it into its own claim. |
| Git manual conditions omitted | `GDD9-067`, `GDD9-068` | For GDD9-067, state that `git reset --hard` resets the index and working tree to the target commit. It overwrites files and directories from that commit, may overwrite untracked files, and removes tracked files absent from the target. The two-command example needs a shell alias beginning with `!`. For GDD9-068, state that `GIT_CONFIG_NOSYSTEM` skips reading the system config file when its Boolean value is true. |
| Hook lookup by filename lacks its source | `GDD9-139`, `GDD9-188` | Attach the captured git-hook event-name lookup rule to the affected rows. Cite the corresponding exercise block or hosted observation for the claims about successful commits. |
| Configuration read evidence cannot establish the write destination | `GDD9-179` | Bind the claim that the exercise leaves the existing global file untouched to the pinned Git write path for GIT_CONFIG_GLOBAL. Keep directory cleanup tied to its separate check. |

## Verbatim verifier findings

### GDD9-029, UNSUPPORTED

Page line 115.

> Reading the message file and keeping the first line is supported by githooks and the hook code. The claim also says the hook does not implement the whole Conventional Commits specification and is narrower; no Conventional Commits capture is among this claim's candidates, so that comparison has no evidence.

### GDD9-067, UNSUPPORTED

Page line 227.

> git-reset.adoc supports --soft, but says --hard overwrites all files and directories from <commit>, may overwrite untracked files, and removes tracked files absent from <commit>, not merely overwrites tracked files; multi-command aliases also require !.

### GDD9-068, UNSUPPORTED

Page line 229.

> The manuals define GIT_CONFIG_NOSYSTEM as a Boolean variable controlling whether to skip reading the system-wide file, so claiming it skips the file when set omits both the Boolean-true requirement and reading-only scope. Also, none of the four external candidates supports the final sentence about what the lesson exercise sets, points to, or checks.

### GDD9-139, UNSUPPORTED

Page line 636.

> The sources support that a non-executable hook is ignored, that chmod +x is limited by the umask, and that both messages match. But the first commit only succeeds if Git does not run pre-commit.bak, and no captured source says Git picks hooks by exact file name.

### GDD9-179, UNSUPPORTED

Page lines 860–862.

> The cleanup check proves the directory is removed, but no candidate says git config --global writes to the GIT_CONFIG_GLOBAL file. git.adoc covers only which files are read; git-config says --global writes ~/.gitconfig. The no-write claim is unproven.

### GDD9-188, UNSUPPORTED

Page line 894.

> githooks.adoc states general Git hook rules, including ignoring hooks without the executable bit, but does not state hook-renaming semantics or provide lab execution evidence that Task 4 did not reject the exercise token.


## Remaining work

The stream lead owns routing the source findings for the next scoped repair. The lesson's acceptance is pending.
