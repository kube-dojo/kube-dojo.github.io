# Git Deep Dive 9 source fix round 3

Refused `claim_verdict`. The combined verdicts recorded 220 supported, 5 unsupported, 1 contradicted and 0 unreadable claims out of 226.
Premises had 65 supported, 0 unsupported, 0 contradicted, 0 unreadable across 65 judgments. Omissions: 0.

## Frozen inputs

- Repair PR [#4588](https://github.com/kube-dojo/kube-dojo.github.io/pull/4588) merged at `b76d360ebf83d2c8364023d7f5ddea41f3f89e0e`.
- Page digest `sha256:e729d7590c04cd1ab9dd690996baf0949ddc1d8a26a78bc8c94f2ba886941a0b`. Seed digest `sha256:5cce1dc84c25399a19df9c1822460ad8b645ff48215fa68c5a6600f22fc05a5d`.
- Parent seed `sha256:a63347abe7660beca255b9f11b39087d882f0a350ea5f728092d3ea4a81bf714`. Packet digest `sha256:25f25e1a495d1d479d5e663112a6c954a8cf982cc43ef1d26e6bc433072260f1`.
- The final verdict file SHA-256 is `52d4b36b1656f1814bae312cc43cac4cc62cf5c6e14bc83ad7a3fa0e2e3e0b0a`.
- The verifier is Claude Opus 5.5 (Anthropic), independent of GPT-6.2 Sol (OpenAI). The round carried 93 and reopened 133 claims.

## Batches and adjudications

| Batch | Task | Claims |
| --- | --- | --- |
| 1 | `turn-kd-39-gdd9fix3-b01-01` | 12 |
| 2 | `turn-kd-39-gdd9fix3-b02-01` | 12 |
| 3 | `turn-kd-39-gdd9fix3-b03-02` | 12 |
| 4 | `turn-kd-39-gdd9fix3-b04-01` | 12 |
| 5 | `turn-kd-39-gdd9fix3-b05-03` | 12 |
| 6 | `turn-kd-39-gdd9fix3-b06-01` | 12 |
| 7 | `turn-kd-39-gdd9fix3-b07-01` | 12 |
| 8 | `turn-kd-39-gdd9fix3-b08-01` | 12 |
| 9 | `turn-kd-39-gdd9fix3-b09-01` | 12 |
| 10 | `turn-kd-39-gdd9fix3-b10-01` | 12 |
| 11 | `turn-kd-39-gdd9fix3-b11-01` | 12 |
| 12 | `turn-kd-39-gdd9fix3-b12-01` | 1 |

The first receipt attempt refused `verdict_flip`.

| Claim | Prior | Opus batch | Blind decision |
| --- | --- | --- | --- |
| GDD9-105 | SUPPORTED | UNSUPPORTED | UNSUPPORTED by `turn-kd-39-gdd9fix3-adj-105-01` (Gemini 4 Neon High, Google, AGY) |

**GDD9-105, Opus batch rationale**

> The summary asserts that this exercise's pre-commit reads a particular blob. That is a fact about the exercise hook's implementation, git show ":$file" at page line 394, and the page is not among this claim's candidate sources. githooks says pre-commit takes no parameters and does not say a pre-commit hook reads any index blob. revisions.adoc defines :<path> as a stage 0 index blob but does not connect it to pre-commit.

**GDD9-105, blind adjudication rationale**

> Line 448 lacks a Lesson advice label, so factual verification applies. The heading asks which blob pre-commit reads without limiting it to the exercise hook. Neither external candidate says pre-commit reads a blob: githooks.adoc describes a parameterless hook whose default checks filenames and whitespace, while revisions.adoc defines index blob syntax without mentioning pre-commit. Even in exercise context, reading a stage 0 blob comes from the page's script, not these candidates.

Round 3 marked all six round-2 findings supported: GDD9-029, GDD9-067, GDD9-068, GDD9-139, GDD9-179, GDD9-188.

## Rejected attempts

- `b03-01` refused `guidance_premise_evidence`.
- `b05-01` refused `batch_validation`.
- `b05-02` refused `batch_validation`.

A local wait-client overrun on b08-01 was recovered by reattaching to the same nonce. Its completed review validated.

## Hosted lab and publication

- Main-push job `148152285384` on checkout `b76d360ebf83d2c8364023d7f5ddea41f3f89e0e` passed all nine blocks. Artifact `16263239425` binds 161 statement records to the page and proof digests. [Lab run 48260329775](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48260329775)
- Pages deployment served HTTP 200 with 6 matching smoke checks. Deployment head `b76d360ebf83d2c8364023d7f5ddea41f3f89e0e`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48260330144)

