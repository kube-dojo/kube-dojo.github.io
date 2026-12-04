import type { DailyPack } from './types';

export const GIT_DEEP_DIVE_INTERACTIVE_REBASING_PACK: DailyPack = {
  id: "git-deep-dive-interactive-rebasing",
  title: "Interactive Rebasing",
  subtitle: "Practice choosing the edit scope and reviewing the rewritten patches.",
  parentModulePath: "/prerequisites/git-deep-dive/module-3-interactive-rebasing/",
  parentModuleTitle: "Module 3: History as a Choice — Interactive Rebasing",
  labId: "Practice in the module",
  labUrl: "/prerequisites/git-deep-dive/module-3-interactive-rebasing/#hands-on-exercise",
  units: [
    {
      id: "git-deep-dive-interactive-rebasing-rewrite-scope",
      number: 1,
      title: "Check who depends on the commit IDs",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "Rebase replays commits on a different base or with a different instruction sequence. A rewritten commit can have a different parent or message and therefore a different ID. Before cleaning a branch, find out whether anyone else needs the IDs you intend to change.",
      workedExample: {
        title: "Two similar feature branches",
        language: "text",
        code: "Branch A is local only. Branch B is published, and a colleague has based work on its tip. Both contain a small fixup commit.",
        takeaway: "A controlled rewrite of A affects only your local branch. Coordinate explicitly before changing B’s shared ancestry, or keep B’s history and add an ordinary follow-up."
      },
      checks: [
        {
          id: "git-deep-dive-interactive-rebasing-rewrite-scope-q1",
          prompt: "A colleague’s branch is based on B and they cannot coordinate an update today. What is the safer response to a typo in the feature?",
          options: [
            {
              id: "a",
              label: "Push a corrective commit on B and keep its existing ancestry.",
              correct: true,
              explanation: "Their branch can incorporate that new commit using ordinary integration without reconciling replaced IDs."
            },
            {
              id: "b",
              label: "Rewrite B and push with force-with-lease.",
              correct: false,
              explanation: "A lease can protect against an unexpected remote tip. It does not protect dependencies on the old commits you intentionally replace."
            }
          ]
        }
      ],
      parentAnchor: "the-philosophy-of-history-rewriting",
      parentSectionTitle: "The Philosophy of History Rewriting",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-3-interactive-rebasing/#hands-on-exercise",
      sources: [
        {
          title: "Git rebase",
          url: "https://git-scm.com/docs/git-rebase"
        }
      ]
    },
    {
      id: "git-deep-dive-interactive-rebasing-fixup-target",
      number: 2,
      title: "Place a repair next to the right commit",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "In a normal interactive rebase todo, a fixup joins its patch to the preceding surviving commit and discards the fixup message. Read the order Git will replay, group patches by responsibility, and inspect each resulting patch before sharing it.",
      workedExample: {
        title: "Keep two independent review units",
        language: "text",
        code: "Original oldest first: add config, add service, fix config. Draft todo: pick add config; fixup fix config; pick add service.",
        takeaway: "The config repair follows the config change. The service remains an independently reviewable patch. This order assumes the repair has no dependency on the service change."
      },
      checks: [
        {
          id: "git-deep-dive-interactive-rebasing-fixup-target-q1",
          prompt: "The todo instead lists pick config, pick service, fixup config repair. What will fixup attach to?",
          options: [
            {
              id: "b",
              label: "The config commit, because both patches edit the same file.",
              correct: false,
              explanation: "Git follows the instruction sequence, even when the file suggests a different grouping."
            },
            {
              id: "a",
              label: "The service commit, so move the repair next to its intended config commit and check dependencies.",
              correct: true,
              explanation: "The preceding todo position controls the target. Git does not infer a target from the file or message."
            }
          ]
        }
      ],
      parentAnchor: "the-interactive-rebase-interface",
      parentSectionTitle: "The Interactive Rebase Interface",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-3-interactive-rebasing/#hands-on-exercise",
      sources: [
        {
          title: "Git rebase interactive mode",
          url: "https://git-scm.com/docs/git-rebase"
        }
      ]
    },
    {
      id: "git-deep-dive-interactive-rebasing-split-commit",
      number: 3,
      title: "Check each patch after a split",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "An edit stop lets you inspect one commit before continuing a replay. To split it, move HEAD back one commit while retaining the working files, stage one coherent subset at a time, and make replacement commits. Inspect the replacements before resuming.",
      workedExample: {
        title: "Separate two settings in a private history",
        language: "text",
        code: "Stopped commit: application.cfg plus cleanup.cfg. Reset to the parent while keeping file edits. Stage and commit application.cfg. Stage and commit cleanup.cfg. Inspect both patches, then continue.",
        takeaway: "The resulting boundaries let a reviewer read each decision separately. A clean working tree confirms that the split did not leave file changes unrecorded."
      },
      checks: [
        {
          id: "git-deep-dive-interactive-rebasing-split-commit-q1",
          prompt: "Both new commits exist, but the first patch already contains both files. Which evidence should you inspect before you continue?",
          options: [
            {
              id: "a",
              label: "Read each patch and the index, then correct the staging boundaries.",
              correct: true,
              explanation: "The split requires distinct changes. Two commit messages alone cannot show whether the patches were separated correctly."
            },
            {
              id: "b",
              label: "Check that there are two messages and continue.",
              correct: false,
              explanation: "The count passes even when the first patch includes the entire original change."
            }
          ]
        }
      ],
      parentAnchor: "surgical-edits-splits-and-conflict-recovery",
      parentSectionTitle: "Surgical Edits, Splits, and Conflict Recovery",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-3-interactive-rebasing/#hands-on-exercise",
      sources: [
        {
          title: "Git rebase splitting commits",
          url: "https://git-scm.com/docs/git-rebase"
        }
      ]
    }
  ]
};
