## Independent editorial review: kubectl Basics (Module 1.2) small correction

**Verdict: `APPROVE`**

- **Commit:** `c1ddb6d38d3ec33d04d4dbea47b69c1ff85f5c68`, compared with `3467c09fc3f3dac7e227667efac1344a04a249ac`
- **`page_digest` checked:** `sha256:d4485b87a6ccbedf87ca84f8a2fd69289a9df792dce70b8c675ea306dc1a7204` (recomputed with `sha256sum`; matches)
- **Scope:** the page diff touches only the Setup block, the two Cleanup blocks and the prose sentence at line 473.

### Setup/Cleanup correction

| Change | Assessment |
| --- | --- |
| `umask 077` in subshells | Correct. The workspace and kubeconfig stay private, and the learner's own file mask no longer changes. The later `web-declared.yaml` uses the learner's normal mask but sits in the private directory. |
| Setup re-run guard | Correct. It runs before any state is reset, so a second Setup cannot lose the recorded IDs or orphan the first workspace. The message names the workspace. |
| `LAB_CLEANED=deleted` | Correct. It is set only after `kind delete` succeeds. A retry skips the node check, which could no longer pass, but still checks the Docker daemon and confirms that the cluster is absent. |
| `LAB_CLEANED=removed` | Correct. It is set only after `rmdir` succeeds, so Setup stays blocked while a workspace remains. |
| Prose at line 473 | Accurate and clear. It limits the rerun advice to the one case the code can retry, and keeps "stop and diagnose" for mismatches and other failures. |

The repository's lab helper tests pass: `tests/test_kubectl_basics_lab_helper.py`, 11 passed. They cover the file mask, the listing retry, changed daemon or node, and repeated Setup. They use stubbed `docker`, `kind` and `kubectl`; I did not run the lab on a real kind cluster.

### Non-blocking findings

I found both by reading the code. My own stub run of these paths was denied by the session's permissions.

1. **P3: failed Setup leads to a dead end in that terminal.**
   - If `kind create cluster` fails, `LAB_DIR` is set but `LAB_NODE` is empty. Rerunning Setup says "Finish cleanup…", but Cleanup then refuses because it has no recorded node.
   - This is safe, and the tests pin the refusal on purpose. The note at line 261 covers preserving the state, but not how to start again.
   - A later revision could add that, once any leftover cluster is resolved, the learner should start again in a new terminal.
2. **P4: the same block can follow a completed lab.**
   - If Setup is rerun after full removal while Docker is down, `LAB_CLEANED` resets to `no` while `LAB_DIR` still names the removed workspace. Later Setup attempts in that terminal are refused.
   - The page already tells learners to close the terminal after removal, so exposure is small. Clearing `LAB_DIR` on removal would fix it.

Neither finding makes the page's instructions false or risks deleting something the learner does not own.

### `author_guidance` claims

The seed holds exactly the 31 requested IDs. For each one:

- The claim text and premises are identical to the accepted revision.
- The text appears verbatim at its recorded current line or lines.
- It is labelled as lesson advice, either by an inline "**Lesson advice.**" or by a "Lesson advice" table column.
- The correction does not contradict it. I checked KB12-055 (keep the terminal until cleanup) and KB12-061 (Setup stops early) most closely, and both still fit the new behaviour.

Source references changed for two claims, with no effect on wording:
- **KB12-055:** the Bash manual link moved from Ubuntu to Debian.
- **KB12-067:** the page's own `git-object` reference now points to the current version.

I did not re-verify the external sources; this approval covers the wording, labelling and teaching value of the advice.

**`approved_claim_ids` (31 of 31):**

`KB12-009, KB12-012, KB12-021, KB12-022, KB12-023, KB12-024, KB12-032, KB12-036, KB12-039, KB12-040, KB12-041, KB12-042, KB12-043, KB12-044, KB12-046, KB12-047, KB12-048, KB12-050, KB12-051, KB12-053, KB12-055, KB12-061, KB12-063, KB12-067, KB12-069, KB12-074, KB12-079, KB12-084, KB12-086, KB12-095, KB12-102`

**Claims needing changes:** none. All 31 are approved to teach at `page_digest: sha256:d4485b87a6ccbedf87ca84f8a2fd69289a9df792dce70b8c675ea306dc1a7204`.

*AI editorial review by Claude Opus 5.6 (`claude-opus-5-6`); not a human review.*

