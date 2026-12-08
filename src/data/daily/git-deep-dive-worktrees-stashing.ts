/**
 * Daily Dojo pack for Git Deep Dive Module 5 (Multi-Tasking Mastery - Worktrees and Stashing), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per lesson outcome, in
 * lesson section order; each unit has one original item and one variant that takes the same decision from
 * the same idea sentences in a different situation (Q9). Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted Worktrees and Stashing claim set; the unit-to-claim
 * map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-5-worktrees-stashing/';
const LAB_ID = 'Hands-On Exercise: The Mid-Flight Hotfix';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-the-mid-flight-hotfix`;

const SECTION_SHARES = {
  anchor: 'what-a-linked-worktree-shares',
  title: 'What a Linked Worktree Shares',
};
const SECTION_DIAGNOSE = {
  anchor: 'diagnose-the-worktree-record',
  title: 'Diagnose the Worktree Record',
};
const SECTION_PATTERNS = {
  anchor: 'patterns--anti-patterns',
  title: 'Patterns & Anti-Patterns',
};
const SECTION_DECIDE = {
  anchor: 'decision-framework',
  title: 'Decision Framework',
};
const SECTION_TASK_1 = {
  anchor: 'task-1-patch-the-production-image-in-a-sibling-checkout',
  title: 'Task 1. Patch the production image in a sibling checkout',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const GIT_WORKTREE = {
  title: 'Git 2.56.1 documentation: git-worktree',
  url: `${GIT_SOURCE}/Documentation/git-worktree.adoc`,
};
const GIT_WORKTREE_SOURCE = { title: 'Git 2.56.1 source: worktree', url: `${GIT_SOURCE}/builtin/worktree.c` };
const GIT_STASH = { title: 'Git 2.56.1 documentation: git-stash', url: `${GIT_SOURCE}/Documentation/git-stash.adoc` };
const GIT_REPOSITORY_LAYOUT = {
  title: 'Git 2.56.1 documentation: gitrepository-layout',
  url: `${GIT_SOURCE}/Documentation/gitrepository-layout.adoc`,
};
const GIT_DIFF = { title: 'Git 2.56.1 documentation: git-diff', url: `${GIT_SOURCE}/Documentation/git-diff.adoc` };
const GIT_STATUS = { title: 'Git 2.56.1 documentation: git-status', url: `${GIT_SOURCE}/Documentation/git-status.adoc` };
const GIT_BRANCH = { title: 'Git 2.56.1 documentation: git-branch', url: `${GIT_SOURCE}/Documentation/git-branch.adoc` };
const GIT_SHOW = { title: 'Git 2.56.1 documentation: git-show', url: `${GIT_SOURCE}/Documentation/git-show.adoc` };
const GIT_REVISIONS = {
  title: 'Git 2.56.1 documentation: gitrevisions',
  url: `${GIT_SOURCE}/Documentation/revisions.adoc`,
};
const GIT_CONFIG_STASH = {
  title: 'Git 2.56.1 documentation: stash configuration',
  url: `${GIT_SOURCE}/Documentation/config/stash.adoc`,
};
const GIT_SWITCH = { title: 'Git 2.56.1 documentation: git-switch', url: `${GIT_SOURCE}/Documentation/git-switch.adoc` };
const GIT_CLONE = { title: 'Git 2.56.1 documentation: git-clone', url: `${GIT_SOURCE}/Documentation/git-clone.adoc` };
const GIT_CONFIG = { title: 'Git 2.56.1 documentation: git-config', url: `${GIT_SOURCE}/Documentation/git-config.adoc` };

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-5-r1-each-checkout-has-its-own-index',
    number: 1,
    title: 'What a Linked Worktree Keeps Apart',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a staged edit in your feature checkout, and a production patch is urgent. A linked worktree gives you a second directory for the patch. Each linked worktree has its own files, index and HEAD, while objects and local branch refs are shared. git worktree add -b hotfix/image-patch ../hotfix main creates both the new branch and the checkout at that starting point. git diff --cached in each directory compares that directory’s index with its own HEAD, so your staged feature edit stays in the feature checkout while you patch in the other one.',
    workedExample: {
      title: 'Two checkouts, two indexes',
      language: 'text',
      code:
        'feature checkout   release.env staged: image=fleet-api:v1.1.0-rc1\n' +
        'git worktree add -b hotfix/image-patch ../hotfix main\n' +
        'hotfix checkout    release.env from main: image=fleet-api:v1.0.0\n' +
        'git diff --cached  in each directory: that directory’s staged changes',
      takeaway:
        'The hotfix checkout starts at main with an index of its own, so the staged feature image stays where you left it in the feature checkout.',
    },
    checks: [
      {
        id: 'gdd-5-r1-each-checkout-has-its-own-index-q1',
        prompt:
          'In your feature checkout, release.env has a staged image change. You add a linked worktree for a new branch at main and stage a patched image in that new checkout. What does git diff --cached show when you run it back in the feature checkout?',
        options: [
          {
            id: 'a',
            label: 'Your staged feature change, compared with the feature HEAD.',
            correct: true,
            explanation:
              'Each checkout has its own index, and git diff --cached compares that index with that checkout’s HEAD, so you see your feature change and not the patch.',
          },
          {
            id: 'b',
            label: 'Both staged changes, since the two checkouts share one index.',
            correct: false,
            explanation:
              'Your checkouts share objects and branch refs, but each has its own index, so the patch staged in the new checkout does not appear here.',
          },
          {
            id: 'c',
            label: 'No changes, since your staged edit moved to the new checkout.',
            correct: false,
            explanation:
              'The new checkout has an index of its own, so adding it leaves your staged edit in place in the feature checkout.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-each-checkout-has-its-own-index-q2',
        variantOf: 'gdd-5-r1-each-checkout-has-its-own-index-q1',
        prompt:
          'Your feature branch has commits that main does not have, and your feature checkout has a staged edit to release.env. You add a linked worktree for a new branch at main and, before changing anything in it, run git diff --cached in that new checkout. What do you see?',
        options: [
          {
            id: 'a',
            label: 'Your staged feature edit, read from an index both checkouts share.',
            correct: false,
            explanation:
              'Each linked worktree has its own index, so your staged feature edit stays in the feature checkout’s index and does not show in the new one.',
          },
          {
            id: 'b',
            label: 'No staged changes, since it starts at main with its own index.',
            correct: true,
            explanation:
              'The new checkout starts at main with an index of its own, and git diff --cached compares that index with its own HEAD, so your new checkout shows no staged changes yet.',
          },
          {
            id: 'c',
            label: 'The differences between main and the feature branch’s HEAD.',
            correct: false,
            explanation:
              'git diff --cached compares the new checkout’s index with that checkout’s own HEAD, not with another branch, so your feature commits do not appear.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SHARES.anchor,
    parentSectionTitle: SECTION_SHARES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STASH, GIT_WORKTREE, GIT_REPOSITORY_LAYOUT, GIT_DIFF],
  },
  {
    id: 'gdd-5-r1-match-the-cleanup-to-the-directory',
    number: 2,
    title: 'Match the Cleanup to a Missing Directory',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run git worktree list and see a registered checkout whose directory is missing. The list can include such a record, so you check the directory and its Git status before choosing a cleanup command. A missing path might point to files you moved or to a removable drive you can reconnect. When you moved the directory outside Git and its files still exist, git worktree repair with the new path, run from the main checkout, reconnects it, and pruning would discard the record that repair needs. Pruning fits a deleted checkout: git worktree prune -n -v previews the eligible records without removing them. A lock with a reason protects the record of a portable checkout while it is unavailable.',
    workedExample: {
      title: 'One missing path, three cases',
      language: 'text',
      code:
        'Moved to ../review-moved outside Git    git worktree repair ../review-moved\n' +
        'On a drive you will reconnect          git worktree lock --reason "portable" ../review\n' +
        'Deleted, and you are done with it      git worktree prune -n -v, then git worktree prune',
      takeaway:
        'The same missing path calls for a different command depending on whether the files moved, are away for now or are gone.',
    },
    checks: [
      {
        id: 'gdd-5-r1-match-the-cleanup-to-the-directory-q1',
        prompt:
          'You moved a linked review checkout to a new folder without using Git. Its files are intact in the new folder, and git worktree list still shows the old path as missing. What do you do with its record?',
        options: [
          {
            id: 'a',
            label: 'Clear it with git worktree prune, since the old path is missing.',
            correct: false,
            explanation:
              'Your files still exist, and pruning would discard the record that repair needs to reconnect them. Pruning fits a checkout that was deleted.',
          },
          {
            id: 'b',
            label: 'Reconnect it with git worktree repair and the new path.',
            correct: true,
            explanation:
              'Your files still exist at the new path, and repair, run from the main checkout, reconnects a moved directory to its record.',
          },
          {
            id: 'c',
            label: 'Protect it with git worktree lock, keeping the old path.',
            correct: false,
            explanation:
              'A lock protects the record of a portable checkout while it is unavailable. Your files moved rather than went away, and repair is what reconnects them.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-match-the-cleanup-to-the-directory-q2',
        variantOf: 'gdd-5-r1-match-the-cleanup-to-the-directory-q1',
        prompt:
          'You are clearing stale worktree records. git worktree prune -n -v lists the record for ../review as eligible, and you find that checkout’s files intact in ../review-moved, where you moved them yourself outside Git. What do you do with that record?',
        options: [
          {
            id: 'a',
            label: 'Run git worktree prune, since the preview lists it as eligible.',
            correct: false,
            explanation:
              'The preview shows what pruning would remove without removing it. Your files still exist, and pruning would discard the record that repair needs to reconnect them.',
          },
          {
            id: 'b',
            label: 'Lock the record with a reason, then run git worktree prune.',
            correct: false,
            explanation:
              'A lock protects the record of a portable checkout that is away for now. Your checkout moved, and the record still names the old path until repair reconnects it.',
          },
          {
            id: 'c',
            label: 'Run git worktree repair ../review-moved from the main checkout.',
            correct: true,
            explanation:
              'Your moved files still exist, so repair reconnects their directory to the record instead of letting pruning discard it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DIAGNOSE.anchor,
    parentSectionTitle: SECTION_DIAGNOSE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_WORKTREE, GIT_STATUS],
  },
  {
    id: 'gdd-5-r1-recover-on-the-original-base',
    number: 3,
    title: 'Recover a Saved Stash',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You need a stash’s saved files and staging back, but replaying it in your current checkout conflicted, or that checkout holds other staged changes you want to keep. A stash entry records the tracked changes from your working tree and index, plus untracked files when you saved it with -u. If a pop conflicts, the entry remains on the stash list. git stash branch recovered-feature stash@{0} starts a new branch at the stash’s original base and restores its saved working tree and index. You run it in a clean linked checkout, such as a detached worktree you add for recovery, so your current checkout stays as it is and you can still inspect a failed replay there. By default a plain apply restores the file changes; apply --index also tries to restore the original staging, and conflicts can stop that.',
    workedExample: {
      title: 'Recovery beside a conflicted checkout',
      language: 'text',
      code:
        'project    git stash pop conflicted; stash@{0} is still listed\n' +
        'git worktree add --detach ../recover main\n' +
        'recover    git stash branch recovered-feature stash@{0}\n' +
        'recover    staged image and draft back on the stash’s original base',
      takeaway:
        'Recovering in a second, clean checkout gives you the saved index and files on their original base while the conflicted checkout stays as it was for inspection.',
    },
    checks: [
      {
        id: 'gdd-5-r1-recover-on-the-original-base-q1',
        prompt:
          'Your git stash pop conflicted on a branch with a different base, and the entry is still listed as stash@{0}. You want its saved files and staging back on the stash’s original base, and you want to keep the conflicted checkout as it is for inspection. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Run git stash apply --index stash@{0} in the conflicted checkout.',
            correct: false,
            explanation:
              'That checkout is still on the different base where your replay conflicted, and conflicts can stop apply --index from restoring the staging. Recovery on the saved base belongs in a separate clean checkout.',
          },
          {
            id: 'b',
            label: 'Run git stash branch with stash@{0} in the conflicted checkout.',
            correct: false,
            explanation:
              'Recovery on the saved base belongs in a separate clean checkout, so the conflicted one stays available for you to inspect.',
          },
          {
            id: 'c',
            label: 'Run git stash branch with stash@{0} in a new clean linked checkout.',
            correct: true,
            explanation:
              'Stash branch restores your saved index and files on a new branch at the stash’s original base, and running it in a second, clean checkout leaves the conflicted one for inspection.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-recover-on-the-original-base-q2',
        variantOf: 'gdd-5-r1-recover-on-the-original-base-q1',
        prompt:
          'Your stash list has two entries, and stash@{1} holds an older staged fix. Your current checkout has unrelated staged changes, and its index and files need to stay unchanged. You want to see the fix with its original staging on its original base. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Run git stash branch with stash@{1} in a new clean linked checkout.',
            correct: true,
            explanation:
              'Stash branch restores the saved working tree and index on a new branch at the stash’s original base, and doing it in a clean linked checkout leaves your current checkout unchanged.',
          },
          {
            id: 'b',
            label: 'Run git stash apply --index stash@{1} in your current checkout.',
            correct: false,
            explanation:
              'Applying in your current checkout changes the index and files you need unchanged, and conflicts can stop apply --index from restoring the original staging.',
          },
          {
            id: 'c',
            label: 'Run git stash branch with stash@{1} in your current checkout.',
            correct: false,
            explanation:
              'Stash branch changes the checkout where you run it, starting a new branch there and restoring the saved index and files, so your current checkout would not stay unchanged.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STASH, GIT_WORKTREE, GIT_CONFIG_STASH],
  },
  {
    id: 'gdd-5-r1-smallest-boundary-that-fits',
    number: 4,
    title: 'Pick the Smallest Boundary That Fits',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are interrupted and need to choose how to set your current work aside. You choose the smallest boundary that preserves the state the next task needs. If your checkout is clean and you need one branch at a time, you switch branches; if you can pause tracked edits and reuse the directory, a named stash saves them. If both sets of files need to stay open, a linked worktree gives you separate files, index and HEAD, but it shares objects and local branch refs with the original checkout. So when two tasks need different values of the same local branch name, you use a separate clone, which has its own repository-local refs.',
    workedExample: {
      title: 'Four needs, four choices',
      language: 'text',
      code:
        'Clean checkout, one branch at a time       switch branches\n' +
        'Pause tracked edits, reuse the directory   name a stash\n' +
        'Both sets of files stay open               add a linked worktree\n' +
        'Same branch name, different values         use a separate clone',
      takeaway:
        'Each need maps to the smallest choice that preserves it, from one checkout updated for a branch to a separate repository with its own refs.',
    },
    checks: [
      {
        id: 'gdd-5-r1-smallest-boundary-that-fits-q1',
        prompt:
          'You run two release investigations that need different values of the same local branch name. Which choice gives each investigation the value it needs?',
        options: [
          {
            id: 'a',
            label: 'Two linked worktrees of the one repository',
            correct: false,
            explanation:
              'Linked worktrees share local branch refs, so both of your checkouts would read the same value of that branch.',
          },
          {
            id: 'b',
            label: 'A named stash and a branch switch between them',
            correct: false,
            explanation:
              'A stash and a switch reuse one checkout of one repository, so both of your investigations would still read the same branch ref.',
          },
          {
            id: 'c',
            label: 'A separate clone for the second investigation',
            correct: true,
            explanation:
              'A separate clone is a new repository with its own repository-local branch refs, so each of your investigations keeps its own value of the branch.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-smallest-boundary-that-fits-q2',
        variantOf: 'gdd-5-r1-smallest-boundary-that-fits-q1',
        prompt:
          'In one investigation you will move your local branch main to an older commit, while your other directory needs main to stay where it is. Which choice keeps the two values of main apart?',
        options: [
          {
            id: 'a',
            label: 'A separate clone for the investigation',
            correct: true,
            explanation:
              'A clone is a new repository with its own repository-local branch refs, so moving its main leaves your other directory’s main where it is.',
          },
          {
            id: 'b',
            label: 'A linked worktree for the investigation',
            correct: false,
            explanation:
              'Linked worktrees share local branch refs, so moving main in one of your directories moves it for the other as well.',
          },
          {
            id: 'c',
            label: 'A named stash, then a branch switch',
            correct: false,
            explanation:
              'A stash and a switch reuse one checkout of one repository, so both of your tasks would still read the same main.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DECIDE.anchor,
    parentSectionTitle: SECTION_DECIDE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CLONE, GIT_STASH, GIT_SWITCH, GIT_WORKTREE, GIT_CONFIG],
  },
  {
    id: 'gdd-5-r1-check-the-hotfix-from-the-feature-checkout',
    number: 5,
    title: 'Check the Hotfix From Your Feature Checkout',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You finished a patch in a sibling worktree, went back to your feature checkout, and want to confirm that the two tasks stayed separate. Before you resume the feature work, you inspect the hotfix commit and check the original worktree’s index and untracked paths. Each checkout keeps its own files, but branch refs are shared, so git show hotfix/image-patch:release.env, run from the feature checkout, prints release.env as committed on the hotfix branch. git diff --cached there compares the feature checkout’s index with its own HEAD, and git status --short lists its untracked paths. Removing a linked checkout with git worktree remove leaves its branch, so the git show check still works after the hotfix checkout is gone.',
    workedExample: {
      title: 'Two checks from the feature checkout',
      language: 'text',
      code:
        'git show hotfix/image-patch:release.env   image=fleet-api:v1.0.1\n' +
        'git diff --cached                         staged: image=fleet-api:v1.1.0-rc1\n' +
        'git status --short                        draft.txt listed as untracked',
      takeaway:
        'The hotfix commit holds the patched image, and the feature checkout still has its staged image and its untracked draft.',
    },
    checks: [
      {
        id: 'gdd-5-r1-check-the-hotfix-from-the-feature-checkout-q1',
        prompt:
          'You committed an image patch to release.env on a branch named hotfix in a linked worktree and went back to your feature checkout, where release.env holds your staged feature image. Which command shows release.env as committed on the hotfix branch?',
        options: [
          {
            id: 'a',
            label: 'cat release.env in the feature checkout',
            correct: false,
            explanation:
              'Each linked worktree has its own files, so cat shows your feature checkout’s release.env with the staged feature image, not the hotfix commit.',
          },
          {
            id: 'b',
            label: 'git show hotfix:release.env in the feature checkout',
            correct: true,
            explanation:
              'Branch refs are shared, so from your feature checkout hotfix:release.env selects the file as committed on the hotfix branch, and git show prints it.',
          },
          {
            id: 'c',
            label: 'git diff --cached in the feature checkout',
            correct: false,
            explanation:
              'git diff --cached compares your feature checkout’s index with its own HEAD, so it shows your staged feature change, not the hotfix commit.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-check-the-hotfix-from-the-feature-checkout-q2',
        variantOf: 'gdd-5-r1-check-the-hotfix-from-the-feature-checkout-q1',
        prompt:
          'You committed an image patch to release.env on a branch named hotfix, went back to your feature checkout, where release.env holds your staged feature image, and removed the ../hotfix checkout with git worktree remove. You are asked which image the hotfix commit holds. Which command shows it?',
        options: [
          {
            id: 'a',
            label: 'git show hotfix:release.env in the feature checkout',
            correct: true,
            explanation:
              'Removing your hotfix checkout left its branch, and branch refs are shared, so git show still prints release.env as committed on the hotfix branch.',
          },
          {
            id: 'b',
            label: 'git diff --cached in the feature checkout',
            correct: false,
            explanation:
              'git diff --cached compares your feature checkout’s index with its own HEAD, so it shows your staged feature change, not the hotfix commit.',
          },
          {
            id: 'c',
            label: 'cat ../hotfix/release.env in the feature checkout',
            correct: false,
            explanation:
              'git worktree remove removed the hotfix checkout, so you have no ../hotfix/release.env to read, while the hotfix branch remains.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TASK_1.anchor,
    parentSectionTitle: SECTION_TASK_1.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_BRANCH, GIT_DIFF, GIT_SHOW, GIT_STATUS, GIT_WORKTREE, GIT_REVISIONS, GIT_WORKTREE_SOURCE],
  },
];

export const GIT_DEEP_DIVE_WORKTREES_STASHING_PACK: DailyPack = {
  id: 'git-deep-dive-worktrees-stashing',
  title: 'Worktrees and Stashing',
  subtitle: 'Keep checkouts apart, repair moved worktrees, recover a stash, know when to clone and check a hotfix.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 5: Multi-Tasking Mastery - Worktrees and Stashing',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
