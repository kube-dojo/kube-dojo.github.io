/**
 * Daily Dojo pack for Git Deep Dive Module 5 (Multi-Tasking Mastery - Worktrees and Stashing), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised idea, in
 * lesson order; each unit has one original item and one variant that tests the same idea sentence in a
 * different situation (Q9). Every idea, example, correct option and explanation rests on SUPPORTED claims
 * of the accepted Worktrees and Stashing claim set; the unit-to-claim map travels with the pack review,
 * not in this file.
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
const SECTION_STASH = {
  anchor: 'save-and-restore-selected-changes',
  title: 'Save and Restore Selected Changes',
};
const SECTION_PATTERNS = {
  anchor: 'patterns--anti-patterns',
  title: 'Patterns & Anti-Patterns',
};
const SECTION_DECIDE = {
  anchor: 'decision-framework',
  title: 'Decision Framework',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const GIT_WORKTREE = {
  title: 'Git 2.56.1 documentation: git-worktree',
  url: `${GIT_SOURCE}/Documentation/git-worktree.adoc`,
};
const GIT_STASH = { title: 'Git 2.56.1 documentation: git-stash', url: `${GIT_SOURCE}/Documentation/git-stash.adoc` };
const GIT_REPOSITORY_LAYOUT = {
  title: 'Git 2.56.1 documentation: gitrepository-layout',
  url: `${GIT_SOURCE}/Documentation/gitrepository-layout.adoc`,
};
const GIT_DIFF = { title: 'Git 2.56.1 documentation: git-diff', url: `${GIT_SOURCE}/Documentation/git-diff.adoc` };
const GIT_STATUS = { title: 'Git 2.56.1 documentation: git-status', url: `${GIT_SOURCE}/Documentation/git-status.adoc` };
const GIT_IGNORE = { title: 'Git 2.56.1 documentation: gitignore', url: `${GIT_SOURCE}/Documentation/gitignore.adoc` };
const GIT_STASH_SOURCE = { title: 'Git 2.56.1 source: stash', url: `${GIT_SOURCE}/builtin/stash.c` };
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
    title: 'Each Checkout Has Its Own Index',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a staged edit in your feature checkout, and a production patch is urgent. A linked worktree gives you a second directory for the patch. Each linked worktree has its own files, index and HEAD, while objects and ordinary refs, including local branch refs and refs/stash, are shared. git worktree add -b hotfix/image-patch ../hotfix main creates both the new branch and the checkout at that starting point. git diff --cached in each directory compares that directory’s index with its own HEAD, so your staged feature edit stays in the feature checkout while you patch in the other one.',
    workedExample: {
      title: 'Two checkouts, two indexes',
      language: 'text',
      code:
        'feature checkout   release.env staged: image=fleet-api:v1.1.0-rc1\n' +
        'git worktree add -b hotfix/image-patch ../hotfix main\n' +
        'hotfix checkout    release.env from main: image=fleet-api:v1.0.0\n' +
        'git diff --cached  in each directory: that directory’s staged changes',
      takeaway:
        'The hotfix checkout starts at main with an index of its own, so the staged release-candidate image stays where you left it in the feature checkout.',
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
          'Your feature checkout has a staged edit to release.env. You add a linked worktree for a new branch at main and, before changing anything in it, run git diff --cached in that new checkout. What do you see?',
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
    title: 'Match the Cleanup to the Missing Directory',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run git worktree list and see a registered checkout whose directory is missing. The list can include such a record, so you check the directory and its Git status before choosing a cleanup command. A missing path might point to files you moved or to a removable drive you can reconnect. The command depends on what happened: from the main checkout, git worktree repair with the new path reconnects a directory moved outside Git; git worktree lock with a reason protects the record of a portable checkout against pruning while it is unavailable; and for a deleted checkout, git worktree prune -n -v previews the eligible records before git worktree prune removes them.',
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
          'A linked checkout lives on a removable drive that you have disconnected for the week. git worktree list shows its path as missing, and you will reconnect the drive at the same path later. What do you do with its record?',
        options: [
          {
            id: 'a',
            label: 'Reconnect it with git worktree repair and a new path.',
            correct: false,
            explanation:
              'git worktree repair reconnects a directory that moved to a new path. Your checkout did not move; it is on a drive that is disconnected for now.',
          },
          {
            id: 'b',
            label: 'Clear it with git worktree prune, since the path is missing.',
            correct: false,
            explanation:
              'Pruning removes eligible stale records, and your checkout is away for now. Without a lock, its record can eventually be removed.',
          },
          {
            id: 'c',
            label: 'Protect it with git worktree lock and a reason.',
            correct: true,
            explanation:
              'A lock keeps pruning from removing the record while your portable checkout is unavailable, and git worktree list -v shows the reason you gave.',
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
    id: 'gdd-5-r1-what-a-stash-takes',
    number: 3,
    title: 'What a Stash Takes With It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need a clean directory for a moment, and your work includes a staged change, a new draft file and an ignored cache file. git stash push saves tracked changes in the working tree and index and rolls them back to HEAD. By default an untracked draft stays in the directory; -u includes untracked files in the stash and removes them from the working tree, and -a also saves and removes ignored files. An ignored settings file may contain private values, and -a saves those file contents in Git objects, so you inspect ignored paths before choosing -a.',
    workedExample: {
      title: 'Three pushes, three results',
      language: 'text',
      code:
        'Before             staged release.env, untracked draft.txt, ignored cache.local\n' +
        'git stash push     release.env back at HEAD; draft.txt and cache.local stay\n' +
        'git stash push -u  release.env back at HEAD; draft.txt saved and removed\n' +
        'git stash push -a  all three saved and removed',
      takeaway:
        'Each option widens what the stash takes: tracked changes with a plain push, untracked files with -u, and ignored files as well with -a.',
    },
    checks: [
      {
        id: 'gdd-5-r1-what-a-stash-takes-q1',
        prompt:
          'Your checkout has a staged change to release.env and a new untracked file, draft.txt. You run git stash push with no other options. What state is your checkout in afterward?',
        options: [
          {
            id: 'a',
            label: 'A clean directory, with both files saved in the stash.',
            correct: false,
            explanation:
              'A plain push leaves untracked files where they are. Saving your new draft as well takes -u.',
          },
          {
            id: 'b',
            label: 'release.env still staged, and draft.txt saved in the stash.',
            correct: false,
            explanation:
              'A push saves changes in the index as well as in the working tree, and it leaves an untracked draft in the directory unless you add -u.',
          },
          {
            id: 'c',
            label: 'draft.txt still untracked, and release.env back at HEAD.',
            correct: true,
            explanation:
              'A plain push saves your tracked changes, staged ones included, and rolls them back to HEAD, while an untracked draft stays in the directory.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-what-a-stash-takes-q2',
        variantOf: 'gdd-5-r1-what-a-stash-takes-q1',
        prompt:
          'Your checkout has an edit to a tracked file, a new untracked notes.txt and an ignored cache.local. You run git stash push -u. Which of these is still in your directory afterward?',
        options: [
          {
            id: 'a',
            label: 'The ignored cache.local file.',
            correct: true,
            explanation:
              'With -u the stash takes untracked files but follows your ignore rules, so cache.local stays. Saving ignored files as well takes -a.',
          },
          {
            id: 'b',
            label: 'The untracked notes.txt file.',
            correct: false,
            explanation:
              'With -u the stash includes untracked files and removes them from your working tree, so notes.txt is saved rather than left behind.',
          },
          {
            id: 'c',
            label: 'Your edit to the tracked file.',
            correct: false,
            explanation:
              'A push saves your tracked changes and rolls the file back to HEAD, and -u adds untracked files to what it saves.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STASH.anchor,
    parentSectionTitle: SECTION_STASH.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STASH, GIT_IGNORE, GIT_STASH_SOURCE],
  },
  {
    id: 'gdd-5-r1-apply-pop-and-a-conflict',
    number: 4,
    title: 'Apply, Pop and a Conflict',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are ready to bring a stash back and want to know what happens to its entry. git stash apply leaves the stash entry available, while git stash pop drops the entry after a successful application; if a pop conflicts, the entry remains and the checkout can be left with unmerged paths. Different edits to the same line can conflict during replay, so after a conflict you check the unmerged path and the stash list before recovery. git stash branch also drops the entry it restores when it succeeds, after starting a new branch at the stash’s original base.',
    workedExample: {
      title: 'Where the entry goes',
      language: 'text',
      code:
        'git stash apply   changes restored; the entry stays on the list\n' +
        'git stash pop     applied cleanly; the entry is dropped\n' +
        'git stash pop     same line changed on both sides: conflict;\n' +
        '                  the entry stays, release.env is unmerged',
      takeaway:
        'A pop drops its entry when it succeeds, and a pop that conflicts keeps the entry and leaves an unmerged file for you to inspect.',
    },
    checks: [
      {
        id: 'gdd-5-r1-apply-pop-and-a-conflict-q1',
        prompt:
          'You run git stash pop on a branch where the same line of release.env was changed differently, and Git reports a conflict. Where do you stand now?',
        options: [
          {
            id: 'a',
            label: 'The entry is gone, and release.env holds the stash’s changes.',
            correct: false,
            explanation:
              'A pop drops its entry after a successful application. Yours conflicted, so the entry stays on your stash list.',
          },
          {
            id: 'b',
            label: 'The entry is still listed, and release.env is left unmerged.',
            correct: true,
            explanation:
              'Your pop did not succeed, so the entry remains, and the line changed on both sides leaves release.env unmerged for you to inspect.',
          },
          {
            id: 'c',
            label: 'The entry is still listed, and release.env is back as it was.',
            correct: false,
            explanation:
              'The entry does stay, but a pop that conflicts can leave your checkout with unmerged paths, so release.env needs inspecting before recovery.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-apply-pop-and-a-conflict-q2',
        variantOf: 'gdd-5-r1-apply-pop-and-a-conflict-q1',
        prompt:
          'You want a stash’s changes back in your current checkout, and you want its entry kept on the stash list in case the result looks wrong. Which command fits?',
        options: [
          {
            id: 'a',
            label: 'git stash branch, which restores it on a new branch',
            correct: false,
            explanation:
              'Stash branch starts a new branch at the stash’s original base and drops the entry when it succeeds, so you would not keep the entry.',
          },
          {
            id: 'b',
            label: 'git stash apply, which restores it in your checkout',
            correct: true,
            explanation:
              'git stash apply restores the changes and leaves the stash entry available, so you can check the result and decide about the entry afterward.',
          },
          {
            id: 'c',
            label: 'git stash pop, which restores it in your checkout',
            correct: false,
            explanation:
              'git stash pop drops the entry after a successful application, so a clean pop would leave you without the entry you wanted to keep.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STASH.anchor,
    parentSectionTitle: SECTION_STASH.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STASH, GIT_STATUS, GIT_STASH_SOURCE],
  },
  {
    id: 'gdd-5-r1-recover-on-the-original-base',
    number: 5,
    title: 'Recover a Stash on Its Original Base',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You need a stash’s saved files and staging back, but replaying it in your current checkout conflicted, or that checkout holds other staged changes you want to keep. git stash branch recovered-feature stash@{0} starts a new branch at the stash’s original base and restores its saved working tree and index; it drops that stash entry on success. You run it in a clean linked checkout, such as a detached worktree you add for recovery, so the changes in your current checkout stay where they are and you can still inspect a failed replay there. With the default stash.index setting, a plain apply restores the file changes; apply --index also tries to restore the original staging, and conflicts can stop that.',
    workedExample: {
      title: 'Recovery beside a conflicted checkout',
      language: 'text',
      code:
        'project    git stash pop conflicted; the entry is still listed\n' +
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
          'Your git stash pop conflicted on a branch with a different base, and the entry is still listed. You want its saved files and staging back on the stash’s original base, and you want to keep the conflicted checkout as it is for inspection. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Run git stash apply --index in the conflicted checkout.',
            correct: false,
            explanation:
              'Your replay onto a different base can conflict again, and conflicts can stop apply --index from restoring the staging. Recovery on the saved base belongs in a separate clean checkout.',
          },
          {
            id: 'b',
            label: 'Run git stash branch in the conflicted checkout you are in.',
            correct: false,
            explanation:
              'Recovery on the saved base belongs in a separate clean checkout, so the conflicted one stays available for you to inspect.',
          },
          {
            id: 'c',
            label: 'Add a clean detached worktree and run git stash branch there.',
            correct: true,
            explanation:
              'Stash branch restores your saved index and files on a new branch at the original base, and running it in a second, clean checkout leaves the conflicted one for inspection.',
          },
        ],
      },
      {
        id: 'gdd-5-r1-recover-on-the-original-base-q2',
        variantOf: 'gdd-5-r1-recover-on-the-original-base-q1',
        prompt:
          'An old stash holds a staged fix. Your current checkout has unrelated staged changes that you want to keep where they are. Where do you restore the stash to see its original staging?',
        options: [
          {
            id: 'a',
            label: 'In a clean checkout, with git stash branch and a new branch name.',
            correct: true,
            explanation:
              'Stash branch restores the saved working tree and index on a new branch at the stash’s original base, and a clean checkout keeps your current changes where they are.',
          },
          {
            id: 'b',
            label: 'In your current checkout, with git stash apply --index.',
            correct: false,
            explanation:
              'You want your current staged changes kept where they are, and conflicts can stop apply --index from restoring the original staging. A clean checkout avoids both problems.',
          },
          {
            id: 'c',
            label: 'In your current checkout, with a plain git stash apply.',
            correct: false,
            explanation:
              'With the default stash.index setting, a plain apply restores the file changes but not the original staging you want to see.',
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
    number: 6,
    title: 'Pick the Smallest Boundary That Fits',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are interrupted and need to choose how to set your current work aside. You choose the smallest boundary that preserves the state the next task needs. If your checkout is clean and you need one branch at a time, you switch branches; if you can pause tracked edits and reuse the directory, a named stash saves them. A linked worktree keeps both sets of files open, with separate files, index and HEAD but shared objects and ordinary refs, so when two tasks need different values of the same local branch name, a separate clone, with its own repository-local refs, fits instead.',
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
              'Linked worktrees share ordinary branch refs, so both of your checkouts would read the same value of that branch.',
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
          'Your feature checkout needs to keep its files and staged edit open while you patch production on a new branch in a second directory. The two tasks can share branch refs and configuration. Which is the smallest choice that fits?',
        options: [
          {
            id: 'a',
            label: 'A linked worktree for the new branch',
            correct: true,
            explanation:
              'A linked worktree gives your patch its own files, index and HEAD while sharing refs, which covers what your two tasks need.',
          },
          {
            id: 'b',
            label: 'A separate clone for the production patch',
            correct: false,
            explanation:
              'A clone also gives your patch its own refs and configuration, which these tasks do not need, so it is a larger boundary than the job calls for.',
          },
          {
            id: 'c',
            label: 'A named stash, then a switch to the new branch',
            correct: false,
            explanation:
              'A stash lets you reuse the directory by setting your edits aside, so your feature files would not stay open while you patch.',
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
];

export const GIT_DEEP_DIVE_WORKTREES_STASHING_PACK: DailyPack = {
  id: 'git-deep-dive-worktrees-stashing',
  title: 'Worktrees and Stashing',
  subtitle: 'Keep checkouts apart, clean up worktree records, save and restore stashes, and pick the right boundary.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 5: Multi-Tasking Mastery - Worktrees and Stashing',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
