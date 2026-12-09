# Modern DevOps 1.3 fix-1 editorial

Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort, approved the 620-line lesson on pin `d023978c4223be618740f3bf62fea37f72dc9b8e`. The lesson scored 34/40, the lab scored 22/25, and all 9 guidance claims passed. The citation gate and all five prediction and transfer clauses passed.

- Page blob `bc7fe5a87aac2b35b7039675cee39b63b565ee55` and SHA-256 `7c0d92a9fa36bb10dab80e681eeee8e5aa2a89ceba3c430fc014a50b63f53be5`. Proof SHA-256 `8d3fce28dccbd77b4ba6744955e8e0c0bc9aaf1f62f59e928c804122fa6a3016`.
- Task `turn-kd-41-md13fix1-ed1`, nonce `7056d5e7383d4d41b4a82b18536b127a`. Prompt SHA-256 `e9ff335eb7ed5e7aa03249e34f42333a6e0f3eceb9aeaadcd8a4b082bca6cf20`. Sealed reply SHA-256 `cb1790adc962387ce5e673f3d3ad3af23a80fff07e85471f0fa3e89aeab252f6`.
- The OpenAI seed author and the Anthropic editorial reviewer are from different families. The fix-round source verifier also uses Anthropic.

## Editorial judgment

The only story is labelled 'Hypothetical scenario' (lines 27 and 574). Each factual section cites its upstream source inline: CI/CD at lines 35–39, images and OCI at 60–62, sha256sum at 68 and 192, the dated snapshot at 90–129, Deployment and OpenGitOps at 139–160, and command manuals at 264–270. '## Sources' lists 21 entries (lines 594–616). check_citations.py PASS (sources: 21). lab_proof check is bound to this page's SHA-256, with 6 bash blocks. The seed has 289 claims bound to this page's digest and blob. Only Mermaid internals, a table header and blank lines are outside the inventory. This gate does not certify source-run or hosted evidence.

| Module dimension | Score | Lines | Reason |
| --- | ---: | --- | --- |
| D1 | 5 | 17-23, 587-592 | Five measurable, action-verb outcomes. Each is taught, practised and assessed: outcome 1 by Pause 1 and Quiz 1, 2 by Quiz 2 and Tasks 1–4, 3 by Quiz 4, 4 by Pause 2 and Quizzes 3 and 6, 5 by Quiz 5, Tasks 2–3 and Transfer. Outcome 2 bundles a scope instruction, but it stays measurable. |
| D2 | 4 | 31-188, 252-583 | Clear order: stopping points, then byte identity, the snapshot, Pod replacement, patterns, decisions, quiz and lab. The snapshot is now split into 'Jobs and stages' and 'Scanning and signing' subsections, which fixes the old table interleave. Held at 4 because Patterns (166-174) is one bold pattern plus three advice labels with little rationale of its own. |
| D3 | 5 | 47-54, 147-154, 208-250, 320-327, 363-370, 414-421, 520-529, 572-583 | Two prediction prompts in the body, three lab predictions, six reasoning quiz items, a fault-injection restore task, a stretch and a transfer card. Each has hidden feedback. |
| D4 | 4 | 27, 60, 141, 158, 162, 196-206, 576-581 | Tied to real failure modes: a rebuild under a reused name, an omitted tag defaulting to latest, the Recreate manual-delete exception, revisionHistoryLimit 0 removing rollback, and a supplied manifest versus an agent read. Held at 4 because the hands-on part is a local file stand-in by stated design (line 29). |
| D5 | 4 | 19-23, 208-250, 585-592 | Every outcome has an aligned quiz item, practice and success criterion. Quiz 2 now asks for the separate Trivy and Cosign roles plus the gate's compared value. Held at 4: Quiz 2's tool half and Quiz 4 are mostly recall, and Quiz 1's answer never names continuous delivery as the point that continuous deployment goes 'a step further' than. |
| D6 | 4 | 41-43, 72-80, 104-120, 60, 88, 141-145, 158 | Three diagrams sit next to their prose, and the repair simplified the CI handoff diagram. Held at 4: lines 60, 141, 143 and 158 are dense, and line 88 names SBOM and CVE without expanding them. |
| D7 | 4 | 27-29, 47, 58, 254, 574 | Engineering-first and respectful, with concrete stakes and question bridges (line 58). Held at 4 for repetition within line 60 and the mechanical feel of nine 'Lesson advice' labels. |
| D8 | 4 | 84-133, 166-174, 176-188, 194-206 | Meets the MEDIUM level-4 bar: dated snapshot, Patterns, Common Mistakes as anti-patterns with consequences, and a decision guide. It explains why both-zero RollingUpdate is refused and why Recreate's gap does not hold on a manual delete. |