## Receipt check

> claim GDD9-009 is not SUPPORTED (UNSUPPORTED)

Receipt construction stopped before producing a candidate for `check`. The lesson remains pending lead acceptance.

## Findings

| Member | Verdict | Class |
| --- | --- | --- |
| GDD9-009 | UNSUPPORTED | Git command output missing from captured documentation |
| GDD9-026 | UNSUPPORTED | Git command output missing from captured documentation |
| GDD9-086 | UNSUPPORTED | Exercise-specific assertion lacks committed exercise evidence |
| GDD9-096 | CONTRADICTED | Lesson structure overgeneralized |
| GDD9-105 | UNSUPPORTED | Heading overgeneralizes an exercise behavior and lacks committed exercise evidence |
| GDD9-174 | UNSUPPORTED | Cause of Git's rebase stop overclaimed |

### Verbatim rationales

**GDD9-009**

> Name, hooks directory, executable bit, exit status and working directory are supported by githooks. The final clause says the pre-commit hook reads the stage 0 blob. The revisions manual shows `:$file` names the stage 0 index entry, and the hook passes it to `git show`, but no captured source states what `git show` does with a blob (git-show: plain blob contents). That reading step is therefore unsupported; capturing git-show.adoc would close it.

**GDD9-026**

> The revisions quote, the stage 0 default and the exercise limits (grep -F for LAB_FORBIDDEN_TOKEN, -gt 1048576) are supported by revisions.adoc and the hook code. The first assertion is that `git show ":$file"` reads the index blob, and the size check depends on it emitting the raw blob bytes. No captured candidate documents git show's behaviour for a blob, so that assertion lacks evidence. Capture git-show.adoc.

**GDD9-086**

> Upstream parts hold (githooks ignores non-executable hooks; git-hook uses .git/hooks/<hook-event>; git-commit --no-verify bypasses pre-commit). But the last sentence asserts what the exercise demonstrates, and none of this claim's candidates (githooks, git-commit, git-hook) contains the exercise commands. No admissible evidence; add the page git object as a candidate.

**GDD9-096**

> Most parts hold: lines 361-364 unset each name from --local-env-vars, the manual lists names only, line 365 drops aliases, line 369 sets GIT_CONFIG_GLOBAL, line 381 checks the origin, and setup and cleanup blocks are open. But 'Each task states the goal first' is false. Task 6 opens with a prediction question and a closed answer before its Goal line 691. Task 7 puts a context paragraph before its Goal line 765.

**GDD9-105**

> Line 448 lacks a Lesson advice label, so factual verification applies. The heading asks which blob pre-commit reads without limiting it to the exercise hook. Neither external candidate says pre-commit reads a blob: githooks.adoc describes a parameterless hook whose default checks filenames and whitespace, while revisions.adoc defines index blob syntax without mentioning pre-commit. Even in exercise context, reading a stage 0 blob comes from the page's script, not these candidates.

**GDD9-174**

> rerere.c supports the message strings, including punctuation, and the solution supports the unmerged line, add/continue and GIT_EDITOR=true. But the claim says the rebase stops because the index is still unmerged. The rebase manual gives a merge conflict as the reason it stops. No candidate shows that rerere leaving the index unmerged is the cause, or that staging by autoUpdate would let the rebase continue. Fix by stating that it stops at the conflict.

## Remaining work

The stream lead owns the next repair. In the hook-name census, GDD9-086 gained
the lookup manual and still lacked evidence for its final sentence about what
the exercise demonstrates. The census also missed the distinction between
naming an index blob and showing its contents in GDD9-009 and GDD9-026.
The next review needs to check each clause against the evidence assigned to
that claim, including lesson-specific scope and conditions.
