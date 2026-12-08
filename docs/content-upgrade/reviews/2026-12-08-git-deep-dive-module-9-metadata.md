# Git Deep Dive 9 lesson metadata (#2278)

This record fixes the metadata values of the English lesson `src/content/docs/prerequisites/git-deep-dive/module-9-hooks-rerere.md` as set by the source-round preparation on 2026-12-08. It is not edited after the seed binds it.

| Field | Value | Basis |
| --- | --- | --- |
| Title | `Module 9: Automation and Customization — Hooks and Rerere` | The title the Git Deep Dive course index lists for the ninth module, kept from the original file. |
| Description | `Write client-side hooks that inspect staged content and the first line of a commit message, replay a recorded rerere resolution, and diagnose a hook that does not run.` | A summary of the lesson's five outcomes and its exercise, which uses only local repositories. |
| Route | `prerequisites/git-deep-dive/module-9-hooks-rerere` | The route the course index links as `module-9-hooks-rerere/`, derived from the file name. The page `slug` is that same route. |
| Revision flag | `revision_pending: false` | The preparation lands as one reviewed revision. No further revision of this page is pending when it merges. |
| Sidebar order | `9` | The lesson is the ninth module of the Git Deep Dive course, after Module 8. |
| Complexity | `[MEDIUM]` | The lesson combines client-side hooks, rerere, four ways to place hook programs (`$GIT_DIR/hooks`, `core.hooksPath`, `init.templateDir` and `git hook` configuration) and an exercise across two local repositories (`project` and `rerere-lab`). |
| Time to Complete | `100–140 minutes (planning estimate for reading, practice and quiz)` | The same range the course index lists for Module 9 (`100–140 min`). It is a planning estimate from the course plan, not a measured learner time. |
| Prerequisites | Module 8, "Efficiency at Scale — Sparse Checkout and LFS", at `../module-8-scale/` | Module 8 is the preceding module of the course. |
| Exercise tools | Bash and Git; no network access and no hosting account | Every repository in the exercise is a local directory created with `git init`. |
| Next module | Module 10, "Bridge to GitOps — The Infrastructure Source", at `../module-10-gitops-bridge/` | Module 10 follows Module 9 in the course index. The link is the title and the route only. |