| Lab dimension | Score | Lines | Reason |
| --- | ---: | --- | --- |
| L1 | 4 | 254, 274-276, 312-314, 359-361, 410-412, 465-467 | The learner plays the gate for a rebuilt file under a reused name. Task stems state the goal, and commands sit in the third hint tier. Task 4 deliberately breaks both the file and the pointer. Held at 4 because there is one canonical Bash path. |
| L2 | 5 | 274-583 | Setup, then store, refuse, promote, and inject a fault and restore, followed by a stretch on a second file, cleanup, and transfer to a running image digest. Each step adds one combined concept. |
| L3 | 4 | 320-327, 363-370, 414-421, 397, 447-451, 495-506 | Predictions come before runs. Task 3's prediction asks what would happen if the wrong source were copied. Branches gate on checksum equality, not file existence. The proof's verify steps check state (cmp and pointer contents), not only stdout. |
| L4 | 5 | 272, 278, 316, 372, 423, 469, 535, 282-308, 329-355, 376-406, 429-461, 473-516, 539-568 | Concept, approach and command hints at each step. Every message a block prints (empty checksum, promotion refused, checksum mismatch, missing checksum, overwrite did not change checksum, refusing cleanup) has a checks-then-rerun diagnostic. Setup and Task 3 name the workspace or task to rerun. |
| L5 | 4 | 254, 357, 520-529, 572-583 | Separates the bare sha256sum checksum from an OCI digest (with its algorithm prefix) and from a signature. The stretch applies the gate to a second file, and the transfer applies it to a running image after the tag login-service:1 moves. Held at 4 because the transfer feedback says what not to do but gives no positive remedy. |

## Prediction and transfer

- Clause 1 passed at 572-576. Dedicated '### Transfer' heading. The opening sentence names the file exercise it transfers from, and the next sentence sets the image digest as the comparison value. Borderline: the repair dropped the sentence that named the tag-versus-digest outcome (see nit 1).
- Clause 2 passed at 47, 147, 320, 363, 414, 522, 576, 238-242. Each prompt asks for a different decision: hand-copy stopping point, surge versus unavailable, which file keeps the checksum, whether v2 equals digest, the counterfactual wrong-source promotion, a second file reusing the name, and runtime digest drift after a tag move. Quiz 5 (omitted tag, which identity to promote) is distinct from Transfer's runtime check. No preserved content was lost.
- Clause 3 passed at 49-54, 149-154, 322-327, 365-370, 416-421, 524-529, 578-583. The full prompt comes before a closed <details> each time. Summaries are descriptive and do not leak the answer (for example 'How you check the running image', 'Which opening starts the new Pods first'). Feedback explains why.
- Clause 4 passed at 531-585. One card, after the last task and Cleanup and immediately before '### Success criteria'.
- Clause 5 passed at 29, 45, 82, 254, 574. Scope copy sets real boundaries (no CI install, no registry push, no Deployment; GNU long options required; no shared workspace). Bridges preview content rather than disclaim it.

## Guidance

