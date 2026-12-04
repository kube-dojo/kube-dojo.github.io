# Git Internals exercise execution

On 2026-12-04 the five tasks in [Git Internals](../../../src/content/docs/prerequisites/git-deep-dive/module-1-git-internals.md#hands-on-exercise) ran in a disposable local repository with Bash and Git 2.56.0. Git was built from upstream tag v2.56.0, commit `a018953688f1b10bddf91bff8747068f5f4746a4`, with optional Rust, HTTP, gettext, OpenSSL and Tcl/Tk features disabled. The exercise used the files ref backend and SHA-1, with no cluster or remote.

- Page SHA-256 `13c452febb9b558340c7feb3667f9a2514602261c481eaa8dd12884341e3dc94`.
- Extracted setup SHA-256 `00a46a473f08c881c0fdd1e5f97ca227f2110058e5378ee367c6b8c9a210bf04`.
- Extracted unreachable-commit block SHA-256 `8cfd08f75dd957babe9747b49ce204bf5ece665ff16d93b486e3ce11b0bf6597`.
- Bash transcript SHA-256 `9babae49b2665207bc39cd68437438e94dde595a843fd7508207441c35f7cd88`.

| Task | Expected | Observed |
| --- | --- | --- |
| Repository state | Git initializes in the disposable folder and HEAD names main. | Top-level and .git path checks passed and HEAD read `ref: refs/heads/main`. |
| Object layers | Git shows distinct commit, tree and blob roles. | `git cat-file -t` identified all three types. The tree entry for the ConfigMap matched the staged blob and the blob showed the file contents. |
| Index | Two comparisons show separate changes. | The committed value was `info`, staged value `warn` and working value `debug`. `git diff --staged`, `git diff` and `git ls-files --stage` gave the expected views. |
| Content addressing | Rehashing unchanged bytes repeats the ID. | Two hashes were equal and editing the file produced a different ID. |
| Recovery | Branches preserve both recovered IDs on an ordinary branch switch. | `recovered-detached-work` matched the verified detached tip. `recovered-fsck` matched the deliberately unreferenced commit and the working tree was clean. |

The exercise process exited 0. The output came from a synthetic local fixture. No shared refs, remotes or credentials were used.
