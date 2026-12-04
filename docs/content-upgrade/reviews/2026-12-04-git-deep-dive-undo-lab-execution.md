# Undo and Recovery exercise execution

On 2026-12-04 the four Bash blocks in [Undo and Recovery](../../../src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#hands-on-exercise) ran in one disposable shell using Git 2.56.0, built from upstream tag v2.56.0 at `a018953688f1b10bddf91bff8747068f5f4746a4`. Reset comparisons used three extra fresh repositories. No cluster or remote was used.

- Page SHA-256 `0a0e4239bfde25e0f4a4d517750a2f12306c32716c850143383789e9d231810c`.
- Extracted shell SHA-256 `c835828037f7768fba860cc1d18dc14c2a980c951f2623529b514b004cbdafbf`.
- Bash transcript SHA-256 `c58a151dffa56db8ac113bb1230631a1ffabb885f393d91df341e2d0a8eb2f58`.

| Task | Expected | Observed |
| --- | --- | --- |
| Reset and rescue | A hard reset hides three feature commits, and the reflog identifies the previous HPA tip. | The normal branch history had only the base after reset. The reflog showed the reset and previous HPA threshold commit. Resetting to that entry restored the three feature commits and the threshold. The branch held four commits including the base. |
| Transplant | Main receives two HPA changes and omits the unwanted replica change. | Main had three total commits, `hpa.yaml` ended in `cpu: 80%`, and no replica line was present in the main Deployment fixture. Feature history still contained `replicas: 3`. |
| Transfer | A mixed reset preserves working files, a soft reset preserves the index, and a hard reset overwrites tracked working files. | Separate copies confirmed all three results with both tips, status and staged/unstaged diffs. The staged and unstaged patches were saved before the reset comparison. |

The process exited 0. The YAML is a Git fixture. These checks cover snapshot recovery and selection, with no Kubernetes deployment claim.
