import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.6-git-basics/';
const LAB_ID = 'Deployment Handoff Repository';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const GIT_ADD = {
  title: 'Git documentation: git-add',
  url: 'https://git-scm.com/docs/git-add',
};
const GIT_STATUS = {
  title: 'Git documentation: git-status',
  url: 'https://git-scm.com/docs/git-status',
};
const GIT_COMMIT = {
  title: 'Git documentation: git-commit',
  url: 'https://git-scm.com/docs/git-commit',
};
const GIT_DIFF = {
  title: 'Git documentation: git-diff',
  url: 'https://git-scm.com/docs/git-diff',
};
const GITIGNORE = {
  title: 'Git documentation: gitignore',
  url: 'https://git-scm.com/docs/gitignore',
};
const GIT_RM = {
  title: 'Git documentation: git-rm',
  url: 'https://git-scm.com/docs/git-rm',
};
const GIT_FETCH = {
  title: 'Git documentation: git-fetch',
  url: 'https://git-scm.com/docs/git-fetch',
};
const GIT_LOG = {
  title: 'Git documentation: git-log',
  url: 'https://git-scm.com/docs/git-log',
};
const GIT_PUSH = {
  title: 'Git documentation: git-push',
  url: 'https://git-scm.com/docs/git-push',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-6-stage-one-change',
    number: 1,
    title: 'Stage One Change and Leave Another',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The staging area, also called the index, holds the version Git will use in the next commit. git add stages a file\'s current content. If you edit that file again, the later edit stays in the working tree until you stage it too. Because you choose what to stage, you can stage one file and leave another file\'s edits unstaged, then commit only the change you meant to save.',
    workedExample: {
      title: 'Commit the database fix, keep the debug lines on disk',
      language: 'text',
      code: 'Tracked edits, with no changes staged yet\n  db.py   database connection fix\n  api.py  temporary print statements\n\n$ git add db.py\n$ git commit -m "fix: correct database connection"\n\nThe commit holds the db.py fix.\napi.py keeps its print statements as unstaged edits.',
      takeaway:
        'Only db.py was staged, so only its fix went into the commit. The temporary edits in api.py remain unstaged in the working directory.',
    },
    checks: [
      {
        id: 'ztt-0-6-stage-one-change-q1',
        prompt: 'You stage namespace.yaml, then edit namespace.yaml again before committing. Which version does the next commit record?',
        options: [
          { id: 'a', label: 'The version you staged, without the later edit.', correct: true, explanation: 'git add staged the content the file had at that moment. The later edit stays in the working tree until you stage it too.' },
          { id: 'b', label: 'The latest version on disk, including the later edit.', correct: false, explanation: 'The commit uses what the index holds. The later edit is a working-tree change that has not been staged yet.' },
        ],
      },
    ],
    parentAnchor: 'how-git-thinks-about-your-files',
    parentSectionTitle: 'How Git Thinks About Your Files',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_ADD, GIT_STATUS, GIT_COMMIT],
  },
  {
    id: 'ztt-0-6-diff-before-and-after-staging',
    number: 2,
    title: 'Read the Diff Before and After Staging',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Plain git diff compares your working files with the index, so it shows unstaged changes. Right after you stage a file, its working copy matches the index and plain git diff prints nothing for it. To see the staged change, use git diff --staged. It compares the index with the last commit. The --cached option does the same thing.',
    workedExample: {
      title: 'Follow one label through both diffs',
      language: 'text',
      code: 'A tracked namespace.yaml gains two label lines.\n\n$ git diff\n  shows the two added label lines\n\n$ git add namespace.yaml\n$ git diff\n  prints nothing\n\n$ git diff --staged\n  shows the same two added label lines',
      takeaway:
        'Staging saved the edited file to the index. The working file now matches it. The staged diff still shows both added lines against the last commit.',
    },
    checks: [
      {
        id: 'ztt-0-6-diff-before-and-after-staging-q1',
        prompt: 'You staged a change and plain git diff now prints nothing. Which command shows what the next commit will record?',
        options: [
          { id: 'a', label: 'git diff --staged', correct: true, explanation: 'It compares the index with the last commit, which is exactly the content the next commit will record.' },
          { id: 'b', label: 'git diff, run again', correct: false, explanation: 'Plain git diff compares working files with the index. They match after staging, so it keeps printing nothing.' },
        ],
      },
    ],
    parentAnchor: 'build-commits-deliberately',
    parentSectionTitle: 'Build Commits Deliberately',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_DIFF, GIT_ADD],
  },
  {
    id: 'ztt-0-6-ignore-rules-and-tracked-files',
    number: 3,
    title: 'Predict What Git Ignores',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A .gitignore file holds patterns for untracked files you want Git to ignore. Git normally hides those matching untracked files from status. Matching files that are already tracked stay tracked. To stop tracking one while keeping your local copy, name it in git rm with --cached and commit the removal. Earlier commits still contain the file.',
    workedExample: {
      title: 'Predict which new files status will list',
      language: 'text',
      code: '.gitignore contains:\n  *.tfstate\n  secret-keys.yaml\n\nNew untracked files:\n  main.tfstate\n  secret-keys.yaml\n  secret-keys.txt\n\ngit status lists secret-keys.txt as untracked.',
      takeaway:
        'main.tfstate matches the wildcard and secret-keys.yaml matches the exact name, so both are ignored. secret-keys.txt matches no rule. The new .gitignore may also appear if it has not been staged or committed.',
    },
    checks: [
      {
        id: 'ztt-0-6-ignore-rules-and-tracked-files-q1',
        prompt: 'settings.env was committed last week. Today you add settings.env to .gitignore. What happens to it?',
        options: [
          { id: 'a', label: 'Git keeps tracking it until you run git rm --cached on it and commit the removal.', correct: true, explanation: 'Ignore rules apply to untracked files. A tracked match stays tracked, and the earlier commit still contains the file.' },
          { id: 'b', label: 'Git stops tracking it and removes it from earlier commits.', correct: false, explanation: 'An ignore rule does not untrack a tracked file, and untracking it later still leaves earlier commits intact.' },
        ],
      },
    ],
    parentAnchor: 'ignore-noise-and-protect-secrets',
    parentSectionTitle: 'Ignore Noise and Protect Secrets',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITIGNORE, GIT_RM, GIT_STATUS, GIT_COMMIT],
  },
  {
    id: 'ztt-0-6-compare-before-integrating',
    number: 4,
    title: 'Compare Both Histories Before You Integrate',
    estimatedMinutes: 5,
    reviewMinutes: 1,
    idea:
      'origin/main is a local remote-tracking ref. It records where the remote branch pointed when the ref was last updated. git fetch origin refreshes it without integrating it into your branch. Then git log HEAD..origin/main lists commits on the fetched side that your history lacks, and git log origin/main..HEAD lists your local-only commits. When each side has commits the other lacks, the histories have diverged.',
    workedExample: {
      title: 'Find out why a push was rejected',
      language: 'text',
      code: '$ git fetch origin\n$ git log --oneline HEAD..origin/main\n7c1d2e3 docs: add rollout note\n$ git log --oneline origin/main..HEAD\n4b5a6f7 chore: raise replica count\n\n(Commit IDs and subjects are illustrative.)',
      takeaway:
        'Each side has a commit the other lacks, so the histories have diverged. A normal push refuses to replace the shared branch while its tip holds the teammate\'s commit. Inspect both histories and choose how to integrate before retrying.',
    },
    checks: [
      {
        id: 'ztt-0-6-compare-before-integrating-q1',
        prompt: 'git push reports a non-fast-forward rejection. What should you do first?',
        options: [
          { id: 'a', label: 'Fetch, compare both histories, then choose how to integrate before retrying.', correct: true, explanation: 'The remote branch may have commits your branch lacks. Fetching and comparing shows them before you decide how to combine the work.' },
          { id: 'b', label: 'Force the push so the remote matches your branch.', correct: false, explanation: 'Forcing the update can remove a teammate\'s commit from the shared branch.' },
        ],
      },
    ],
    parentAnchor: 'work-with-remotes-without-losing-the-plot',
    parentSectionTitle: 'Work With Remotes Without Losing the Plot',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_FETCH, GIT_LOG, GIT_PUSH],
  },
];

export const ZTT_MODULE_0_6_PACK: DailyPack = {
  id: 'ztt-module-0.6',
  title: 'Git Basics',
  subtitle: 'Stage one change, read both diffs, ignore untracked noise and compare histories before integrating.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.6: Git Basics — Track Your Work',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
