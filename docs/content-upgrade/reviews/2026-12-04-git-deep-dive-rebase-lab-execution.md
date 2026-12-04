# Interactive Rebasing exercise execution

On 2026-12-04 [Interactive Rebasing](../../../src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md#hands-on-exercise) ran in two disposable repositories with Bash and Git 2.56.0, built from upstream tag v2.56.0 at `a018953688f1b10bddf91bff8747068f5f4746a4`. No cluster, real credential or remote was involved.

- Page SHA-256 `452b1635946ea7833140468237912588fc405a931a3598439512414c576c4c01`.
- Extracted setup SHA-256 `43b14eeadf6fc320eb954ca1e7908b7cfbad50299f04fd62deaa072614e3a790`.
- Bash transcript SHA-256 `fe1de5b7b88414ad8e45022e50e9f7b5c67efd153410e8a05e470b57d830e3af`.

| Path | Expected | Observed |
| --- | --- | --- |
| Setup and sequence | Six commits above main, with real sequence editor entries. | The rebase editor read six picks and reordered them into two named commits with their fixups. |
| Result | The initial README and two feature commits. | `git rev-list --count HEAD` returned 3. The next two messages were `feat: Add Web Application Deployment` and `feat: Configure Application Services and Environment`. |
| Inspect each patch | First patch changes Deployment, second patch changes Service and ConfigMap. | `git diff-tree` matched those file sets. `git log -p` had no occurrence of the fixture's plaintext value, ConfigMap held the redacted value, and the feature branch was clean. |
| Transfer exercise | An edit stop splits two changed files into two distinct commits. | A mixed reset preserved the changes for restaging. Each replacement patch added one intended file. `git rebase --continue` finished with a clean working tree. |

The process exited 0. The replay check covers surviving commits. The teaching exercise makes no claim that rewriting history can revoke a real secret or remove copies elsewhere.
