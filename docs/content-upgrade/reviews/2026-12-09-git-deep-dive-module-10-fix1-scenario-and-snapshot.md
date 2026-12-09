# Git Deep Dive 10 fix 1: opening scenario and snapshot date (#2278)

This record fixes two authored inputs of the English lesson `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` for the fix-1 repair written on 2026-12-09. It is not edited after the seed binds it.

## Opening scenario

The paragraph labelled **Hypothetical scenario** under "Why This Module Matters" is an authored teaching example, not a report of a real incident. Its facts are stipulated by the lesson and are not claims about any tool:

| Stipulated fact | Value in the scenario |
| --- | --- |
| Service | A checkout service that fails after a database migration. |
| Repository state | The Deployment in the infrastructure repository sets the new database variable. |
| Last pipeline run | The deployment job that applied that Deployment succeeded. |
| Live change | Later, during another incident, an engineer edited the live Deployment by hand, replaced part of its configuration and removed the variable. |
| Pipeline trigger | The team's pipeline applies manifests only when a new commit triggers it, and no commit has triggered it since the hand edit. |
| Comparison | Those pipeline runs are the team's only comparison of the cluster with the repository; the team has no scheduled or manual drift check. |
| Result | The repository sets the variable and the live Deployment does not, so the two give different answers to "what should production run?". |

The general behaviour the lesson then teaches (push pipelines, pull-based controllers, drift and reconciliation) is cited to upstream sources in the seed, not to this record.

## Landscape snapshot date

The Landscape Snapshot is headed "as of 2026-12". Each of its cells was checked against a capture retrieved on 2026-12-08 (UTC), the retrieval dates the seed records for these sources:

| Snapshot row | Sources and retrieval time (UTC) |
| --- | --- |
| Release checked for this lesson | Argo CD release v3.6.4 page, 2026-12-08T21:15:45Z; Flux kustomize-controller release v1.10.2 page, 2026-12-08T21:15:46Z |
| CNCF maturity | CNCF Argo project page, 2026-12-08T21:15:50Z; CNCF Flux project page, 2026-12-08T21:15:51Z |
| Resource that tracks a Git path | Argo CD v3.6.4 core concepts, 2026-12-08T21:15:45Z; Argo CD v3.6.4 example Application spec, 2026-12-08T21:27:43Z; Flux kustomize-controller v1.10.2 Kustomization spec, 2026-12-08T21:15:46Z |
| Default change detection | Argo CD v3.6.4 webhook configuration, 2026-12-08T21:15:44Z; Argo CD v3.6.4 automated sync policy, 2026-12-08T21:15:42Z; Flux source-controller v1.10.2 GitRepository spec, 2026-12-08T21:47:37Z; Flux kustomize-controller v1.10.2 Kustomization spec, 2026-12-08T21:15:46Z |

All of these retrieval times fall in December 2026, so "as of 2026-12" names the month in which the snapshot's facts were checked. The date says when the snapshot was checked, not when either project published a release.
