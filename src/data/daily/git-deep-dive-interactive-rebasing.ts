/**
 * Daily Dojo pack for Git Deep Dive Module 3 (History as a Choice — Interactive Rebasing), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per lesson outcome, in
 * lesson order. Unit ids are new: no unit id of the withdrawn pack is reused. Every idea, example,
 * correct option and explanation rests on SUPPORTED claims of the accepted Interactive Rebasing claim
 * set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-3-interactive-rebasing/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_WHY = {
  anchor: 'why-this-module-matters',
  title: 'Why This Module Matters',
};
const SECTION_PLAN = {
  anchor: 'build-a-replay-plan',
  title: 'Build a Replay Plan',
};
const SECTION_EDIT_STOP = {
  anchor: 'amend-or-split-at-an-edit-stop',
  title: 'Amend or split at an edit stop',
};
const SECTION_STOPPED = {
  anchor: 'work-through-a-stopped-replay',
  title: 'Work Through a Stopped Replay',
};
const SECTION_SENSITIVE = {
  anchor: 'treat-sensitive-values-as-an-exposure-problem',
  title: 'Treat Sensitive Values as an Exposure Problem',
};
const SECTION_TRANSPLANT = {
  anchor: 'transplant-a-dependent-branch',
  title: 'Transplant a Dependent Branch',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const BOOK_OBJECTS = {
  title: 'Pro Git: Git Objects',
  url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects',
};
const GIT_REBASE = { title: 'Git 2.56.1 documentation: git-rebase', url: `${GIT_SOURCE}/Documentation/git-rebase.adoc` };
const GIT_MERGE = { title: 'Git 2.56.1 documentation: git-merge', url: `${GIT_SOURCE}/Documentation/git-merge.adoc` };
const GIT_PUSH = { title: 'Git 2.56.1 documentation: git-push', url: `${GIT_SOURCE}/Documentation/git-push.adoc` };
const GIT_REVISIONS = {
  title: 'Git 2.56.1 documentation: gitrevisions',
  url: `${GIT_SOURCE}/Documentation/revisions.adoc`,
};
const GIT_REBASE_TESTS = {
  title: 'Git 2.56.1 source: interactive rebase tests',
  url: `${GIT_SOURCE}/t/t3404-rebase-interactive.sh`,
};
const GIT_CONFIG_REBASE = {
  title: 'Git 2.56.1 documentation: rebase configuration',
  url: `${GIT_SOURCE}/Documentation/config/rebase.adoc`,
};
const GIT_COMMIT = { title: 'Git 2.56.1 documentation: git-commit', url: `${GIT_SOURCE}/Documentation/git-commit.adoc` };
const GIT_RESET = { title: 'Git 2.56.1 documentation: git-reset', url: `${GIT_SOURCE}/Documentation/git-reset.adoc` };
const GIT_STATUS = { title: 'Git 2.56.1 documentation: git-status', url: `${GIT_SOURCE}/Documentation/git-status.adoc` };
const GIT_ADD = { title: 'Git 2.56.1 documentation: git-add', url: `${GIT_SOURCE}/Documentation/git-add.adoc` };
const GIT_WT_STATUS = { title: 'Git 2.56.1 source: status output', url: `${GIT_SOURCE}/wt-status.c` };
const GIT_SEQUENCER = { title: 'Git 2.56.1 source: sequencer', url: `${GIT_SOURCE}/sequencer.c` };
const GIT_REFLOG = { title: 'Git 2.56.1 documentation: git-reflog', url: `${GIT_SOURCE}/Documentation/git-reflog.adoc` };
const GIT_LOG = { title: 'Git 2.56.1 documentation: git-log', url: `${GIT_SOURCE}/Documentation/git-log.adoc` };
const GITHUB_SENSITIVE_DATA = {
  title: 'GitHub Docs: Removing sensitive data from a repository',
  url: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository',
};
const GITHUB_MERGE_METHODS = {
  title: 'GitHub Docs: About merge methods on GitHub',
  url: 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-3-r1-rewrite-what-nobody-depends-on',
    number: 1,
    title: 'Rewrite What Nobody Depends On',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want to tidy your branch before review and need to know what a rewrite does to its commits. A commit identifies a snapshot, its parent or parents, and metadata that includes its message. Editing a message creates a new commit identity, and replayed descendants get new parent identities, so each later commit changes too. That is how interactive rebase can make a review easier and also disrupt somebody who depends on the old commits. So you rewrite unpublished commits while they are yours to change. If a colleague, build or release depends on their identities, a merge is the preferred way to bring in upstream changes, and any rewrite needs agreement first. A push with --force-with-lease does not move anyone else’s local work to the new history.',
    workedExample: {
      title: 'One reworded message, five new IDs',
      language: 'text',
      code:
        'Before   C1 -- C2 -- C3 -- C4 -- C5     five unpublished commits\n' +
        'You reword the message of C1\n' +
        'After    N1 -- N2 -- N3 -- N4 -- N5     five new commit IDs',
      takeaway:
        'C1’s message was the one change, yet all five commits got new IDs, because each later commit names a parent whose identity changed.',
    },
    checks: [
      {
        id: 'gdd-3-r1-rewrite-what-nobody-depends-on-q1',
        prompt:
          'Your branch has five unpublished commits in a line, and you reword the message of the oldest one. Which commit IDs change?',
        options: [
          {
            id: 'a',
            label: 'One: the reworded commit whose message you edited.',
            correct: false,
            explanation:
              'Your edited message gives that commit a new identity, and its child now names a different parent, so the change does not stop at one commit.',
          },
          {
            id: 'b',
            label: 'Two: the reworded commit and its direct child.',
            correct: false,
            explanation:
              'The child names a new parent, and each later replayed commit inherits that change through its own parent, so your change reaches past the child.',
          },
          {
            id: 'c',
            label: 'All of them: that commit and each later one.',
            correct: true,
            explanation:
              'Your reworded commit has a new message, its immediate child names a different parent, and each later replayed commit inherits that change through its own parent.',
          },
        ],
      },
      {
        id: 'gdd-3-r1-rewrite-what-nobody-depends-on-q2',
        prompt:
          'A teammate has continued work from the tip of your feature branch, and the branch now needs the newest changes from main. Nobody has agreed to a rewrite. How do you bring the changes in?',
        options: [
          {
            id: 'a',
            label: 'Rebase the branch onto main and push it.',
            correct: false,
            explanation:
              'A rebase gives your commits new identities while your teammate’s work still starts from the old ones, so a merge is the preferred way to bring main in.',
          },
          {
            id: 'b',
            label: 'Merge main into the branch they build on.',
            correct: true,
            explanation:
              'A merge brings in main and preserves the commits your teammate started from.',
          },
          {
            id: 'c',
            label: 'Rebase the branch onto main, push with a lease.',
            correct: false,
            explanation:
              'A lease does not move your teammate’s local work to the new history; their work still depends on the old commits.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WHY.anchor,
    parentSectionTitle: SECTION_WHY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BOOK_OBJECTS, GIT_REBASE, GIT_MERGE, GIT_PUSH],
  },
  {
    id: 'gdd-3-r1-read-the-replay-plan',
    number: 2,
    title: 'Read a Replay Plan Before It Runs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You open an interactive rebase on your feature branch and want the replay to produce the commits you meant. git rebase -i main opens an instruction list for the selected commits; on a linear branch Git lists them oldest first and processes the lines from the top. pick applies a commit, and reword applies it and opens its message for editing. fixup folds the change into the previous result and discards this commit’s message, while squash folds it in and opens the combined message for editing. drop omits the commit; deleting its line also omits it under the default missing-commit check, so an explicit drop keeps your decision visible. To keep a deployment and its later label fix together, you put the fix directly after the deployment and mark it as a fixup.',
    workedExample: {
      title: 'A three-line plan',
      language: 'text',
      code:
        'reword a1b2c3d Add deployment settings\n' +
        'fixup  b2c3d4e Fix deployment label\n' +
        'drop   c3d4e5f Add debug notes',
      takeaway:
        'This plan leaves one commit with the corrected label and your new message, and the debug notes are left out on purpose.',
    },
    checks: [
      {
        id: 'gdd-3-r1-read-the-replay-plan-q1',
        prompt:
          'Your plan has three lines: reword the commit that adds deployment settings, fixup the commit that fixes the deployment label, and drop the commit that adds debug notes. What does the replay leave you with?',
        options: [
          {
            id: 'a',
            label: 'Two commits: the settings, then the label fix on its own.',
            correct: false,
            explanation:
              'A fixup line does not keep its own commit: it folds the change into the previous result, so your label fix joins the settings commit.',
          },
          {
            id: 'b',
            label: 'One commit with the fixed label and your new message.',
            correct: true,
            explanation:
              'The fixup folds your label fix into the reworded settings commit, the drop leaves the notes out, and the reword gives the result your new message.',
          },
          {
            id: 'c',
            label: 'One commit with the fixed label and the fix’s message.',
            correct: false,
            explanation:
              'A plain fixup discards the folded commit’s message, and your reword line sets the message of the result, so the fix’s message is gone.',
          },
        ],
      },
      {
        id: 'gdd-3-r1-read-the-replay-plan-q2',
        prompt:
          'In a plan that folds a label fix into a deployment commit, the label fix’s message explains why clients rely on the label. You change its line from fixup to squash. What changes?',
        options: [
          {
            id: 'a',
            label: 'The folded patch changes, since squash keeps more of it.',
            correct: false,
            explanation:
              'The folded patch is the same with either action. What differs is how Git handles the label fix’s message for you.',
          },
          {
            id: 'b',
            label: 'The fix’s message is still dropped, as with fixup.',
            correct: false,
            explanation:
              'Plain fixup discards that message, but squash opens the combined message for you to edit, with the fix’s message in it.',
          },
          {
            id: 'c',
            label: 'The combined message opens, so you can keep the reason.',
            correct: true,
            explanation:
              'Squash folds the same patch but opens the combined message for editing, so you can keep the explanation that plain fixup would drop.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PLAN.anchor,
    parentSectionTitle: SECTION_PLAN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_REBASE, GIT_REVISIONS, GIT_REBASE_TESTS, GIT_CONFIG_REBASE],
  },
  {
    id: 'gdd-3-r1-split-at-an-edit-stop',
    number: 3,
    title: 'Split a Commit at an Edit Stop',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'One of your commits mixes two changes, and you want to split it during an interactive rebase. Marking its line edit makes Git apply that commit and stop with a detached HEAD at it. For one corrected commit, you stage the corrections and run git commit --amend. To split it, git reset HEAD~1 uses the default mixed reset: it rewinds HEAD and resets the index to the parent while leaving the files in the working tree. Files the paused commit added become untracked, and git status lists them. You then stage and commit one logical change at a time and run git rebase --continue. New commits made without that reset are appended after the original commit instead of replacing it.',
    workedExample: {
      title: 'Two files, two replacement commits',
      language: 'text',
      code:
        'Edit stop at the commit that added api.yaml and api-notes.md\n' +
        'git reset HEAD~1    HEAD and index back at the parent\n' +
        'git status          api.yaml and api-notes.md are untracked\n' +
        'Commit api.yaml, then api-notes.md, then git rebase --continue',
      takeaway:
        'After the mixed reset both files are still on disk as untracked files, so you can commit them one at a time as two replacement commits.',
    },
    checks: [
      {
        id: 'gdd-3-r1-split-at-an-edit-stop-q1',
        prompt:
          'At an edit stop, you want to split the paused commit into two. Without resetting first, you edit files and make two new commits, then continue. What history do you get?',
        options: [
          {
            id: 'a',
            label: 'Your two new commits, in place of the original one.',
            correct: false,
            explanation:
              'Replacing the original needs the reset to its parent first, so you restage both parts as replacements. Without it, the paused commit stays.',
          },
          {
            id: 'b',
            label: 'The paused commit, amended to hold both new parts.',
            correct: false,
            explanation:
              'Amending is how you correct one commit, with git commit --amend. You made new commits instead, so they come after the paused one.',
          },
          {
            id: 'c',
            label: 'The original commit, then your two new commits.',
            correct: true,
            explanation:
              'Commits you make at the edit stop without the reset are appended after the original commit, so you get the original commit plus your new ones.',
          },
        ],
      },
      {
        id: 'gdd-3-r1-split-at-an-edit-stop-q2',
        prompt:
          'At an edit stop, you run git reset HEAD~1 to split the paused commit, which had added a new file. Where is that file now?',
        options: [
          {
            id: 'a',
            label: 'In the working tree, listed as untracked.',
            correct: true,
            explanation:
              'A mixed reset updates the index to match the parent and leaves your working tree alone, so the file stays on disk and git status lists it as untracked.',
          },
          {
            id: 'b',
            label: 'Still staged in the index, ready to commit.',
            correct: false,
            explanation:
              'The mixed reset resets the index to the parent, which lacks the file, so you have to stage it again for a replacement commit.',
          },
          {
            id: 'c',
            label: 'Removed from disk along with the commit.',
            correct: false,
            explanation:
              'A mixed reset leaves your working tree alone, so the file stays on disk while HEAD and the index move back to the parent.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_EDIT_STOP.anchor,
    parentSectionTitle: SECTION_EDIT_STOP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_REBASE, GIT_COMMIT, GIT_RESET, GIT_STATUS, GIT_ADD],
  },
  {
    id: 'gdd-3-r1-decide-at-each-stop',
    number: 4,
    title: 'Decide What to Do at Each Stop',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your rebase stops partway through, and you need to decide what to do at this stop. A rebase applies commits in sequence and can stop more than once, and git status shows you the current stop. For a conflict, you resolve the file for the commit being applied, stage it with git add and run git rebase --continue; Git uses that resolved index for this step. The next commit can touch the same lines and conflict again. When the current patch is redundant and you checked its contents, git rebase --skip continues without it. When the remaining plan needs a change, git rebase --edit-todo opens it without altering commits already replayed. When the branch or range is wrong, or you no longer trust the plan, git rebase --abort stops the operation and restores the starting branch or HEAD, and you confirm the branch and range before you retry.',
    workedExample: {
      title: 'Four situations at a stop',
      language: 'text',
      code:
        'Needed patch, clear result      resolve, git add, git rebase --continue\n' +
        'Redundant patch, checked        git rebase --skip\n' +
        'Remaining plan needs a change   git rebase --edit-todo\n' +
        'Wrong branch or range           git rebase --abort',
      takeaway:
        'Each situation at a stop has its own command, and --abort takes you back to the branch or HEAD you started from.',
    },
    checks: [
      {
        id: 'gdd-3-r1-decide-at-each-stop-q1',
        prompt:
          'During a rebase you resolved a conflict, staged the file and continued. The next replay step stops with a conflict in the same file. Why?',
        options: [
          {
            id: 'a',
            label: 'Git lost what you resolved and applies that commit again.',
            correct: false,
            explanation:
              'Git used your staged resolution for the step you resolved. The new stop belongs to the next commit in the sequence.',
          },
          {
            id: 'b',
            label: 'The next commit changes the lines you resolved, differently.',
            correct: true,
            explanation:
              'The next commit is replayed onto the result of your completed steps, so it can conflict where it changes the same lines in a different way.',
          },
          {
            id: 'c',
            label: 'The next step means the plan is broken and needs an abort.',
            correct: false,
            explanation:
              'Git pauses again so you can resolve and stage the file before continuing; a later conflict is part of the replay.',
          },
        ],
      },
      {
        id: 'gdd-3-r1-decide-at-each-stop-q2',
        prompt:
          'A rebase is still replaying when you notice it is running on the wrong private branch. What do you do?',
        options: [
          {
            id: 'a',
            label: 'git rebase --skip, to leave this patch off the branch',
            correct: false,
            explanation:
              'Skipping fits a redundant patch you have checked. It continues the replay on the wrong branch instead of stopping it.',
          },
          {
            id: 'b',
            label: 'git rebase --edit-todo, to change the remaining plan',
            correct: false,
            explanation:
              'Editing the plan changes the pending actions, but your replay keeps going on the wrong branch.',
          },
          {
            id: 'c',
            label: 'git rebase --abort, then check the branch and range',
            correct: true,
            explanation:
              'Aborting stops the operation and restores your starting branch, and checking the current branch, graph and range comes before you retry.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STOPPED.anchor,
    parentSectionTitle: SECTION_STOPPED.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_REBASE, GIT_WT_STATUS, GIT_ADD, GIT_SEQUENCER, GIT_MERGE, GIT_REFLOG, GIT_LOG],
  },
  {
    id: 'gdd-3-r1-token-in-an-old-commit',
    number: 5,
    title: 'A Token in an Old Commit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You find that an older commit on your unpublished branch added a real API token, though a later commit removed it. A later deletion cleans the tip while the introducing commit still contains the value, and each surviving snapshot that still contains it remains readable by its commit ID. In a private branch, you can amend the introducing commit at an edit stop or fold the removal into the commit that added the value. Those Git steps address the branch history. Whether a copy of the token can still grant access is a separate question: for a real credential, you revoke or rotate it first and follow your security process. A branch rewrite can also leave the old objects in your local repository, reachable through another ref or an unexpired reflog.',
    workedExample: {
      title: 'A clean tip with a token underneath',
      language: 'text',
      code:
        'Commit 1   adds config.yaml with an API token    still readable by its ID\n' +
        'Commit 2   removes the token                     the tip looks clean\n' +
        'First      revoke or rotate the token\n' +
        'Then       fold commit 2 into commit 1, check each surviving snapshot',
      takeaway:
        'The clean tip hides a token that commit 1 still holds, so you deal with access first and with the branch history after that.',
    },
    checks: [
      {
        id: 'gdd-3-r1-token-in-an-old-commit-q1',
        prompt:
          'An older commit on your unpublished branch added a real API token, and a later commit removed it. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Revoke or rotate the token and follow your security process.',
            correct: true,
            explanation:
              'Rotating the token addresses whether a copy can still grant access, while the Git steps address your branch history and come after it.',
          },
          {
            id: 'b',
            label: 'Fold the removal into the commit that first added the token.',
            correct: false,
            explanation:
              'Folding fixes your branch history, but it does not stop a copied token from granting access. A real credential is revoked or rotated first.',
          },
          {
            id: 'c',
            label: 'Leave it, since the branch tip no longer has the token.',
            correct: false,
            explanation:
              'Your later deletion cleaned the tip, but the commit that introduced the token still contains it, readable by its commit ID.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SENSITIVE.anchor,
    parentSectionTitle: SECTION_SENSITIVE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BOOK_OBJECTS, GIT_REBASE, GITHUB_SENSITIVE_DATA, GIT_REFLOG],
  },
  {
    id: 'gdd-3-r1-move-off-a-squashed-base',
    number: 6,
    title: 'Move a Branch Off a Squash-Merged Base',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your API branch was built on a database branch that was then squash-merged into main, and you want just your API work on main. A squash merge adds the database changes to main as one new commit, so main has those changes without the old database commits as ancestors. An explicit old boundary excludes those old commits even though their original IDs are absent from main. git rebase --onto main old-base dependent takes three roles in order: the new base, the old upstream to exclude and the branch to move. It selects the commits after the old base and replays them on main. The old upstream is the parent of your first dependent commit in the original history; if the old base holds D1 then D2 and you use D1 as the boundary, D2 enters the range too.',
    workedExample: {
      title: 'Three roles, one moved commit',
      language: 'text',
      code:
        'old-base    D1 -- D2           squash-merged into main as S\n' +
        'dependent   D1 -- D2 -- P      P is your API commit\n' +
        'git rebase --onto main old-base dependent\n' +
        'Result      only P is replayed, on top of main',
      takeaway:
        'Naming old-base as the old upstream kept D1 and D2 out, so your dependent branch ends as P on top of main.',
    },
    checks: [
      {
        id: 'gdd-3-r1-move-off-a-squashed-base-q1',
        prompt:
          'Your branch dependent holds D1 and D2 from old-base, then your API commit P. old-base was squash-merged into main. Which command replays just P onto main?',
        options: [
          {
            id: 'a',
            label: 'git rebase main dependent, without --onto',
            correct: false,
            explanation:
              'Main lacks D1 and D2 as ancestors, so without an explicit old boundary they stay in your range along with P.',
          },
          {
            id: 'b',
            label: 'git rebase --onto main old-base dependent',
            correct: true,
            explanation:
              'Main is the new base, old-base is the old upstream to exclude and dependent is the branch to move, so your selected range is just P.',
          },
          {
            id: 'c',
            label: 'git rebase --onto old-base main dependent',
            correct: false,
            explanation:
              'The argument after --onto is the new base, so this order replays your branch onto old-base and uses main as the old upstream.',
          },
        ],
      },
      {
        id: 'gdd-3-r1-move-off-a-squashed-base-q2',
        prompt:
          'Your branch holds D1 and D2 from a base branch, then your commit P. The base was squash-merged into main as S, and its branch name is gone. Which commit is the old upstream for git rebase --onto?',
        options: [
          {
            id: 'a',
            label: 'D2, the parent of your first commit P',
            correct: true,
            explanation:
              'The old upstream is the parent of your first dependent commit in the original history; choosing it keeps D1 and D2 out of the replay.',
          },
          {
            id: 'b',
            label: 'D1, the first commit from the base',
            correct: false,
            explanation:
              'A boundary at D1 leaves D2 in the range after it, so your replay would carry part of the old base onto main.',
          },
          {
            id: 'c',
            label: 'S, the squash commit now on main',
            correct: false,
            explanation:
              'S holds the combined changes without D1 and D2 as ancestors, so it does not mark where your commits start.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_TRANSPLANT.anchor,
    parentSectionTitle: SECTION_TRANSPLANT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITHUB_MERGE_METHODS, GIT_REBASE, GIT_REVISIONS],
  },
];

export const GIT_DEEP_DIVE_INTERACTIVE_REBASING_PACK: DailyPack = {
  id: 'git-deep-dive-interactive-rebasing',
  title: 'Interactive Rebasing',
  subtitle: 'See what a rewrite changes, read a replay plan, split commits, handle stops and move dependent work.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 3: History as a Choice — Interactive Rebasing',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
