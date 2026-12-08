# Git Deep Dive 10 lesson metadata (#2278)

This record fixes the metadata values of the English lesson `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` as set by the source-round preparation on 2026-12-08. It is not edited after the seed binds it.

| Field | Value | Basis |
| --- | --- | --- |
| Title | `Module 10: Bridge to GitOps — The Infrastructure Source` | The title the Git Deep Dive course index lists for the tenth module, kept from the original file. |
| Description | `Keep Kubernetes desired state in Git: Kustomize bases and overlays, tag-based promotion, drift diagnosis and repository controls, practised with Git and kubectl kustomize.` | A summary of the lesson's four outcomes and of the tools its exercise uses. |
| Route | `prerequisites/git-deep-dive/module-10-gitops-bridge` | The route the course index links as `module-10-gitops-bridge/`, derived from the file name. |
| Revision flag | `revision_pending: false` | The preparation lands as one reviewed revision. No further revision of this page is pending when it merges. |
| Sidebar order | `10` | The lesson is the tenth module of the Git Deep Dive course, after Module 9. |
| Complexity | `[MEDIUM]` | The lesson combines Git release practice with Kustomize, an Argo CD worked example and an exercise of five tasks in one local repository, with no cluster. |
| Time to Complete | `80–110 minutes (planning estimate for reading, practice and quiz)` | The same range the course index lists for Module 10. It is a planning estimate from the course plan, not a measured learner time. |
| Prerequisites | Module 9, "Automation and Customization — Hooks and Rerere", at `../module-9-hooks-rerere/`, and the Kubernetes Basics course at `../../kubernetes-basics/` | Module 9 is the preceding module of the course; the lesson's manifests are Kubernetes Deployments, which Kubernetes Basics teaches. |
| Exercise tools | Bash, Git, OpenSSH `ssh-keygen` and `kubectl` 1.37; no cluster, no network access and no hosting account | The exercise renders manifests with `kubectl kustomize`, which reads local files, and every repository is a local directory. The lab proof runs on the hosted lab job's pinned kubectl v1.37.3. |
| Next module | Modern DevOps, "Module 1.1: Infrastructure as Code", at `../../modern-devops/module-1.1-infrastructure-as-code/` | The course index names Modern DevOps as the next step on the prerequisites route after this course, and Module 1.1 is its first module. |
