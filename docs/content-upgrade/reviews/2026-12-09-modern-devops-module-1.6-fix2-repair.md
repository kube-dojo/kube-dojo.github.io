# Modern DevOps 1.6 fix-2 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 source fix round 1 ([round record](2026-12-09-modern-devops-module-1.6-fix1-round-record.md), [PR #4620](https://github.com/kube-dojo/kube-dojo.github.io/pull/4620)): 7 claims and 1 premise in four classes. It also checks every other page statement of each class. Fix round 2 re-verifies the repaired page and seed against the fix-round-1 verdicts as the prior set.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-41-md16fix2`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-41-md16fix2`. The same model and family wrote the lesson, the seed and the fix-1 repair this repair starts from ([fix-1 repair record](2026-12-09-modern-devops-module-1.6-fix1-repair.md)). The fix-round-1 verifier was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Parent seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `76afd2b27`, SHA-256 `236c4e1c90fa245958643d4e722a7dfdade89c67e2ea8d37a6b6f5faa5bbb077`, 170 claims and 65 sources.
- Parent page: Git blob `e1f38a65c9efab9c2e223ce534cc80f164e1677c`, SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`, 922 lines.
- Prior verdicts: [fix-round-1 verdicts](2026-12-09-modern-devops-module-1.6-fix1-round-source-verdicts.json), SHA-256 `00c03592129f1a6fcd571a07a1f781218ddef44067ec45ed04a7bbfa2f93bb9b`; their `seed_digest` equals the parent seed's SHA-256.
- Claim proposals: the fix-1 repair's final claim proposals match the parent seed claim for claim (text, span, class, premises and candidate count). Each capture path was remapped by retrieval URI to the retained capture of fix round 1, so every upstream source keeps its snapshot digest. No source was recaptured and none was added.

## Classes and dispositions

Line numbers are those of the final page. "Census" lists the other page statements of the same class and what happened to each.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Default RBAC grant stated unconditionally | `MD16-G009`, `MD16-G009.I3` | Line 258 now reads "Under the default RBAC policies, the account also has the permissions given by API discovery roles." New premise P9 quotes the RBAC page: "Default cluster role bindings authorize unauthenticated and authenticated users to read API information that is deemed safe to be publicly accessible." Premise P5 (default policies grant service accounts outside `kube-system` nothing beyond the API discovery roles) stays. | No other sentence says what an account "still has", "keeps" or "retains" from defaults or other bindings. Q4's "either binding is still super-user access inside its scope" (line 408) describes one binding's grant, and the Task 4 answer (line 812) states what a `cluster-admin` RoleBinding would grant. Both are unchanged. |
| 2 NetworkPolicy isolation lists omit the self-access exception | `MD16-C051` | Line 264 adds "The guide also notes that a pod cannot block access to itself." The guide's identifier list says "exception: a pod cannot block access to itself". | Each list of the only allowed connections now carries the exception: the diagram's ingress and egress nodes (lines 271–272, `MD16-C053`), the default-deny ingress text (line 279, `MD16-C054`) and the Task 4 answer's egress list (line 812, `MD16-C109`). The Task 4 hint, Q5, the Common Mistakes row and the risk map's NetworkPolicy node state no list of allowed connections. |
| 3 Fail-closed prose broader than the commands | `MD16-C087`, `MD16-C098`, `MD16-C103` | Tasks 1 and 3 read the namespace into a variable, return 1 if that read fails, and only then `grep` the stored text for the enforce label (lines 546–547, 702–703). Setup reads `kind version` into a variable the same way (lines 480–481). Task 2 returns 1 if its first `echo` fails (line 614). It runs `grep` without `-q`, because the grep manual says `-q` exits 0 on a selected line even if an error occurred, and stores grep's status: 0 ends the loop, 1 starts the next try, and any higher status returns 1 (lines 622–628). Its success `echo` is checked too (line 631). Line 448 now says what a check is in a task function and that no task check depends on a pipeline's status. It adds that Task 1 requires its apply to fail and that Task 2 repeats its Pod and ReplicaSet lookups up to twelve times. The Task 2 explanation (line 644) names each check, the match, no-match and grep-error outcomes, and the twelve-try return. The Task 3 explanation (line 716) lists its checks in order. `MD16-C093` and `MD16-C098` add the grep manual as a candidate, and `MD16-C103` adds the Bash and grep manuals. | Task 1's explanation (line 562, `MD16-C093`) lists its checks in order, with the namespace read apart from the label match. Task 4 (line 810, `MD16-C108`) is unchanged and true: every Task 4 command is followed by `|| return 1` or an `if` that returns 1, and each value it compares comes from a variable. The Setup and Cleanup `if grep -Fxq` cluster-name tests (lines 490, 857 and 871) read a variable, not a pipeline, and no prose describes what they do on a grep error. Setup's and Cleanup's `printf … \| tr` substitution builds a name, and no prose claims it as a check. |
| 4 ReplicaSet ownership asserted from name and label | `MD16-C096`, `MD16-C097` | The simplest fix: the hint (line 580) says only that the verification looks for a ReplicaSet whose name is the Deployment name, a dash and a hash, with that hash as its `pod-template-hash` label. The success line (line 631) prints "a ReplicaSet in the Deployment name-and-hash format exists". No `ownerReferences` check was added. The Task 2 explanation (line 644) says the check reads names and labels only, so it shows that such a ReplicaSet exists, not which object created it. | The success criterion (line 893, `MD16-C113`) says a ReplicaSet named in the `[DEPLOYMENT-NAME]-[HASH]` format with a matching `pod-template-hash` label appears. The proof's Task 2 `expect_output` follows the new success line. Lines 188, 194 and 372 describe what a Deployment's controller does, taken from the Deployment and Pod Security Admission pages. They infer nothing from a name or a label and are unchanged. |

Every new or changed sentence was checked against the lesson's commands and the captures before review. No new universal was added. The one count-like phrase in an earlier draft ("one more exception") was cut, because the guide states other conditions too.

## Seed and packet

The final page has 931 lines, Git blob `f091c26da3b345dab3c6896dccdfe40036904f50` and SHA-256 `b06ef46af3464df484dab69b1d7880edb4acf0fa0b9c72095d6e32772dd9dc66`. `seed --parent-seed` ran with the pinned Fleet scanner (the seed keeps one redacted source). It produced 170 claims and 65 sources, with none added or removed. Fifteen claims took new spans, and the seed has SHA-256 `01b9e01b64a1485e21e306923a252960e70a1a9a58761dcffb9c12e02ac68b5c`. Every claim is a whole-line quote. Main's `packet` builder ran with `--prior-verdicts` set to the fix-round-1 verdicts. It wrote a scratch packet, SHA-256 `25d853016cbdb7d14f82f56e137d1b7ff8140113aa9a6f90661753b231c787ca`, and exited 0 with no literal gap and no link gap. The seed needs no waiver.

| Lineage | Count |
| --- | ---: |
| Carried (prior SUPPORTED judgment, unchanged claim and context) | 113 |
| `touched` | 12 |
| `source_changed` | 5 |
| `affected` | 34 |
| `guidance_label_changed` | 6 |
| Re-verified in total | 57 |

The `touched` claims are `MD16-G009`, `MD16-C051`, `MD16-C053`, `MD16-C054`, `MD16-C087`, `MD16-C088`, `MD16-C092`, `MD16-C096`, `MD16-C097`, `MD16-C102`, `MD16-C109` and `MD16-C113`. The `source_changed` claims are `MD16-C001` and `MD16-C004` (they cite the page itself), and `MD16-C093`, `MD16-C098` and `MD16-C103` (new candidates). The census scope is `changed`, over lines 201–303 and 438–898. The builder's batch plan has 5 batches of at most 12 claims, in seed order. Batch 1 holds `MD16-C001`, `MD16-C004`, `MD16-C042`–`MD16-C049`, `MD16-G009` and `MD16-C050`, and the census of the changed ranges. The record PR of fix round 2 lists the batches as run.

## Exercise and lab proof

The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the new page digest under main's `lab_proof.py check`. Its six required blocks keep 5, 2, 2, 2, 2 and 2 statements and their `verify` commands. The Task 2 `expect_output` is the new success line. The PR body links the hosted "Lab proofs on kind" run of the final head with its conclusion.

Each changed fail-closed block was also run in a fresh non-interactive Bash with stub `docker`, `kind`, `kubectl` and `sleep` commands. Each run broke one response. The same inputs were run on the fix-1 page's blocks:

| Block | Broken input | Result on this page | Same input on the fix-1 page |
| --- | --- | --- | --- |
| Setup | `kind version` prints `kind v0.33.0 …` and exits 1 | status 1 before the kubectl client check | grep matched; the client check ran |
| Task 1 | the namespace read prints the enforce label line and exits 1 | status 1, no success line | printed `no privileged pod stored`, status 0 |
| Task 2 | `grep` exits 2 | status 1 after one lookup, `grep could not search the ReplicaSet list` | treated as no match; status 1 after 12 lookups |
| Task 2 | standard output is closed, so the first status `echo` fails | status 1, no lookup | status 0 after the lookups |
| Task 3 | the namespace read prints the enforce label line and exits 1 | status 1, no success line | printed `stored pod/...`, status 0 |

Positive controls passed on this page. Tasks 1, 2 and 3 printed their success lines with status 0, and Setup passed the kind check and reached the kubectl client check. A Task 2 run with no matching row returned 1 after 12 lookups.

## English lines changed

By `git diff -U0` against the parent page, these lines of the new page are added or changed: 258, 264, 271–272, 279, 448, 476, 480–481, 530, 546–547, 562, 580, 588, 614, 622–628, 631, 644, 670, 702–703, 716, 812 and 893.