- `MD13-G002`, line 64. P1 (tags move, digests fixed) and P2 (an omitted tag means latest; avoid latest in production) together entail avoiding a movable or omitted tag and promoting the digest when bytes must not change.
- `MD13-G001`, line 122. Each of the four selection clauses maps one-to-one onto P1 (jobs on a VM runner or container), P2 (.gitlab-ci.yml at the root, stages and jobs), P3 (Task runs as a Pod) and P4 (CRD with container steps). Jenkins is correctly kept out of run-shape selection.
- `MD13-G003`, line 133. P1 (verify retrieved content against the descriptor digest), P2 (Trivy findings) and P3 (Cosign signatures protect object digests) support each sentence. The repair removed the unsupported 'keep those jobs separate' implied premise. Dropping OCI's 'untrusted sources' qualifier only makes the advice stricter.
- `MD13-G006`, line 164. P1 (agents automatically pull from the source) supports identifying the agent and the source it reads. P2 (strategy governs Pod replacement) supports the second sentence. The categorical 'external API call is not principle 3' premise (I1) is gone.
- `MD13-G009`, line 170. Conditional design judgment with an empty premise set, as the procedure allows. It follows from the sourced definitions at lines 37–39: continuous deployment automates release to production, so a human decision needs an approval stop. The rollback sentence is a design prompt with no factual premise.
- `MD13-C079`, line 172. P1 (tag moves, digest fixed), P2 (omitted tag means latest and harder tracking and rollback) and P3 (descriptor digest verifies retrieved content) support promoting by digest when a later environment must verify the image.
- `MD13-C080`, line 174. P1 (Recreate removes before create), P2 (RollingUpdate scales ReplicaSets bounded by maxUnavailable and maxSurge) and P3 (agents pull) support the four sentences in turn. No unsupported negatives about API calls remain.
- `MD13-G007`, line 256. P1 (sha256sum prints SHA256 checksums) and P2 (Cosign signing, verification and storage in an OCI registry) establish two different things. Not calling the checksum a Cosign signature follows.
- `MD13-G008`, line 427. P1 (sha256sum checksums each file it reads) and P2 (cp copies source to destination) support copying the stored file and checksumming that copy. The 'later overwrite' wording is a nit only (see nit 7).

## Optional observations

- 1. Line 574: the Transfer opening no longer names the outcome it practises. Prepend a clause such as 'This card practises choosing a digest over a movable tag as the identity to promote' so clause 1 is unambiguous. The removed C254 problem was only the 'cannot see this directory' sentence.
- 2. Line 581: Transfer feedback answers 'what do you do if they differ' only with what not to do. Add the positive remedy: redeploy referencing the promoted image by digest (image@sha256:…), which the Kubernetes images page supports.
- 3. Lines 211-213: Quiz 1 asks which point is 'a step further', but the answer never says further than continuous delivery, which stops at acceptance. The phrase was removed from the body at line 39.
- 4. Lines 72-80: the Mermaid No-edge node reads 'checksum mismatch' (Task 3's message), while line 80 says Task 2's No edge prints 'promotion refused'. The node text 'cp copy files' is still awkward.
- 5. Lines 278, 372, 423, 535: 'start a fresh workspace' reruns Setup, which overwrites LAB_DIR and orphans the previous md13-ci directory. Suggest running Cleanup first. After 'refusing cleanup', say to set LAB_DIR to the printed path and rerun.
- 6. Line 264: the bash(1) list omits constructs the blocks use: '||' and 'elif' (Task 4) and the ${LAB_DIR%/*} and ${LAB_DIR##*/} parameter expansions (Cleanup).
- 7. Line 427: 'the working path you later overwrite' reads backwards in Task 3, because the working file was overwritten earlier, in Task 2. 'the working path Task 2 overwrote' is clearer.
- 8. Lines 60 and 88: line 60 repeats the latest and digest points twice in one paragraph. Line 88 leaves SBOM and CVE unexpanded, and its IaC sentence is awkward.
- 9. Not learner-facing: the seed's author evidence_ref names a 2026-12-09 module-1.3 fix-1 repair record that does not exist at the pinned HEAD. The lead should land it before the receipt.
