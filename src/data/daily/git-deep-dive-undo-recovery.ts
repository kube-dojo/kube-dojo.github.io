/**
 * Daily Dojo pack for Git Deep Dive Module 4 (The Safety Net - Undo and Recovery), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. It rebuilds the withdrawn pack
 * under its old id with new unit ids. One unit per lesson outcome, in lesson section order; each unit has
 * one original item and one variant that takes the same decision from the same idea sentences in a
 * different situation (Q9). Every idea, example, correct option and explanation rests on SUPPORTED claims
 * of the accepted Undo and Recovery claim set; the unit-to-claim map travels with the pack review, not in
 * this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-4-undo-recovery/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_RESET = {
  anchor: '1-the-three-trees-and-git-reset',
  title: '1. The Three Trees and `git reset`',
};
const SECTION_REFLOG = {
  anchor: '2-git-reflog-finding-where-a-branch-used-to-point',
  title: '2. `git reflog`: Finding Where a Branch Used to Point',
};
const SECTION_REVERT = {
  anchor: '3-git-revert-a-new-commit-that-undoes-another',
  title: '3. `git revert`: A New Commit That Undoes Another',
};
const SECTION_RESTORE = {
  anchor: '4-file-level-recovery-git-restore-and-git-checkout',
  title: '4. File-Level Recovery: `git restore` and `git checkout`',
};
const SECTION_CHERRY_PICK = {
  anchor: '5-git-cherry-pick-copying-selected-commits',
  title: '5. `git cherry-pick`: Copying Selected Commits',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const GIT_OVERVIEW = {
  title: 'Git 2.56.1 documentation: git (reset, restore and revert)',
  url: `${GIT_SOURCE}/Documentation/git.adoc`,
};
const GIT_ADD = { title: 'Git 2.56.1 documentation: git-add', url: `${GIT_SOURCE}/Documentation/git-add.adoc` };
const GIT_BRANCH = { title: 'Git 2.56.1 documentation: git-branch', url: `${GIT_SOURCE}/Documentation/git-branch.adoc` };
const GIT_CHECKOUT = {
  title: 'Git 2.56.1 documentation: git-checkout',
  url: `${GIT_SOURCE}/Documentation/git-checkout.adoc`,
};
const GIT_CHERRY_PICK = {
  title: 'Git 2.56.1 documentation: git-cherry-pick',
  url: `${GIT_SOURCE}/Documentation/git-cherry-pick.adoc`,
};
const GIT_COMMIT = { title: 'Git 2.56.1 documentation: git-commit', url: `${GIT_SOURCE}/Documentation/git-commit.adoc` };
const GIT_CONFIG_CORE = {
  title: 'Git 2.56.1 documentation: core configuration',
  url: `${GIT_SOURCE}/Documentation/config/core.adoc`,
};
const GIT_CONFIG_GC = {
  title: 'Git 2.56.1 documentation: gc configuration',
  url: `${GIT_SOURCE}/Documentation/config/gc.adoc`,
};
const GIT_DIFF = { title: 'Git 2.56.1 documentation: git-diff', url: `${GIT_SOURCE}/Documentation/git-diff.adoc` };
const GIT_DIFF_OPTIONS = {
  title: 'Git 2.56.1 documentation: diff options',
  url: `${GIT_SOURCE}/Documentation/diff-options.adoc`,
};
const GIT_GC = { title: 'Git 2.56.1 documentation: git-gc', url: `${GIT_SOURCE}/Documentation/git-gc.adoc` };
const GIT_LOG = { title: 'Git 2.56.1 documentation: git-log', url: `${GIT_SOURCE}/Documentation/git-log.adoc` };
const GIT_PRETTY_FORMATS = {
  title: 'Git 2.56.1 documentation: pretty formats',
  url: `${GIT_SOURCE}/Documentation/pretty-formats.adoc`,
};
const GIT_PRETTY_OPTIONS = {
  title: 'Git 2.56.1 documentation: pretty options',
  url: `${GIT_SOURCE}/Documentation/pretty-options.adoc`,
};
const GIT_REBASE = { title: 'Git 2.56.1 documentation: git-rebase', url: `${GIT_SOURCE}/Documentation/git-rebase.adoc` };
const GIT_REFLOG = { title: 'Git 2.56.1 documentation: git-reflog', url: `${GIT_SOURCE}/Documentation/git-reflog.adoc` };
const GIT_RESET = { title: 'Git 2.56.1 documentation: git-reset', url: `${GIT_SOURCE}/Documentation/git-reset.adoc` };
const GIT_RESTORE = {
  title: 'Git 2.56.1 documentation: git-restore',
  url: `${GIT_SOURCE}/Documentation/git-restore.adoc`,
};
const GIT_REVERT = { title: 'Git 2.56.1 documentation: git-revert', url: `${GIT_SOURCE}/Documentation/git-revert.adoc` };
const GIT_REVISIONS = {
  title: 'Git 2.56.1 documentation: gitrevisions',
  url: `${GIT_SOURCE}/Documentation/revisions.adoc`,
};
const GIT_REV_LIST_OPTIONS = {
  title: 'Git 2.56.1 documentation: revision list options',
  url: `${GIT_SOURCE}/Documentation/rev-list-options.adoc`,
};
const GIT_STASH = { title: 'Git 2.56.1 documentation: git-stash', url: `${GIT_SOURCE}/Documentation/git-stash.adoc` };
const GIT_STATUS = { title: 'Git 2.56.1 documentation: git-status', url: `${GIT_SOURCE}/Documentation/git-status.adoc` };
const GIT_SWITCH = { title: 'Git 2.56.1 documentation: git-switch', url: `${GIT_SOURCE}/Documentation/git-switch.adoc` };
const GIT_SOURCE_CHECKOUT = { title: 'Git 2.56.1 source: builtin/checkout.c', url: `${GIT_SOURCE}/builtin/checkout.c` };
const GIT_SOURCE_COMMIT = { title: 'Git 2.56.1 source: builtin/commit.c', url: `${GIT_SOURCE}/builtin/commit.c` };
const GIT_SOURCE_RESET = { title: 'Git 2.56.1 source: builtin/reset.c', url: `${GIT_SOURCE}/builtin/reset.c` };
const GIT_SOURCE_SEQUENCER = { title: 'Git 2.56.1 source: sequencer.c', url: `${GIT_SOURCE}/sequencer.c` };
const PRO_GIT_ADVANCED_MERGING = {
  title: 'Pro Git: Advanced Merging',
  url: 'https://git-scm.com/book/en/v2/Git-Tools-Advanced-Merging',
};
const PRO_GIT_OBJECTS = {
  title: 'Pro Git: Git Objects',
  url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-4-r1-what-each-reset-mode-keeps',
    number: 1,
    title: 'What Each Reset Mode Keeps',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want to undo your last local commit, and what you need afterwards decides the reset mode. git reset with a mode and a commit moves your current branch tip to that commit, and the mode decides what else changes. With --soft, the index and the working tree stay unchanged, so if nothing was staged before the reset, the changes of the removed commit now show as staged against the new tip. With --mixed, the default, the index is updated to match the target, so nothing is staged, while the working tree keeps your files. With --hard, the index is updated and tracked files are overwritten to match the target, so uncommitted changes in your working tree are discarded.',
    workedExample: {
      title: 'One commit, three resets',
      language: 'text',
      code:
        'git reset --soft HEAD~1    index and files unchanged: the changes show as staged\n' +
        'git reset --mixed HEAD~1   index matches the target: the changes stay in your files, unstaged\n' +
        'git reset --hard HEAD~1    index and tracked files match the target: the changes leave your files',
      takeaway:
        'With nothing staged beforehand, each mode moves the branch back one commit; they differ in whether that commit’s changes stay staged, stay in your files unstaged or leave your tracked files.',
    },
    checks: [
      {
        id: 'gdd-4-r1-what-each-reset-mode-keeps-q1',
        prompt:
          'You committed three files, then noticed a fourth file that belongs in the same commit. Nothing is staged. You want to undo that commit and keep the three files’ changes staged, so that you can add the fourth file and commit all four together. Which command do you run?',
        options: [
          {
            id: 'a',
            label: 'git reset --soft HEAD~1',
            correct: true,
            explanation:
              'A soft reset moves your branch back and leaves the index unchanged, so the three files’ changes stay staged and the fourth file joins them in the next commit.',
          },
          {
            id: 'b',
            label: 'git reset --mixed HEAD~1',
            correct: false,
            explanation:
              'A mixed reset keeps your files but updates the index to the parent, so nothing stays staged and you would stage all four files again.',
          },
          {
            id: 'c',
            label: 'git reset --hard HEAD~1',
            correct: false,
            explanation:
              'A hard reset updates the index and overwrites your tracked files to match the parent, so the changes of your three files leave your working tree instead of staying staged.',
          },
        ],
      },
      {
        id: 'gdd-4-r1-what-each-reset-mode-keeps-q2',
        variantOf: 'gdd-4-r1-what-each-reset-mode-keeps-q1',
        prompt:
          'Your last two local commits belong together as one, and nothing is staged. You want to undo both commits so that their changes stay staged and a single new commit can record them together. Which command do you run?',
        options: [
          {
            id: 'a',
            label: 'git reset --mixed HEAD~2',
            correct: false,
            explanation:
              'A mixed reset keeps the changes in your files but updates the index to the target, so they are no longer staged and you would stage them again before committing.',
          },
          {
            id: 'b',
            label: 'git reset --hard HEAD~2',
            correct: false,
            explanation:
              'A hard reset overwrites your tracked files to match the target, so the changes of both commits leave your working tree instead of staying staged.',
          },
          {
            id: 'c',
            label: 'git reset --soft HEAD~2',
            correct: true,
            explanation:
              'With nothing staged, your index matched the last commit, and a soft reset leaves it unchanged, so the changes of both commits show as staged and one new commit can record them.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RESET.anchor,
    parentSectionTitle: SECTION_RESET.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_ADD, GIT_DIFF, GIT_RESET, GIT_REVERT, GIT_STASH, GIT_STATUS],
  },
  {
    id: 'gdd-4-r1-branch-at-the-old-tip',
    number: 2,
    title: 'Recover Commits After a Hard Reset',
    estimatedMinutes: 5,
    reviewMinutes: 1,
    idea:
      'You ran git reset --hard on a feature branch by mistake, and its newest commits no longer show in git log for that branch. A reset moves a branch reference, but the commits it moved away from stay in the repository until garbage collection prunes unreachable objects, and git gc keeps objects that reflogs still reference. git reflog shows the HEAD reflog, newest entry first as HEAD@{0}, and the ID on each line is the commit HEAD pointed to after that move. So the entry just below the reset: moving to line names the tip from before the reset. git branch with a name and that commit creates a branch there without moving your current branch, and that branch keeps the commit reachable while you inspect it before any further repair.',
    workedExample: {
      title: 'A reflog after a hard reset',
      language: 'text',
      code:
        '<id-1> HEAD@{0}: reset: moving to HEAD~3\n' +
        '<id-2> HEAD@{1}: commit: Set HPA CPU threshold\n' +
        '<id-3> HEAD@{2}: commit: Add HPA manifest\n' +
        '<id-4> HEAD@{3}: commit: Increase replicas to 3\n' +
        "git branch rescue/scaling 'HEAD@{1}'",
      takeaway:
        'HEAD@{1}, the entry just below the reset line, is the tip from before the reset, and the rescue branch keeps it reachable while the feature branch stays where the reset left it.',
    },
    checks: [
      {
        id: 'gdd-4-r1-branch-at-the-old-tip-q1',
        prompt:
          'On your feature branch you meant to unstage files but ran git reset --hard HEAD~3. git reflog now shows these newest entries. Before any further repair, you want the lost commits kept on a branch. Which command do you run?',
        code:
          '<id-1> HEAD@{0}: reset: moving to HEAD~3\n' +
          '<id-2> HEAD@{1}: commit: Add retry limit\n' +
          '<id-3> HEAD@{2}: commit: Add retry config\n' +
          '<id-4> HEAD@{3}: commit: Add client timeout',
        options: [
          {
            id: 'a',
            label: "git branch rescue/retry 'HEAD@{0}'",
            correct: false,
            explanation:
              'The ID on each reflog line is the commit HEAD pointed to after that move, so HEAD@{0} is where your reset left the branch, not the tip from before it.',
          },
          {
            id: 'b',
            label: "git branch rescue/retry 'HEAD@{3}'",
            correct: false,
            explanation:
              'Each larger number is one earlier position, so HEAD@{3} is the first of your lost commits, and a branch there leaves out the two commits made after it.',
          },
          {
            id: 'c',
            label: "git branch rescue/retry 'HEAD@{1}'",
            correct: true,
            explanation:
              'HEAD@{1} is the entry just below your reset line, so it names the tip from before the reset, and a branch there keeps it reachable without moving your current branch.',
          },
        ],
      },
      {
        id: 'gdd-4-r1-branch-at-the-old-tip-q2',
        variantOf: 'gdd-4-r1-branch-at-the-old-tip-q1',
        prompt:
          'On your feature branch you ran git reset --hard HEAD~2 by mistake and then made one new commit before you noticed. git reflog now shows these newest entries. Before any further repair, you want the two lost commits kept on a branch. Which command do you run?',
        code:
          '<id-1> HEAD@{0}: commit: Fix log level\n' +
          '<id-2> HEAD@{1}: reset: moving to HEAD~2\n' +
          '<id-3> HEAD@{2}: commit: Add retry limit\n' +
          '<id-4> HEAD@{3}: commit: Add retry config',
        options: [
          {
            id: 'a',
            label: "git branch rescue/retry 'HEAD@{2}'",
            correct: true,
            explanation:
              'HEAD@{2} is the entry just below your reset line, so it names the tip from before the reset, and a branch there keeps it reachable without moving your current branch.',
          },
          {
            id: 'b',
            label: "git branch rescue/retry 'HEAD@{1}'",
            correct: false,
            explanation:
              'The ID on each reflog line is the commit HEAD pointed to after that move, so HEAD@{1} is where your reset left the branch, not the tip from before it.',
          },
          {
            id: 'c',
            label: "git branch rescue/retry 'HEAD@{0}'",
            correct: false,
            explanation:
              'HEAD@{0} is the new commit you made after the reset, on top of where the reset left the branch, so a branch there leaves out your two lost commits.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REFLOG.anchor,
    parentSectionTitle: SECTION_REFLOG.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_BRANCH, GIT_CHERRY_PICK, GIT_CONFIG_CORE, GIT_CONFIG_GC, GIT_GC, GIT_LOG, GIT_PRETTY_OPTIONS, GIT_REFLOG, GIT_RESET, GIT_REVISIONS, GIT_REV_LIST_OPTIONS, GIT_SOURCE_CHECKOUT, GIT_SOURCE_COMMIT, GIT_SOURCE_RESET, GIT_SOURCE_SEQUENCER],
  },
  {
    id: 'gdd-4-r1-revert-a-shared-merge',
    number: 3,
    title: 'Undo a Merge Others Already Have',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You need to undo a merge that is already on a shared branch your teammates have pulled and based work on. git reset changes which commit a branch points to, so it rewrites the branch’s history, and rewriting a branch that others have based work on forces them to fix their history by hand. git revert instead records a new commit that reverses the changes, so the original commit stays and the branch moves forward. A merge commit has more than one parent, so git revert -m with a parent number, counted from 1, names the mainline parent and reverses the change relative to that parent. When you run git merge topic, parent 1 of the new merge is the previous HEAD and parent 2 is the tip of the merged branch, and git log --oneline -1 on the merge’s ^1 and ^2 shows each one before you choose.',
    workedExample: {
      title: 'Check the parents, then revert',
      language: 'bash',
      code:
        "git log --oneline -1 '<merge>^1'   # parent 1: the previous tip of main\n" +
        "git log --oneline -1 '<merge>^2'   # parent 2: the tip of the merged branch\n" +
        'git revert -m 1 <merge>            # a new commit; main moves forward',
      takeaway:
        'Checking both parents shows which number names the previous tip of the shared branch, and the revert adds a commit instead of moving that branch back.',
    },
    checks: [
      {
        id: 'gdd-4-r1-revert-a-shared-merge-q1',
        prompt:
          'You ran git merge feature-probe on main, and teammates based work on main before you found that the merge brought in a broken change. The merge is still the newest commit on main, and your working tree is clean. git log --oneline -1 shows Add statefulset with one replica, the previous tip of main, for the merge’s ^1 and Add readiness probe for its ^2. Which command undoes the merge’s changes and keeps the merge and the commits before it in main’s history?',
        options: [
          {
            id: 'a',
            label: "git reset --hard 'HEAD^1'",
            correct: false,
            explanation:
              'A hard reset moves main back and so rewrites history your teammates have based work on, forcing them to fix their history by hand; a revert moves main forward instead.',
          },
          {
            id: 'b',
            label: 'git revert -m 1 HEAD',
            correct: true,
            explanation:
              'A revert adds a new commit instead of rewriting the main your teammates based work on, and -m 1 names the previous tip of main as the mainline that Git reverses the change relative to.',
          },
          {
            id: 'c',
            label: 'git revert -m 2 HEAD',
            correct: false,
            explanation:
              'The revert reverses the change relative to the parent you name; -m 2 names the feature-probe tip, while the merge’s changes to main are relative to parent 1, the previous tip of main.',
          },
        ],
      },
      {
        id: 'gdd-4-r1-revert-a-shared-merge-q2',
        variantOf: 'gdd-4-r1-revert-a-shared-merge-q1',
        prompt:
          'You ran git merge hotfix on the shared branch release, which teammates have based work on, and it brought in a broken change. The merge’s ID is 4f2c9e1; two later commits on release changed none of the files the merge touched, and your working tree is clean. git log --oneline -1 shows Raise retry limit, the previous tip of release, for 4f2c9e1^1 and Patch timeout for 4f2c9e1^2. Which command undoes the merge’s changes and keeps the merge and both later commits in release’s history?',
        options: [
          {
            id: 'a',
            label: 'git revert -m 1 4f2c9e1',
            correct: true,
            explanation:
              'A revert adds a new commit instead of rewriting the release your teammates based work on, and -m 1 names the previous tip of release as the mainline that Git reverses the change relative to.',
          },
          {
            id: 'b',
            label: 'git revert -m 2 4f2c9e1',
            correct: false,
            explanation:
              'The revert reverses the change relative to the parent you name; -m 2 names the hotfix tip, while the merge’s changes to release are relative to parent 1, the previous tip of release.',
          },
          {
            id: 'c',
            label: 'git reset --hard 4f2c9e1^1',
            correct: false,
            explanation:
              'A hard reset moves release back past the merge and both later commits, so it rewrites history your teammates based work on and forces them to fix their history by hand.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REVERT.anchor,
    parentSectionTitle: SECTION_REVERT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_OVERVIEW, GIT_PRETTY_OPTIONS, GIT_REBASE, GIT_REVERT, GIT_REVISIONS, GIT_REV_LIST_OPTIONS, PRO_GIT_ADVANCED_MERGING],
  },
  {
    id: 'gdd-4-r1-where-a-restore-writes',
    number: 4,
    title: 'Where a File Restore Writes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have one file whose committed, staged and working versions differ, and you want one of them back without losing track of the others. git restore restores paths in the working tree from a source without moving your branch. Without options it copies from the index, and --source names another source, such as HEAD or another commit. With --staged, it restores the index, from HEAD by default. A restore without --staged writes only the working tree, so the index keeps what you staged, and a commit records the current contents of the index. By contrast, git checkout HEAD -- followed by a path replaces the file with the commit’s version and also adds it to the index.',
    workedExample: {
      title: 'One file, three versions',
      language: 'text',
      code:
        'Before each command: HEAD replicas: 1, index replicas: 2, working tree replicas: 3\n' +
        'git restore statefulset.yaml                index 2, working tree 2\n' +
        'git restore --source=HEAD statefulset.yaml  index 2, working tree 1\n' +
        'git restore --staged statefulset.yaml       index 1, working tree 3\n' +
        'git checkout HEAD -- statefulset.yaml       index 1, working tree 1',
      takeaway:
        'Both restores without --staged leave the staged replicas: 2 in the index, while --staged and the checkout form change what the index holds.',
    },
    checks: [
      {
        id: 'gdd-4-r1-where-a-restore-writes-q1',
        prompt:
          'In statefulset.yaml, HEAD has replicas: 1, the index has a staged replicas: 2, and the working tree has replicas: 3. You run git restore --source=HEAD statefulset.yaml and then git commit. Which replica count does the new commit record?',
        options: [
          {
            id: 'a',
            label: 'replicas: 1',
            correct: false,
            explanation:
              'Restoring from HEAD without --staged writes only your working tree, so your file says replicas: 1, but the commit records the index, which still holds replicas: 2.',
          },
          {
            id: 'b',
            label: 'replicas: 2',
            correct: true,
            explanation:
              'The restore wrote only your working tree, so the index still holds your staged replicas: 2, and a commit records the current contents of the index.',
          },
          {
            id: 'c',
            label: 'replicas: 3',
            correct: false,
            explanation:
              'The restore replaced replicas: 3 in your working tree with replicas: 1, and the commit records the index, which still holds replicas: 2.',
          },
        ],
      },
      {
        id: 'gdd-4-r1-where-a-restore-writes-q2',
        variantOf: 'gdd-4-r1-where-a-restore-writes-q1',
        prompt:
          'Commit 7c41d2e deleted dashboard.json, so neither your index nor your working tree has it now, while that commit’s first parent, 7c41d2e^, still has the file. You have also staged an edit to app.yaml. You run git restore --source=7c41d2e^ dashboard.json and then git commit. What does the new commit record?',
        options: [
          {
            id: 'a',
            label: 'The app.yaml edit and dashboard.json',
            correct: false,
            explanation:
              'Without --staged, git restore leaves your index as it was, so dashboard.json is not staged; it is the git checkout form with a commit and -- that also adds a file to the index.',
          },
          {
            id: 'b',
            label: 'The app.yaml edit but not dashboard.json',
            correct: true,
            explanation:
              'The restore wrote only your working tree, so dashboard.json is not staged, and a commit records the current contents of the index, which holds your app.yaml edit.',
          },
          {
            id: 'c',
            label: 'dashboard.json but not the app.yaml edit',
            correct: false,
            explanation:
              'The restore leaves your index as it was, so your staged app.yaml edit goes into the commit, while dashboard.json, written only to your working tree, does not.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RESTORE.anchor,
    parentSectionTitle: SECTION_RESTORE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_ADD, GIT_CHECKOUT, GIT_COMMIT, GIT_DIFF_OPTIONS, GIT_LOG, GIT_RESTORE, GIT_REVISIONS, GIT_STATUS],
  },
  {
    id: 'gdd-4-r1-pick-in-dependency-order',
    number: 5,
    title: 'Bring a Change to Main',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need some commits from another branch on your current branch, and one of them builds on another. git cherry-pick applies the change an existing commit introduces, relative to its parent, and records a new commit on the current branch. A later commit can modify a file that only an earlier commit adds, so you apply each commit after the commits it builds on. git log --oneline --topo-order --reverse target..source lists the source branch’s commits that the target lacks, with no commit shown before its parents.',
    workedExample: {
      title: 'Two commits for main, oldest first',
      language: 'text',
      code:
        'feature-scaling commits that main lacks, oldest first:\n' +
        '  Add HPA manifest        adds hpa.yaml\n' +
        '  Set HPA CPU threshold   changes hpa.yaml\n' +
        'On main: cherry-pick Add HPA manifest, then Set HPA CPU threshold',
      takeaway:
        'The threshold commit changes a file that the manifest commit adds, so the manifest commit goes first, and each pick records a new commit on main.',
    },
    checks: [
      {
        id: 'gdd-4-r1-pick-in-dependency-order-q1',
        prompt:
          'Your branch feature-scaling has two commits that main lacks: first Add HPA manifest, which adds hpa.yaml and changes no other file, and then Set HPA CPU threshold, which changes that file and no other. main has no hpa.yaml, and your working tree is clean. You want the CPU threshold setting on main. What do you cherry-pick onto main?',
        options: [
          {
            id: 'a',
            label: 'The threshold commit first, then the manifest commit',
            correct: false,
            explanation:
              'Your threshold commit changes hpa.yaml, which your main lacks until you apply the manifest commit, so picking it first puts it before the commit it builds on.',
          },
          {
            id: 'b',
            label: 'The threshold commit without the manifest commit',
            correct: false,
            explanation:
              'Cherry-pick applies the change your threshold commit introduces relative to its parent, and that change modifies a file that only the manifest commit adds, so picking it alone leaves out the commit it builds on.',
          },
          {
            id: 'c',
            label: 'The manifest commit first, then the threshold commit',
            correct: true,
            explanation:
              'The threshold commit changes a file that the manifest commit adds, so you apply the manifest commit first, and each pick records a new commit on main.',
          },
        ],
      },
      {
        id: 'gdd-4-r1-pick-in-dependency-order-q2',
        variantOf: 'gdd-4-r1-pick-in-dependency-order-q1',
        prompt:
          'Your feature branch has five commits. The third fixes a memory leak that main needs now by changing cache.go and no other file, and cache.go is a file that only the second commit adds; the second commit makes no other change. The other commits are unfinished, main has no cache.go, and your working tree is clean. What do you cherry-pick onto main?',
        options: [
          {
            id: 'a',
            label: 'The second commit first, then the leak fix',
            correct: true,
            explanation:
              'The leak fix changes a file that only the second commit adds, so you apply the second commit first, and the unfinished commits stay off main.',
          },
          {
            id: 'b',
            label: 'The leak fix without the second commit',
            correct: false,
            explanation:
              'Cherry-pick applies the change your leak fix introduces relative to its parent, and that change modifies a file that only the second commit adds, so picking it alone leaves out the commit it builds on.',
          },
          {
            id: 'c',
            label: 'The leak fix first, then the second commit',
            correct: false,
            explanation:
              'Your leak fix changes cache.go, which your main lacks until you apply the second commit, so picking it first puts it before the commit it builds on.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CHERRY_PICK.anchor,
    parentSectionTitle: SECTION_CHERRY_PICK.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CHERRY_PICK, GIT_LOG, GIT_PRETTY_FORMATS, GIT_PRETTY_OPTIONS, GIT_REVISIONS, GIT_REV_LIST_OPTIONS, GIT_SWITCH, PRO_GIT_OBJECTS],
  },
];

export const GIT_DEEP_DIVE_UNDO_RECOVERY_PACK: DailyPack = {
  id: 'git-deep-dive-undo-recovery',
  title: 'Undo and Recovery',
  subtitle: 'Practice undoing changes and recovering work in Git.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 4: The Safety Net — Undo and Recovery',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
