# Git Deep Dive 2 module metadata

This record states the module metadata that the Git Deep Dive Module 2 lesson, [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md), sets in its frontmatter and its opening banner, and the basis for each value. It is the page-specific evidence for those values. Claude Opus 5.5 (Anthropic) set them when it prepared the lesson for source verification in [PR #4420](https://github.com/kube-dojo/kube-dojo.github.io/pull/4420), and kept them unchanged in the fix-1 repair under issue #2278.

| Field | Value this lesson sets | Basis |
| --- | --- | --- |
| `sidebar.order` | `2` | This lesson is the second module of the Git Deep Dive track. The track hub sets `order: 0`, Module 1 (Git Internals) sets `order: 1` and Module 3 (Interactive Rebasing) sets `order: 3`. Starlight sorts sidebar entries by ascending `order`, so `2` places this lesson after Module 1 and before Module 3, as in the hub's module table. |
| `description` | "Mastering Git merge strategies, conflict resolution, and branching models for Kubernetes infrastructure." | The lesson teaches merge strategies, conflict resolution and branching models. Its worked examples and its exercise apply them to Kubernetes manifests: a Deployment, a ConfigMap and a Kustomization. |
| `prerequisites` | `["Module 1 (Git Internals)"]` | This lesson requires Module 1. It reads commit graphs, merge bases and index entries, which build on Module 1's model of Git objects, references and the index. |
| `revision_pending` | `false` | No teaching-style rewrite of this lesson is queued. The fix-1 repair is the lesson's current revision. |
| Complexity banner | `[MEDIUM]` | The quality rubric's `[MEDIUM]` tier is for applied techniques and intermediate practitioners. This lesson applies merge, conflict-resolution and validation techniques and assumes Module 1. |
| Prerequisites banner | Module 1, Git Internals | The same requirement as the frontmatter `prerequisites` value. The banner adds the starting point this lesson assumes: the learner can read a commit graph, create branches and commit small changes. The lesson does not assume earlier experience resolving a production Kubernetes merge conflict; it teaches conflict diagnosis and resolution from the first conflict onward. |
