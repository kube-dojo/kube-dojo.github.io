import type { DailyPack } from './types';

export const GIT_DEEP_DIVE_INTERNALS_PACK: DailyPack = {
  id: "git-deep-dive-internals",
  title: "Git Internals",
  subtitle: "Practice reading objects, staged snapshots, and recovery refs.",
  parentModulePath: "/prerequisites/git-deep-dive/module-1-git-internals/",
  parentModuleTitle: "Module 1: The Ghost in the Machine — Git Internals",
  labId: "Practice in the module",
  labUrl: "/prerequisites/git-deep-dive/module-1-git-internals/#hands-on-exercise",
  units: [
    {
      id: "git-deep-dive-internals-objects",
      number: 1,
      title: "Read a snapshot by object type",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A blob stores file content. A tree associates a filename and mode with an object. A commit names the root tree and its parent commits, if any. Start from the commit if you know the version and path. Inspect the blob itself when you have its object ID and need its content.",
      workedExample: {
        title: "Trace a release settings file",
        language: "text",
        code: "git cat-file -p HEAD\ngit cat-file -p HEAD^{tree}\ngit cat-file -p HEAD:settings.yaml",
        takeaway: "Run this in a repository with settings.yaml committed at its root. The first command shows metadata and the tree ID, the second lists entries, and the third prints the file bytes."
      },
      checks: [
        {
          id: "git-deep-dive-internals-objects-q1",
          prompt: "Two different paths have the same object ID in one tree. What can this result establish?",
          options: [
            {
              id: "a",
              label: "They refer to the same stored blob, with their names and modes held in tree entries.",
              correct: true,
              explanation: "Git can reuse an object for identical content, while a tree records two separate paths."
            },
            {
              id: "b",
              label: "The commit previously renamed one path to the other.",
              correct: false,
              explanation: "An object shared by two paths establishes a content relationship. It does not record how either path got there."
            }
          ]
        }
      ],
      parentAnchor: "git-objects-blobs-trees-commits-and-tags",
      parentSectionTitle: "Git Objects: Blobs, Trees, Commits, and Tags",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-1-git-internals/#hands-on-exercise",
      sources: [
        {
          title: "Pro Git: Git Objects",
          url: "https://git-scm.com/book/en/v2/Git-Internals-Git-Objects"
        }
      ]
    },
    {
      id: "git-deep-dive-internals-index",
      number: 2,
      title: "Read the staged and unstaged versions",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "Git keeps the committed version and the proposed next snapshot separate from the working files. After staging one edit and making a second edit, use two comparisons to determine which change the next normal commit would include.",
      workedExample: {
        title: "A staged logging change followed by a local edit",
        language: "text",
        code: "HEAD: level=info\nIndex: level=warn\nWorking file: level=debug\ngit diff --staged\ngit diff",
        takeaway: "The staged comparison reports info to warn. The working-file comparison reports warn to debug. The second edit remains outside the proposed commit until it is staged."
      },
      checks: [
        {
          id: "git-deep-dive-internals-index-q1",
          prompt: "The developer wants to preserve debug locally while committing warn. What should they do after verifying those two comparisons?",
          options: [
            {
              id: "b",
              label: "Run git add again, then commit.",
              correct: false,
              explanation: "Staging the path again replaces its staged version with the current working-file content."
            },
            {
              id: "a",
              label: "Commit the current index without re-staging the file.",
              correct: true,
              explanation: "A normal commit records the current staged snapshot. The later edit can stay in the working file."
            }
          ]
        }
      ],
      parentAnchor: "the-index-staging-as-a-proposed-commit",
      parentSectionTitle: "The Index: Staging as a Proposed Commit",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-1-git-internals/#hands-on-exercise",
      sources: [
        {
          title: "Git diff",
          url: "https://git-scm.com/docs/git-diff"
        }
      ]
    },
    {
      id: "git-deep-dive-internals-detached-work",
      number: 3,
      title: "Preserve a detached commit",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "When HEAD points directly to a commit, creating more commits does not move an ordinary branch. Before leaving a useful detached history, create a branch at its tip and verify the new ref points at the intended commit. Handle uncommitted changes separately.",
      workedExample: {
        title: "Keep a correction made during diagnosis",
        language: "text",
        code: "git status --short --branch\ngit rev-parse HEAD\ngit branch preserve-diagnosis HEAD\ngit rev-parse preserve-diagnosis",
        takeaway: "Compare the two printed IDs. The new name keeps the commit reachable when you switch away. It does not capture an uncommitted working-file edit."
      },
      checks: [
        {
          id: "git-deep-dive-internals-detached-work-q1",
          prompt: "The status output also shows one modified file. Is creating the branch sufficient to save both versions of the work?",
          options: [
            {
              id: "a",
              label: "No. Preserve the modified file separately before switching if the edit is valuable.",
              correct: true,
              explanation: "A branch stores a commit reference. The working-file modification needs its own snapshot or verified copy."
            },
            {
              id: "b",
              label: "Yes. Naming the detached commit adds all working changes to that commit.",
              correct: false,
              explanation: "Creating a branch leaves the pointed-to commit and working files as they were."
            }
          ]
        }
      ],
      parentAnchor: "refs-head-and-recovery-thinking",
      parentSectionTitle: "Refs, `HEAD`, and Recovery Thinking",
      labId: "Practice in the module",
      labUrl: "/prerequisites/git-deep-dive/module-1-git-internals/#hands-on-exercise",
      sources: [
        {
          title: "Git switch",
          url: "https://git-scm.com/docs/git-switch"
        }
      ]
    }
  ]
};
