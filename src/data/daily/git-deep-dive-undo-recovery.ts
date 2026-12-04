import type { DailyPack } from './types';

export const GIT_DEEP_DIVE_UNDO_RECOVERY_PACK: DailyPack = {
  id: "git-deep-dive-undo-recovery",
  title: "Git Undo and Recovery",
  subtitle: "Practice preserving state before choosing an undo command.",
  parentModulePath: "/prerequisites/git-deep-dive/module-4-undo-recovery/",
  parentModuleTitle: "Module 4: The Safety Net — Undo and Recovery",
  labId: "Practice in the module",
  labUrl: "/prerequisites/git-deep-dive/module-4-undo-recovery/#hands-on-exercise",
  units: [
    {
      id: "git-deep-dive-undo-recovery-reset-layers",
      number: 1,
      title: "Choose whether to keep staged state",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A branch reset can move the branch tip, replace the index, and replace working files depending on its mode. If useful staged and unstaged versions differ, copy both before choosing a reset. Preserving one commit with a branch only preserves the version recorded by that commit.",
      workedExample: {
        title: "A local commit needs to be split",
        language: "text",
        code: "Last commit includes app and ingress settings. Index includes a later app edit. The working file includes a still later app edit. Goal: preserve all three versions and split the former commit.",
        takeaway: "Create a protective ref at the committed tip and capture the staged and working versions separately. A mixed reset then resets the index to the target, leaving current working files available to stage deliberately."
      },
      checks: [
        {
          id: "git-deep-dive-undo-recovery-reset-layers-q1",
          prompt: "Which state is immediately at risk if you run a mixed reset before preserving it?",
          options: [
            {
              id: "a",
              label: "The distinct staged app snapshot, since the index is replaced.",
              correct: true,
              explanation: "The working version survives, but it does not contain every earlier staged state."
            },
            {
              id: "b",
              label: "Only the working-file edit, because the index is the copy Git always preserves.",
              correct: false,
              explanation: "A mixed reset changes the index and leaves working-file changes in place."
            }
          ]
        }
      ],
      parentAnchor: "1-the-three-trees-of-git-and-git-reset",
      parentSectionTitle: "1. The Three Trees of Git and `git reset`",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-4-undo-recovery/#hands-on-exercise",
      sources: [
        {
          title: "Git reset",
          url: "https://git-scm.com/docs/git-reset"
        }
      ]
    },
    {
      id: "git-deep-dive-undo-recovery-reflog-rescue",
      number: 2,
      title: "Inspect an earlier tip before preserving it",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A reflog can record earlier values of a local ref. Inspect the recorded operation and the candidate commit before relying on its ID. Reflog availability and retained objects vary by repository. Once you identify the right commit, create a rescue branch before altering more refs.",
      workedExample: {
        title: "A misplaced reset in a disposable repository",
        language: "text",
        code: "Tip after reset: base. Reflog candidate: final configuration fix. Verify its message and patch with git show, then create a new branch at the verified candidate.",
        takeaway: "The rescue ref keeps that commit reachable while you decide what to restore. The current branch need not move to make the earlier version available."
      },
      checks: [
        {
          id: "git-deep-dive-undo-recovery-reflog-rescue-q1",
          prompt: "The reflog shows two similar reset entries. Which approach gives you enough evidence to choose a candidate?",
          options: [
            {
              id: "b",
              label: "Always use HEAD@{1} because it must be the state before the relevant reset.",
              correct: false,
              explanation: "Other operations can add reflog entries, so the ordinal can refer to a different movement."
            },
            {
              id: "a",
              label: "Inspect both candidate patches and verify the missing changes before naming a rescue ref.",
              correct: true,
              explanation: "A timestamp or reflog ordinal alone cannot show which candidate contains the work you need."
            }
          ]
        }
      ],
      parentAnchor: "2-git-reflog-the-safety-net-under-the-safety-net",
      parentSectionTitle: "2. `git reflog`: The Safety Net Under the Safety Net",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-4-undo-recovery/#hands-on-exercise",
      sources: [
        {
          title: "Git reflog",
          url: "https://git-scm.com/docs/git-reflog"
        }
      ]
    },
    {
      id: "git-deep-dive-undo-recovery-selective-forward-change",
      number: 3,
      title: "Transplant only the approved commits",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "Cherry-pick applies selected changes to the current branch as new commits in the usual case. Inspect what the changes need from earlier commits before picking them. Preserve the source branch while checking that the destination gained each intended change and no unapproved dependency.",
      workedExample: {
        title: "Recover configuration from an experiment",
        language: "text",
        code: "Source sequence: raise replicas, add autoscaler, document CPU threshold. Destination: approved base. Apply the autoscaler and threshold in order. Verify the destination file content and check that the replica change is absent.",
        takeaway: "Selection works when the two approved patches can apply and function without the first change. A clean application still leaves behavioral checks to run."
      },
      checks: [
        {
          id: "git-deep-dive-undo-recovery-selective-forward-change-q1",
          prompt: "The threshold patch fails because its target file does not exist on the destination. What should you inspect?",
          options: [
            {
              id: "a",
              label: "Whether it depends on an earlier add-file commit and whether that commit is approved.",
              correct: true,
              explanation: "The missing file is concrete evidence to check patch dependencies before continuing or aborting."
            },
            {
              id: "b",
              label: "Whether you can force the same patch through without looking at the earlier change.",
              correct: false,
              explanation: "Forcing past a missing dependency can leave an incomplete or unintended configuration."
            }
          ]
        }
      ],
      parentAnchor: "5-git-cherry-pick-surgical-precision",
      parentSectionTitle: "5. `git cherry-pick`: Surgical Precision",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-4-undo-recovery/#hands-on-exercise",
      sources: [
        {
          title: "Git cherry-pick",
          url: "https://git-scm.com/docs/git-cherry-pick"
        }
      ]
    }
  ]
};
