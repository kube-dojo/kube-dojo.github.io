# Advanced Merging correction: editorial reading of the final page

`gemini-4-neon-high` (family `google`) read the lesson in the separate task `kd-l49-5207-fix-r10ed`, run nonce `d2e237643b164a068851e85a41018624`. The lesson SHA-256 is `f05af9fe14fcb8a35cfadb2a555c208af93ecefcc16d792f464c42991639bb9e`. The reply SHA-256 is `a4477953e6cc02ab3df10c1e4286c2c39a4c70b58c94c55a54766c3ae5ced536`. The prompt was the one the last Sol editor had, with the lead's decisions a) and c) brought up to date. It named no earlier verdict. It lists these decisions about the scope of this change as facts and not as a wish for approval. The reply follows. Only spaces at line ends and one path on the server were removed. The commit it names is a local copy of `bfa391bf9` made for this reader; the lesson is the same, byte for byte.

---

Verdict: NEEDS_CHANGES

Commit: `fa79e0e8853d3012d8d5f7ecccafe35347d105d1`
Lesson SHA-256: `f05af9fe14fcb8a35cfadb2a555c208af93ecefcc16d792f464c42991639bb9e` ([module-2-advanced-merging.md](path on the server removed))

## Findings

1. **P1 — Lines 549, 953–957 (Cleanup recovery skips its body when `$merge_root` is missing)**
   - **Quote (line 549):** ``| `No such file or directory` from `cd` | The directory this block needs is gone. Run cleanup once; it may show the same message. Then run setup and every block after it in order. |``
   - **Quote (line 953):** ``cd "${merge_root:?No practice directory to remove}/.." && {``
   - **Why it matters:** When `$merge_root` itself is gone, Bash fails `cd "$merge_root/.."` because it checks `$merge_root` exists before resolving `..`. Because of `&& {`, the cleanup body never runs: `merge_repo` and `merge_root` remain set and the terminal stays inside the deleted `$merge_root/repo` directory, which breaks cleanup and risks `getcwd` failures in Git when the learner re-runs Setup as instructed.
   - **Proposed replacement (line 953):**
     ```bash
     : "${merge_root:?No practice directory to remove}" &&
       cd "${merge_root%/*}" && {
     ```
     And drop `; it may show the same message` from line 549.

2. **P2 — Line 564 (Linux default uses `shasum`, which is often absent on Linux)**
   - **Quote:** ``kc_actual=$(shasum -a 256 "$merge_root/kubeconform.tar.gz" | awk '{ print $1 }')``
   - **Why it matters:** The block defaults to `linux-amd64`, but `shasum` comes from Perl and is absent on many minimal Linux systems where GNU `sha256sum` is standard. When `shasum` is missing, `kc_actual` is empty and line 570 misleads the beginner into debugging a download or digest error instead of a missing tool.
   - **Proposed replacement:**
     ```bash
     if command -v sha256sum >/dev/null 2>&1; then
       kc_actual=$(sha256sum "$merge_root/kubeconform.tar.gz" | awk '{ print $1 }')
     else
       kc_actual=$(shasum -a 256 "$merge_root/kubeconform.tar.gz" | awk '{ print $1 }')
     fi
     ```

3. **P2 — Lines 676, 714, 892, 896, 900, 904 (Deferred item (c): unguarded `git checkout` in Tasks 2 and 6)**
   - **Quote (line 676):** `git checkout -b feature/harden-api main`
   - **Why it matters:** Even though deferred to the next change, if a beginner re-runs Task 2 or Task 6 (or runs out of order), a failed `git checkout` does not stop the block; the subsequent `cat`/`sed` and `git commit -am` silently overwrite and commit onto whichever branch is currently active, producing confusing failures in Tasks 3–6.
   - **Proposed replacement:** Chain branch creation, file edits, and commits with `&&` in Tasks 2 and 6 so a failed `git checkout` stops the block immediately.

4. **P3 — Line 434 (Abrupt topic jump inside one paragraph)**
   - **Quote:** ``If your current branch tip is an ancestor of the incoming branch tip, a fast-forward moves the pointer without a merge commit. **Lesson advice.** If the branch is stale, inspect its intent with `git diff <merge-base>..<branch>` and consider transplanting selected commits onto a fresh branch.``
   - **Why it matters:** A fast-forwardable branch is strictly ahead, not stale; jumping to "the branch is stale" in the same paragraph can confuse which branch is meant.
   - **Proposed replacement:** Start a new paragraph: `**Lesson advice.** If an incoming branch has diverged from a stale merge base, inspect its intent with \`git diff <merge-base>..<branch>\`...`

5. **P3 — Line 50 (Unexplained edge-case jargon)**
   - **Quote:** ``An annotated tag outside `refs/tags/` also suppresses fast-forward by default.``
   - **Why it matters:** A beginner from Module 1 may not know how a tag exists outside `refs/tags/`.
   - **Proposed replacement:** Add `(for example, fetched into FETCH_HEAD)` or omit the edge case.

## Assessment

The prose teaching is strong: all five learning outcomes map cleanly to explanations, active prompts, quiz analysis, and lab tasks, with accurate Git internals and well-grounded Kubernetes/Kustomize boundaries. Lead decisions (a) and (b) both hold up on inspection: the illustrative Kustomize validation pipeline stops cleanly on render failure via `pipefail` without leaving files behind, and the octopus decision-table note matches Git's last-head behavior. The other deferred items in (c)—Git version check, Task 4 offline schema recovery text, Branching Strategies prompt feedback, `curl` exit check, and post-close cleanup—do not trap a beginner on the happy path, though unguarded `git checkout` in Tasks 2 and 6 can silently corrupt branches on retry. Fixing the Cleanup/Row-4 deleted-directory bug and Linux `shasum` portability brings the Hands-On Exercise up to the same bar as the body.

D1–D8 → 5, 4, 4, 5, 5, 4, 4, 5
L1–L5 → 4, 5, 5, 3, 4

approved_claim_ids: [GDD2-021, GDD2-038, GDD2-060, GDD2-066, GDD2-087, GDD2-093, GDD2-095, GDD2-102, GDD2-106, GDD2-107, GDD2-109, GDD2-112, GDD2-114, GDD2-115, GDD2-116, GDD2-125, GDD2-128, GDD2-206, GDD2-207, GDD2-208, GDD2-209, GDD2-210, GDD2-211, GDD2-212, GDD2-213, GDD2-214, GDD2-215, GDD2-216, GDD2-217, GDD2-218, GDD2-219, GDD2-220, GDD2-221, GDD2-223, GDD2-224, GDD2-225, GDD2-226, GDD2-228, GDD2-233]
Withheld: none.

Limits: Read-only text review only. Did not execute any command block from the lesson, test Astro rendering or Mermaid diagrams, fetch external URLs or Git `v2.56.0` commit `a018953` links, verify the four kubeconform v0.8.0 SHA-256 digests against GitHub, or inspect Module 1/Module 3 or earlier reviews.
