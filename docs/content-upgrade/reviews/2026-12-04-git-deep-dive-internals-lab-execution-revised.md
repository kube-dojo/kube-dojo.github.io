# Git Internals exercise execution

On 2026-12-04 the five tasks in [Git Internals](../../../src/content/docs/prerequisites/git-deep-dive/module-1-git-internals.md#hands-on-exercise) ran in a disposable local repository with Bash and Git 2.56.0. Git was built from upstream tag v2.56.0, commit `a018953688f1b10bddf91bff8747068f5f4746a4`, with optional Rust, HTTP, gettext, OpenSSL and Tcl/Tk features disabled. The exercise used the files ref backend and SHA-1, with no cluster or remote.

- Page SHA-256 `ab633824905e959a0b9ded6ed6e3ae71bf60106c0ae7337500d607d548149da8`.
- Extracted setup SHA-256 `00a46a473f08c881c0fdd1e5f97ca227f2110058e5378ee367c6b8c9a210bf04`.
- Extracted unreachable-commit block SHA-256 `a52fb950e6f268a8d2ad300ee3e13101a6f7eed0b22b2b1389abe31646529bc7`.
- Bash transcript SHA-256 `7c9af73e9274991035089a5a1a1f7eff28b5ac65cfcce2a42f22e5c563fec036`.

| Task | Expected | Observed |
| --- | --- | --- |
| Repository state | Git initializes in the disposable folder and HEAD names main. | Top-level and .git path checks passed and HEAD read `ref: refs/heads/main`. |
| Object layers | Git shows distinct commit, tree and blob roles. | `git cat-file -t` identified all three types. The tree entry for the ConfigMap matched the staged blob and the blob showed the file contents. |
| Index | Two comparisons show separate changes. | The committed value was `info`, staged value `warn` and working value `debug`. `git diff --staged`, `git diff` and `git ls-files --stage` gave the expected views. |
| Content addressing | Rehashing unchanged bytes repeats the ID. | Two hashes were equal and editing the file produced a different ID. |
| Recovery | Branches preserve both recovered IDs on an ordinary branch switch. | `recovered-detached-work` matched the verified detached tip. `recovered-fsck` matched the deliberately unreferenced commit, whose full ID was found at `HEAD@{1}` after branch deletion. The recovery script compared the reflog ID with the known commit and the working tree was clean. |

The exercise process exited 0. The output came from a synthetic local fixture. No shared refs, remotes or credentials were used.

## Deterministic sample object hashes (verified locally, SHA-1, files ref backend)

The teaching body's sample `configmap.yaml` bytes (without content filters) produce the exact SHA-1 object IDs whose seven-character prefixes appear in the page's expected-output blocks:

- Initial `dev` `configmap.yaml` blob (`git hash-object -w configmap.yaml`): `2995c58503f5cd6e651ff3a6d54e1e3bf2e5da85` (prefix `2995c58`).
- Root tree containing `100644 blob 2995c58503f5cd6e651ff3a6d54e1e3bf2e5da85	configmap.yaml` (`git write-tree`): `5d7a429e6c12603533d6e0b1a3cd25282f22c06e` (prefix `5d7a429`).
- Modified `prod` `configmap.yaml` blob (`git hash-object -w configmap.yaml`): `7bd1126bd377d80f75315acd9a9713b5bdcbf750` (prefix `7bd1126`).
