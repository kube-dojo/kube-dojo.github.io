/**
 * Daily Dojo pack for Zero to Terminal Module 0.6 (Git Basics), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.6 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.6-git-basics/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_MODEL = { anchor: 'how-git-thinks-about-your-files', title: 'How Git Thinks About Your Files' };
const SECTION_COMMITS = { anchor: 'build-commits-deliberately', title: 'Build Commits Deliberately' };
const SECTION_REMOTES = {
  anchor: 'work-with-remotes-without-losing-the-plot',
  title: 'Work With Remotes Without Losing the Plot',
};
const SECTION_IGNORE = { anchor: 'ignore-noise-and-protect-secrets', title: 'Ignore Noise and Protect Secrets' };

const GIT_DOC = 'https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation';
const GIT_ADD = { title: 'Git documentation: git-add', url: `${GIT_DOC}/git-add.adoc` };
const GIT_STATUS = { title: 'Git documentation: git-status', url: `${GIT_DOC}/git-status.adoc` };
const GIT_DIFF = { title: 'Git documentation: git-diff', url: `${GIT_DOC}/git-diff.adoc` };
const GIT_PUSH = { title: 'Git documentation: git-push', url: `${GIT_DOC}/git-push.adoc` };
const GIT_GLOSSARY_CONTENT = { title: 'Git documentation: glossary', url: `${GIT_DOC}/glossary-content.adoc` };
const GITIGNORE = { title: 'Git documentation: gitignore', url: `${GIT_DOC}/gitignore.adoc` };
const PRO_GIT_WHAT_IS_GIT = {
  title: 'Pro Git: What is Git?',
  url: 'https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F',
};
const PRO_GIT_RECORDING = {
  title: 'Pro Git: Recording Changes to the Repository',
  url: 'https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository',
};
const GITHUB_SENSITIVE_DATA = {
  title: 'GitHub Docs: Removing sensitive data from a repository',
  url: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository',
};
const GITHUB_LARGE_FILES = {
  title: 'GitHub Docs: About large files on GitHub',
  url: 'https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-6-r2-stage-only-the-fix',
    number: 1,
    title: 'Commit the Fix, Keep the Debug Lines',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'While chasing a bug you often change more files than the fix needs, such as temporary debug lines. Git lets you choose what goes into the next commit. The working directory is your project folder on disk, where your editor writes. The staging area, also called the index, holds the version Git will use in the next commit. You can stage one file and leave another file’s edits unstaged, and git commit records only what is staged. So you stage the real fix with git add, commit it, and the debug lines stay in your working directory, untouched and out of the commit.',
    workedExample: {
      title: 'One fix, two files of debug lines',
      language: 'bash',
      code:
        '# db.py holds the fix; auth.py and api.py hold temporary debug lines\n' +
        'git add db.py\n' +
        'git commit -m "fix: database connection"\n' +
        'git status    # auth.py and api.py: changes not staged',
      takeaway:
        'Only db.py was staged, so only the fix went into the commit; the debug edits are still on disk as unstaged changes.',
    },
    checks: [
      {
        id: 'ztt-0-6-r2-stage-only-the-fix-q1',
        prompt:
          'You fixed a bug in parser.py and also added debug lines to main.py. Nothing was staged yet. You ran git add parser.py and then git commit. Where are the debug lines now?',
        options: [
          {
            id: 'a',
            label: 'In the commit, together with the fix in parser.py.',
            correct: false,
            explanation:
              'git commit without other arguments commits only staged changes. Only parser.py was staged, so the commit holds the fix alone.',
          },
          {
            id: 'b',
            label: 'Still on disk in main.py, outside the commit.',
            correct: true,
            explanation:
              'The staging area holds what the next commit records. With only parser.py staged, the commit holds the fix, and main.py keeps its edits in the working directory.',
          },
          {
            id: 'c',
            label: 'Gone, since Git discards unstaged edits on commit.',
            correct: false,
            explanation:
              'Committing leaves unstaged edits alone. They stay in the working directory, where you can keep, stage or remove them later.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MODEL.anchor,
    parentSectionTitle: SECTION_MODEL.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PRO_GIT_WHAT_IS_GIT, GIT_STATUS, GIT_ADD],
  },
  {
    id: 'ztt-0-6-r2-read-git-status',
    number: 2,
    title: 'Staging Takes a Snapshot of the File',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You stage a file, keep editing it, and then wonder which version your next commit will hold. git status reports, for each changed file, which state it is in, and its wording is exact. "Untracked" means the file is not in the index and not ignored. "Changes not staged" means the working file differs from its staged copy. "Changes to be committed" means the staged copy differs from the last commit. git add stages the file’s content as it is at that moment. If you edit the file again afterwards, that later edit stays in the working directory until you stage it too, so one file can appear in two sections at once.',
    workedExample: {
      title: 'Edit after staging',
      language: 'text',
      code:
        'git add config.yaml      # stages the file as it is now\n' +
        '(edit config.yaml again)\n' +
        'git status\n' +
        '  Changes to be committed:  modified: config.yaml\n' +
        '  Changes not staged:       modified: config.yaml',
      takeaway:
        'The staged copy holds the first edit and the working file holds the second, so git status lists the same file under both headings.',
    },
    checks: [
      {
        id: 'ztt-0-6-r2-read-git-status-q1',
        prompt:
          'You ran git add deploy.yaml, then edited deploy.yaml again. You want the next commit to hold the latest version. What do you run before git commit?',
        options: [
          {
            id: 'a',
            label: 'Nothing, since git add keeps following the file.',
            correct: false,
            explanation:
              'git add stages the content as it is at that moment; it does not follow later edits. The second edit stays unstaged until you add it again.',
          },
          {
            id: 'b',
            label: 'git status, which stages the edit it lists.',
            correct: false,
            explanation:
              'git status only reports which state each file is in; it stages nothing. git add is the command that stages content.',
          },
          {
            id: 'c',
            label: 'git add deploy.yaml again, to stage the new edit.',
            correct: true,
            explanation:
              'git add stages the file as it is at that moment, so the later edit stays in the working directory until you stage it. Running git add again stages the latest content.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_COMMITS.anchor,
    parentSectionTitle: SECTION_COMMITS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STATUS, GIT_ADD, PRO_GIT_RECORDING],
  },
  {
    id: 'ztt-0-6-r2-diff-and-staged-diff',
    number: 3,
    title: 'An Empty git diff Is Not an Empty Commit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Before you commit, you read the exact lines you changed, and there are two diffs for that. Plain git diff compares your working files with the staging area, so it shows the changes you have not staged yet. git diff --staged, which is the same as --cached, compares the staging area with the last commit, so it shows what the next commit will record. After you stage everything, plain git diff prints nothing, because the working files now match the staging area. That does not mean nothing will be committed; the staged diff is where your changes now show.',
    workedExample: {
      title: 'Where the change shows before and after staging',
      language: 'text',
      code:
        'edit namespace.yaml     git diff: +  labels:    git diff --staged: (nothing)\n' +
        'git add namespace.yaml  git diff: (nothing)     git diff --staged: +  labels:',
      takeaway:
        'Staging moved the change from one comparison to the other: before git add it was an unstaged change, after it the change is in what the next commit records.',
    },
    checks: [
      {
        id: 'ztt-0-6-r2-diff-and-staged-diff-q1',
        prompt:
          'git diff --staged prints nothing, while git diff shows your edit to service.yaml. If you run git commit now, what does it record from service.yaml?',
        options: [
          {
            id: 'a',
            label: 'Nothing yet: the edit is still unstaged.',
            correct: true,
            explanation:
              'git diff --staged compares the staging area with the last commit, and it shows nothing, so nothing is staged. The edit that git diff shows is unstaged, and git commit records only staged changes.',
          },
          {
            id: 'b',
            label: 'The edit, since git diff lists what will be committed.',
            correct: false,
            explanation:
              'Plain git diff compares the working files with the staging area, so it shows unstaged changes. What the next commit records is what git diff --staged shows.',
          },
          {
            id: 'c',
            label: 'The edit, since git commit saves edited files.',
            correct: false,
            explanation:
              'git commit without other arguments commits only staged changes. Stage the edit with git add first.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_COMMITS.anchor,
    parentSectionTitle: SECTION_COMMITS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_DIFF, GIT_ADD],
  },
  {
    id: 'ztt-0-6-r2-push-rejected',
    number: 4,
    title: 'When Your Push Is Rejected',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A teammate tells you they pushed to main while you were working on your own commit. A remote is another repository you push to and fetch from. origin/main is a local record of the remote branch as of your last fetch, not a live view of the server. When a teammate has pushed commits you do not have, a normal push refuses to replace the shared branch, so it is rejected. Forcing the push could remove your teammate’s commit from that branch. The safe order is: fetch, which updates origin/main without changing your branch, compare both histories, and only then choose how to combine them and push again.',
    workedExample: {
      title: 'Refresh origin/main before you compare',
      language: 'bash',
      code:
        '# a teammate pushed to main after your last fetch\n' +
        'git log --oneline HEAD..origin/main  # the new commits are missing: origin/main is old\n' +
        'git fetch origin                     # update origin/main\n' +
        'git log --oneline HEAD..origin/main  # now lists the teammate’s commits',
      takeaway:
        'Before the fetch, origin/main still showed the remote as it was at your last fetch; after it, you can see the commits your branch lacks before you decide how to integrate them.',
    },
    checks: [
      {
        id: 'ztt-0-6-r2-push-rejected-q1',
        prompt: 'Your git push is rejected because the remote branch has commits your branch lacks. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Force the push, since your local branch is the newest copy.',
            correct: false,
            explanation:
              'Forcing replaces the shared branch and can remove your teammate’s commit from it. The rejection is telling you the remote has work you do not.',
          },
          {
            id: 'b',
            label: 'Read origin/main, which shows the server as it is right now.',
            correct: false,
            explanation:
              'origin/main records the remote branch as of your last fetch, not a live view. Fetch first so it reflects what was pushed.',
          },
          {
            id: 'c',
            label: 'Fetch, compare both histories, then choose how to integrate.',
            correct: true,
            explanation:
              'Fetching updates your record of the remote without changing your branch. Comparing both sides shows what each has before you combine them and push again.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REMOTES.anchor,
    parentSectionTitle: SECTION_REMOTES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_GLOSSARY_CONTENT, GIT_PUSH],
  },
  {
    id: 'ztt-0-6-r2-ignore-after-commit',
    number: 5,
    title: '.gitignore Does Not Undo a Commit',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You add a file to .gitignore, yet git status keeps reporting your edits to it. Projects produce files that do not belong in history, such as logs, build output and local secret files. A .gitignore file at the repository root lists patterns for files Git should ignore, but only while they are untracked: a file that is already tracked stays tracked even if a pattern matches it. To stop tracking a file and keep your local copy, you run git rm --cached on it and commit that removal, and earlier commits still contain the file. If one of those commits held a real credential and was pushed, the fix is to revoke or rotate the credential with its provider, not just to ignore the file.',
    workedExample: {
      title: 'An ignore rule added too late',
      language: 'bash',
      code:
        '# debug.log was committed last week\n' +
        '# today you add the line debug.log to .gitignore\n' +
        'git status                 # debug.log edits still show: it is tracked\n' +
        'git rm --cached debug.log  # stop tracking, keep the local file\n' +
        'git commit -m "chore: stop tracking debug.log"',
      takeaway:
        'The ignore rule did nothing for the tracked file; git rm --cached stopped tracking it from now on, and last week’s commit still holds the old debug.log.',
    },
    checks: [
      {
        id: 'ztt-0-6-r2-ignore-after-commit-q1',
        prompt:
          'Last week you committed and pushed a file that holds a real credential. Today you add it to .gitignore, run git rm --cached on it and commit. What else must you do?',
        options: [
          {
            id: 'a',
            label: 'Nothing; the next commit removes it from history.',
            correct: false,
            explanation:
              'Untracking a file with git rm --cached and committing leaves earlier commits intact, so the credential is still in the history that was pushed.',
          },
          {
            id: 'b',
            label: 'Revoke or rotate the credential with its provider.',
            correct: true,
            explanation:
              'Earlier commits still contain the file, and they were pushed. Ignoring and untracking change no commit, so the credential itself has to be revoked or rotated with its provider.',
          },
          {
            id: 'c',
            label: 'Nothing; .gitignore keeps it off the remote now.',
            correct: false,
            explanation:
              'An ignore pattern applies only to untracked files and changes no commit. The pushed commits still hold the credential.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_IGNORE.anchor,
    parentSectionTitle: SECTION_IGNORE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITIGNORE, PRO_GIT_RECORDING, GITHUB_LARGE_FILES, GITHUB_SENSITIVE_DATA],
  },
];

export const ZTT_MODULE_0_6_PACK: DailyPack = {
  id: 'ztt-module-0.6',
  title: 'Git Basics',
  subtitle: 'Read what Git will save, commit one change at a time, and share work without losing anyone’s.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.6: Git Basics — Track Your Work',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
