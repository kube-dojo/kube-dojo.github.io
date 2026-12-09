import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-7-remotes-prs/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;
const GIT = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const GIT_ADD = { title: 'Git: git add', url: `${GIT}/Documentation/git-add.adoc` };
const GIT_CLONE = { title: 'Git: git clone', url: `${GIT}/Documentation/git-clone.adoc` };
const GIT_COMMIT = { title: 'Git: git commit', url: `${GIT}/Documentation/git-commit.adoc` };
const GIT_FETCH = { title: 'Git: git fetch', url: `${GIT}/Documentation/git-fetch.adoc` };
const GIT_LOG = { title: 'Git: git log', url: `${GIT}/Documentation/git-log.adoc` };
const GIT_LS_REMOTE = { title: 'Git: git ls-remote', url: `${GIT}/Documentation/git-ls-remote.adoc` };
const GIT_MERGE = { title: 'Git: git merge', url: `${GIT}/Documentation/git-merge.adoc` };
const GIT_MERGE_SOURCE = { title: 'Git source: merge command', url: `${GIT}/builtin/merge.c` };
const GIT_PRETTY = { title: 'Git: pretty-printing options', url: `${GIT}/Documentation/pretty-options.adoc` };
const GIT_PUSH = { title: 'Git: git push', url: `${GIT}/Documentation/git-push.adoc` };
const GIT_REMOTE = { title: 'Git: git remote', url: `${GIT}/Documentation/git-remote.adoc` };
const GIT_REMOTE_SOURCE = { title: 'Git source: remote refs', url: `${GIT}/remote.c` };
const GIT_REV_PARSE = { title: 'Git: git rev-parse', url: `${GIT}/Documentation/git-rev-parse.adoc` };
const GIT_REVERT = { title: 'Git: git revert', url: `${GIT}/Documentation/git-revert.adoc` };
const GIT_REVISIONS = { title: 'Git: revision ranges', url: `${GIT}/Documentation/revisions.adoc` };
const GIT_STATUS = { title: 'Git: git status', url: `${GIT}/Documentation/git-status.adoc` };
const GIT_SWITCH = { title: 'Git: git switch', url: `${GIT}/Documentation/git-switch.adoc` };
const GIT_TRANSPORT = { title: 'Git source: transport', url: `${GIT}/transport.c` };
const GLOSSARY = { title: 'Git: glossary', url: `${GIT}/Documentation/glossary-content.adoc` };
const MERGE_OPTIONS = { title: 'Git: merge options', url: `${GIT}/Documentation/merge-options.adoc` };
const PRO_GIT_REMOTE_BRANCHES = {
  title: 'Pro Git: Remote Branches',
  url: 'https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches',
};
const FORK_A_REPO = {
  title: 'GitHub: Fork a repository',
  url: 'https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo',
};
const SYNC_A_FORK = {
  title: 'GitHub: Syncing a fork',
  url: 'https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork',
};
const CONVENTIONAL_COMMITS = {
  title: 'Conventional Commits 1.0.0',
  url: 'https://www.conventionalcommits.org/en/v1.0.0/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-7-r1-read-a-branch-tip',
    number: 1,
    title: 'Read a Branch Tip',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You see git status report that your branch is up to date, and a teammate says they pushed after you fetched. Status compares your branch with its configured upstream. If that is origin/main, the comparison uses your remote-tracking ref, the tip your clone last recorded. You can read the stored commit with git rev-parse origin/main. When you need the commit currently on origin, git ls-remote origin refs/heads/main lists the server’s ref and commit without changing your stored ref. The two reads give you the information to tell whether origin has moved.',
    workedExample: {
      title: 'Two reads after a teammate pushes',
      language: 'text',
      code:
        'You fetch origin when its main points to A.\n' +
        'Your teammate pushes B to main on origin. Your clone has not fetched again.\n' +
        'git rev-parse origin/main                 reads A from your clone\n' +
        'git ls-remote origin refs/heads/main      lists B on origin\n' +
        'git rev-parse origin/main                 still reads A',
      takeaway:
        'You learn about B from the server while your stored ref still gives you A for comparison.',
    },
    checks: [
      {
        id: 'gdd-7-r1-read-a-branch-tip-q1',
        prompt:
          'You are on local main, which tracks origin/main, and git status says you are up to date. A teammate says they pushed to main on origin after you fetched. Which command gives you the commit that origin’s main points to when you ask?',
        options: [
          {
            id: 'a',
            label: 'git status --short --branch',
            correct: false,
            explanation:
              'Your status compares local main with the saved upstream ref. The report can stay the same after the server’s tip changes.',
          },
          {
            id: 'b',
            label: 'git ls-remote origin refs/heads/main',
            correct: true,
            explanation:
              'You ask origin for its main ref and get the commit origin reports at the time of the request.',
          },
          {
            id: 'c',
            label: 'git rev-parse origin/main',
            correct: false,
            explanation:
              'You read the tip your clone recorded under origin/main. A later push from another clone can move origin while your ref keeps the earlier value.',
          },
        ],
      },
      {
        id: 'gdd-7-r1-read-a-branch-tip-q2',
        variantOf: 'gdd-7-r1-read-a-branch-tip-q1',
        prompt:
          'You open a clone that has been offline while you were away. You switched to local main, which tracks origin/main. Without fetching, you run git ls-remote origin refs/heads/main and copy the commit ID it prints into a message. Which commit did you report?',
        options: [
          {
            id: 'a',
            label: 'The tip origin reports for main now',
            correct: true,
            explanation:
              'You queried origin directly, so the ID describes the remote branch when you ran the command. Your stored record can still hold an older tip.',
          },
          {
            id: 'b',
            label: 'The tip your clone saved for origin/main',
            correct: false,
            explanation:
              'You can read your stored tip with git rev-parse origin/main. The command you ran queries the remote ref and leaves that stored value in place.',
          },
          {
            id: 'c',
            label: 'The tip your local main currently holds',
            correct: false,
            explanation:
              'Your local main can keep a different commit. The ID in the listing came from origin, regardless of which branch you checked out.',
          },
        ],
      },
    ],
    parentAnchor: '1-remote-tracking-branches-are-a-local-record',
    parentSectionTitle: '1. Remote-Tracking Branches Are a Local Record',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      GIT_CLONE, GIT_COMMIT, GIT_FETCH, GIT_LS_REMOTE, GIT_REMOTE, GIT_REMOTE_SOURCE,
      GIT_REV_PARSE, GIT_STATUS, GIT_TRANSPORT, GLOSSARY, PRO_GIT_REMOTE_BRANCHES,
    ],
  },
  {
    id: 'gdd-7-r1-check-your-fork-history',
    number: 2,
    title: 'Check Your Fork’s History',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want the main branch on your fork to follow the project, and you notice work you may have committed on local main. Your clone can call the fork origin and the project upstream. After you fetch upstream, git merge --ff-only upstream/main can say “Already up to date” because the project tip is already in your local history. Your branch can still have commits beyond that tip. The range in git log --oneline upstream/main..main lists the commits local main has that upstream/main lacks. If you push local main to your fork and it accepts the update, that extra work goes with it.',
    workedExample: {
      title: 'A project tip inside a longer local history',
      language: 'text',
      code:
        'upstream/main after fetch: A -> B\n' +
        'your local main:           A -> B -> C (your deployment edit)\n' +
        'git merge --ff-only upstream/main: Already up to date.\n' +
        'git log --oneline upstream/main..main: one line for C\n' +
        'If your fork accepts a push of local main: its main points to C',
      takeaway:
        'You already have the project’s tip at B, so the merge reports success while your fork would receive C as well.',
    },
    checks: [
      {
        id: 'gdd-7-r1-check-your-fork-history-q1',
        prompt:
          'You want your fork’s main to match the project. Origin is your fork and upstream is the project. After fetching upstream, git merge --ff-only upstream/main says “Already up to date” on local main. You run git log --oneline upstream/main..main before pushing. Which commits does this view list?',
        options: [
          {
            id: 'a',
            label: 'Commits the project has that your local main lacks',
            correct: false,
            explanation:
              'You would read the range the other way around to find project commits your branch lacks. The right side here names local main.',
          },
          {
            id: 'b',
            label: 'Commits your local main shares with the project',
            correct: false,
            explanation:
              'The left side of your range excludes the commits that the project tip can reach, including history it shares with you.',
          },
          {
            id: 'c',
            label: 'Commits your local main has that the project lacks',
            correct: true,
            explanation:
              'You read the commits local main reaches after excluding the history of the fetched project tip. Those are the commits your fork could gain if you push local main.',
          },
        ],
      },
      {
        id: 'gdd-7-r1-check-your-fork-history-q2',
        variantOf: 'gdd-7-r1-check-your-fork-history-q1',
        prompt:
          'You are auditing which changes on your fork have reached the project. After git fetch upstream, you confirm that local main and your fork’s main point to the same commit. Then git log --oneline upstream/main..main lists a deployment edit commit. What does that line tell you about the commit?',
        options: [
          {
            id: 'a',
            label: 'Your fork and the fetched project both contain it.',
            correct: false,
            explanation:
              'The range leaves out your shared commits because the fetched project tip appears on the left. A line in this view represents a difference in history.',
          },
          {
            id: 'b',
            label: 'Your fork contains it and the fetched project lacks it.',
            correct: true,
            explanation:
              'Your local main and your fork’s main share a tip. The line shows an edit in that history that the fetched project tip does not reach.',
          },
          {
            id: 'c',
            label: 'Your fork lacks it and the fetched project contains it.',
            correct: false,
            explanation:
              'You would read commits unique to the project from the reversed range. Here the displayed edit comes from the history you pushed to the fork.',
          },
        ],
      },
    ],
    parentAnchor: '3-fork-and-pull-workflows',
    parentSectionTitle: '3. Fork-and-Pull Workflows',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      FORK_A_REPO, GIT_LOG, GIT_MERGE, GIT_MERGE_SOURCE, GIT_PRETTY, GIT_PUSH,
      GIT_REVISIONS, GIT_SWITCH, MERGE_OPTIONS, SYNC_A_FORK,
    ],
  },
  {
    id: 'gdd-7-r1-predict-a-review-push',
    number: 3,
    title: 'Predict a Review Branch Push',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have rewritten a review branch, and someone else can push while you are working. An ordinary push can refuse to replace the old history. A lease ties the replacement to a commit you expect the server to have. With --force-with-lease and no value, Git uses your remote-tracking tip, which another fetch can update. With --force-with-lease=<refname>:<expect>, Git compares the server’s named ref with the value you saved. If the values differ, your push does not update the remote ref. This gives you a chance to look at the new tip before making another decision.',
    workedExample: {
      title: 'A branch moves while you rewrite it',
      language: 'text',
      code:
        'You fetch topic, inspect tip A, and save A as expected.\n' +
        'You rewrite your branch to C. A teammate pushes B to topic on origin.\n' +
        'Your editor fetches: origin/topic now records B. expected remains A.\n' +
        'You push C with --force-with-lease=refs/heads/topic:$expected.\n' +
        'The server ref has B, and the lease expects A. Push refused. topic keeps B.',
      takeaway:
        'Your saved value remains the comparison point after the editor updates your remote-tracking ref.',
    },
    checks: [
      {
        id: 'gdd-7-r1-predict-a-review-push-q1',
        prompt:
          'You fetch origin, save and inspect the tip A of its topic branch, and rewrite your branch to C. A teammate then pushes B to topic on origin, and your editor fetches B into origin/topic. You push C with --force-with-lease=refs/heads/topic:A, where A stands for the saved commit ID. What happens to topic on origin?',
        options: [
          {
            id: 'a',
            label: 'It moves to C because your tracking tip shows B.',
            correct: false,
            explanation:
              'Your remote-tracking ref is the comparison point for a lease without a value. Here you named A, so the editor’s fetch changes no part of the comparison.',
          },
          {
            id: 'b',
            label: 'It stays at B because the remote tip differs from A.',
            correct: true,
            explanation:
              'Your lease compares A with B on origin. With different values, Git refuses the update and the teammate’s tip stays in place.',
          },
          {
            id: 'c',
            label: 'It moves to C because you explicitly named the remote ref.',
            correct: false,
            explanation:
              'Naming the ref tells Git which branch to compare. Git leaves the branch where it is when your expected value differs from its tip.',
          },
        ],
      },
      {
        id: 'gdd-7-r1-predict-a-review-push-q2',
        variantOf: 'gdd-7-r1-predict-a-review-push-q1',
        prompt:
          'Your fetch and inspection of a shared topic branch recorded tip B. You save B, then amend your branch to C. On origin, the maintainer moves topic back to an older commit A, and you do not fetch again. You push C with --force-with-lease=refs/heads/topic:B, where B stands for the saved commit ID. What happens to topic on origin?',
        options: [
          {
            id: 'a',
            label: 'It stays at A because the remote tip differs from B.',
            correct: true,
            explanation:
              'Your lease checks the current tip on origin, so moving back to A causes a mismatch just as moving forward to a different tip would.',
          },
          {
            id: 'b',
            label: 'It moves to C because your stored tip still matches B.',
            correct: false,
            explanation:
              'Your stored ref still agrees with your expectation. Git compares against the branch on origin, which now points to A.',
          },
          {
            id: 'c',
            label: 'It moves from A to C because origin moved backward.',
            correct: false,
            explanation:
              'The direction of the move does not determine your lease result. Git checks whether the server’s tip is the exact value you gave it.',
          },
        ],
      },
    ],
    parentAnchor: '4-replace-a-pushed-branch-with-a-lease',
    parentSectionTitle: '4. Replace a Pushed Branch With a Lease',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_PUSH, GIT_REMOTE_SOURCE, GIT_TRANSPORT],
  },
  {
    id: 'gdd-7-r1-stage-changes-for-review',
    number: 4,
    title: 'Stage Changes for Review',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want a reviewer to see one purpose in each commit, but two edits with different purposes landed in the same file. Staging by path groups files for a commit. Patch staging with git add -p gives you a smaller choice. Git shows a hunk, which is a group of changed lines, and asks whether you want that hunk in the index. Your y adds the displayed hunk to the staged changes and n leaves it unstaged. When the two edits appear as separate hunks, you can stage the edit for the current review and leave the other one in your files for the next commit.',
    workedExample: {
      title: 'A replica edit and an image edit in one file',
      language: 'text',
      code:
        'deployment.yaml has no staged edits.\n' +
        'git add -p deployment.yaml\n' +
        '  Hunk 1 changes replicas from 2 to 3. You answer y.\n' +
        '  Hunk 2 updates the image. You answer n.\n' +
        'Index: replica change. Working file: both edits.',
      takeaway:
        'You can review the replica change in its own commit because the image edit remains unstaged.',
    },
    checks: [
      {
        id: 'gdd-7-r1-stage-changes-for-review-q1',
        prompt:
          'You have no staged changes. In app.yaml, git add -p displays two separate hunks: a namespace edit and then an image edit. You answer y for the first hunk and n for the second. What is staged for your next commit?',
        options: [
          {
            id: 'a',
            label: 'The namespace hunk by itself',
            correct: true,
            explanation:
              'Your y stages the namespace hunk. The image edit stays in the working file because you answered n when Git displayed it.',
          },
          {
            id: 'b',
            label: 'The image hunk by itself',
            correct: false,
            explanation:
              'You answered n on the image hunk, leaving it unstaged. Git applies your answer to the hunk on screen.',
          },
          {
            id: 'c',
            label: 'The namespace and image hunks',
            correct: false,
            explanation:
              'You chose the first hunk in patch mode. Your n leaves the second edit in the working file, outside the staged changes.',
          },
        ],
      },
      {
        id: 'gdd-7-r1-stage-changes-for-review-q2',
        variantOf: 'gdd-7-r1-stage-changes-for-review-q1',
        prompt:
          'You are getting an image update ready for review in a commit of its own. In deployment.yaml, there are two unstaged edits and nothing staged. With git add -p, the first hunk changes a comment and the second hunk changes the image. Which answers give you the staged change for this commit and leave the comment in the working file for later?',
        options: [
          {
            id: 'a',
            label: 'Answer y, then y',
            correct: false,
            explanation:
              'You would stage both edits. The comment then joins the image update in the staged changes, so they would reach the reviewer together.',
          },
          {
            id: 'b',
            label: 'Answer y, then n',
            correct: false,
            explanation:
              'Your y selects the comment hunk, which came first. Your later n leaves the image hunk unstaged.',
          },
          {
            id: 'c',
            label: 'Answer n, then y',
            correct: true,
            explanation:
              'You leave the comment unstaged with n and select the image hunk with y. The working file still has your comment edit for later.',
          },
        ],
      },
    ],
    parentAnchor: '5-atomic-commits-and-reviewable-pull-requests',
    parentSectionTitle: '5. Atomic Commits and Reviewable Pull Requests',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_ADD, GIT_REVERT],
  },
  {
    id: 'gdd-7-r1-read-a-release-signal',
    number: 5,
    title: 'Read a Release Signal',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You review a commit before release and see that its type is fix even though users will lose access to part of the API. In Conventional Commits, an ordinary fix signals a patch release, and an ordinary feat signals a minor release. A breaking change signals a major release whatever the type. Your message can mark a breaking change with an exclamation mark before the title’s colon or with a BREAKING CHANGE footer. When you read the release signal, the type and the marker each tell you something about the change.',
    workedExample: {
      title: 'A fix with a breaking change marker',
      language: 'text',
      code:
        'fix(api): correct the response code       -> patch signal\n' +
        'fix(api)!: remove the v1 endpoint         -> major signal',
      takeaway:
        'The two titles have the same type. You get a different release signal when the title marks a breaking change.',
    },
    checks: [
      {
        id: 'gdd-7-r1-read-a-release-signal-q1',
        prompt:
          'Your project reads release signals from Conventional Commits. You review the new commit shown below. Which version change does its message signal?',
        code: 'fix(api)!: remove the v1 endpoint',
        options: [
          {
            id: 'a',
            label: 'A patch version change',
            correct: false,
            explanation:
              'You would read fix as a patch signal in an ordinary message of that type. Here the ! marks a breaking change.',
          },
          {
            id: 'b',
            label: 'A major version change',
            correct: true,
            explanation:
              'You have a breaking change marker before the colon. That sets the release signal even with a fix type.',
          },
          {
            id: 'c',
            label: 'A minor version change',
            correct: false,
            explanation:
              'Your minor signal normally comes from a feat. Here the ! marks a breaking change, so you get a major signal.',
          },
        ],
      },
      {
        id: 'gdd-7-r1-read-a-release-signal-q2',
        variantOf: 'gdd-7-r1-read-a-release-signal-q1',
        prompt:
          'You are checking a release preview for a project that follows Conventional Commits. The commit below is the one under review. Which version change does its message signal?',
        code: 'feat(api): add a new response format\n\nBREAKING CHANGE: the old response format is gone',
        options: [
          {
            id: 'a',
            label: 'A major change to the version',
            correct: true,
            explanation:
              'Your footer marks a breaking change. That makes the signal major even when the title uses feat.',
          },
          {
            id: 'b',
            label: 'A minor change to the version',
            correct: false,
            explanation:
              'You would get a minor signal from an ordinary feat. The footer on this commit marks a breaking change, so the type alone gives you an incomplete reading.',
          },
          {
            id: 'c',
            label: 'A patch change to the version',
            correct: false,
            explanation:
              'You would read an ordinary fix as a patch signal. This message marks a breaking change in the footer, which is a major signal.',
          },
        ],
      },
    ],
    parentAnchor: '6-conventional-and-signed-commits',
    parentSectionTitle: '6. Conventional and Signed Commits',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONVENTIONAL_COMMITS],
  },
];

export const GIT_DEEP_DIVE_REMOTES_PRS_PACK: DailyPack = {
  id: 'git-deep-dive-remotes-prs',
  title: 'Remotes and PRs',
  subtitle: 'Practice reading branch tips, syncing a fork, using a lease and preparing commits for review.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 7: Professional Collaboration — Remotes and PRs',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
