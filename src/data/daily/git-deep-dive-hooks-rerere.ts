import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-9-hooks-rerere/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;
const GIT = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const CORE = { title: 'Git: core configuration', url: `${GIT}/Documentation/config/core.adoc` };
const GIT_COMMIT = { title: 'Git: git commit', url: `${GIT}/Documentation/git-commit.adoc` };
const GIT_INIT = { title: 'Git: git init', url: `${GIT}/Documentation/git-init.adoc` };
const GIT_RERERE = { title: 'Git: git rerere', url: `${GIT}/Documentation/git-rerere.adoc` };
const GIT_SHOW = { title: 'Git: git show', url: `${GIT}/Documentation/git-show.adoc` };
const HOOKS = { title: 'Git: hooks', url: `${GIT}/Documentation/githooks.adoc` };
const RERERE_CONFIG = { title: 'Git: rerere configuration', url: `${GIT}/Documentation/config/rerere.adoc` };
const RERERE_SOURCE = { title: 'Git source: rerere', url: `${GIT}/rerere.c` };
const REVISIONS = { title: 'Git: revision syntax', url: `${GIT}/Documentation/revisions.adoc` };
const CONVENTIONAL_COMMITS = {
  title: 'Conventional Commits 1.0.0',
  url: 'https://www.conventionalcommits.org/en/v1.0.0/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-9-r1-read-staged-content',
    number: 1,
    title: 'Read What Will Be Committed',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You stage a file for a commit and keep editing it for a later change. Your pre-commit hook can examine the staged version with git show :path, where path is the file name. The colon selects the file contents stored in the index, the snapshot you have staged for the next commit. Later edits to the working file leave that snapshot unchanged until you stage them. If the hook finds a problem in what you staged, it can return a non-zero status to abort the commit.',
    workedExample: {
      title: 'An edit after staging',
      language: 'text',
      code:
        'You start with ready in clean.yaml and stage the file.\n' +
        'You change the working file to trial and leave that edit unstaged.\n' +
        'The hook reads git show :clean.yaml and gets ready.',
      takeaway:
        'Your hook sees ready because that was the version you put in the index before the trial edit.',
    },
    checks: [
      {
        id: 'gdd-9-r1-read-staged-content-q1',
        prompt:
          'You have draft in clean.yaml in your last commit. You change it to trial and stage the file, then change it to ready without staging it again. Your pre-commit hook reads git show :clean.yaml and fails if it finds trial. Git stops the operation on a failing hook status. What happens when you commit?',
        options: [
          {
            id: 'a',
            label: 'It aborts based on the index contents.',
            correct: true,
            explanation:
              'Your colon lookup selects the index entry. Its contents still say trial, so the hook returns a status that stops the commit.',
          },
          {
            id: 'b',
            label: 'It passes based on the working file.',
            correct: false,
            explanation:
              'You see ready in the working file. The colon lookup reads the snapshot you staged earlier, which still says trial.',
          },
          {
            id: 'c',
            label: 'It passes based on the previous snapshot.',
            correct: false,
            explanation:
              'Your last commit has draft, which would pass the check. The colon lookup selects the newer snapshot you staged, so the check sees trial.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-read-staged-content-q2',
        variantOf: 'gdd-9-r1-read-staged-content-q1',
        prompt:
          'You staged a version of clean.yaml different from both your last commit and the current working file. A teammate asks whether your pre-commit hook reads the copy they see in the editor. The hook uses git show :clean.yaml. What is the source of the contents it checks?',
        options: [
          {
            id: 'a',
            label: 'The current text on disk',
            correct: false,
            explanation:
              'You are looking at the working file in the editor. The colon lookup reads the separate copy you put in the index.',
          },
          {
            id: 'b',
            label: 'The previous saved commit',
            correct: false,
            explanation:
              'You would see that version in the previous commit. The colon lookup has no commit before it, so it reads your entry in the index.',
          },
          {
            id: 'c',
            label: 'The entry in the index',
            correct: true,
            explanation:
              'You get the staged snapshot from the colon lookup. The hook therefore sees the contents Git is about to commit for that path.',
          },
        ],
      },
    ],
    parentAnchor: 'part-2-a-pre-commit-hook-that-reads-the-index',
    parentSectionTitle: 'Part 2: A pre-commit hook that reads the index',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_COMMIT, GIT_SHOW, HOOKS, REVISIONS],
  },
  {
    id: 'gdd-9-r1-check-the-final-message',
    number: 2,
    title: 'Choose When to Check the Message',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want Git to refuse a commit when the first line of your finished message fails the repository’s rule. A commit-msg hook receives the path to your message file after the message is prepared and before Git creates the commit. It can read the message and abort the commit by returning a non-zero status. A pre-commit hook runs before Git obtains your proposed message. A post-commit hook runs after the commit exists, so its status comes too late to change the outcome.',
    workedExample: {
      title: 'A title fails the rule',
      language: 'text',
      code:
        'Your repository expects a first line with a type, a colon and a description.\n' +
        'You finish composing the message with WIP as the first line.\n' +
        'Git passes the message file path to commit-msg.\n' +
        'The hook reads WIP, returns 1 and Git aborts the commit.',
      takeaway:
        'You get the check on the message you composed while Git can still stop the commit.',
    },
    checks: [
      {
        id: 'gdd-9-r1-check-the-final-message-q1',
        prompt:
          'You want a script to read the first line after you finish writing a commit message and refuse the commit if the line fails your team’s format rule. Which hook can do both?',
        options: [
          {
            id: 'a',
            label: 'pre-commit',
            correct: false,
            explanation:
              'Your pre-commit hook can stop the commit, but it runs before Git obtains the proposed message. It does not get the finished message to check.',
          },
          {
            id: 'b',
            label: 'commit-msg',
            correct: true,
            explanation:
              'You get the message file path at this point, and Git still honors a failing status by aborting the commit.',
          },
          {
            id: 'c',
            label: 'post-commit',
            correct: false,
            explanation:
              'By the time your post-commit hook runs, the commit exists. Its exit status comes too late to influence that result.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-check-the-final-message-q2',
        variantOf: 'gdd-9-r1-check-the-final-message-q1',
        prompt:
          'You switch from writing messages in an editor to supplying them with git commit -m. The script you are moving needs Git to pass the completed message file path and abort if the first line fails its check. Where can the script keep doing that?',
        options: [
          {
            id: 'a',
            label: 'In post-commit',
            correct: false,
            explanation:
              'Your commit already exists when post-commit starts. A failure there comes after Git has made the commit.',
          },
          {
            id: 'b',
            label: 'In pre-commit',
            correct: false,
            explanation:
              'Your pre-commit hook runs before Git obtains the message and receives no message path. The earlier point is suitable for examining staged changes.',
          },
          {
            id: 'c',
            label: 'In commit-msg',
            correct: true,
            explanation:
              'You still receive the prepared message file with -m. The hook can read the first line and a failing status can prevent creation of the commit.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-check-the-first-line-of-the-message',
    parentSectionTitle: 'Part 3: Check the first line of the message',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONVENTIONAL_COMMITS, GIT_COMMIT, HOOKS],
  },
  {
    id: 'gdd-9-r1-read-a-replayed-resolution',
    number: 3,
    title: 'Read a Replayed Resolution',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You recognise the same conflict you resolved on an earlier merge. With rerere enabled, Git can record your resolution and reuse it on a later conflict. When the reuse succeeds and rerere.autoUpdate is unset, you get the resolved text in your worktree while the path remains unmerged in the index. The index stays in that state until you stage the resolution. That gives you a chance to see whether the earlier choice still makes sense for the change in front of you.',
    workedExample: {
      title: 'One resolution, two states',
      language: 'text',
      code:
        'You enable rerere and leave rerere.autoUpdate unset.\n' +
        'You resolve a merge conflict in app-config.yaml by keeping version: "2.0-beta", then stage and commit the resolution.\n' +
        'Another merge hits the same conflict. Rerere reuses the recorded resolution cleanly.\n' +
        'app-config.yaml reads version: "2.0-beta" in your worktree. The index still lists the path as unmerged.',
      takeaway:
        'You can read the reused text even while Git still has the conflict recorded in its index.',
    },
    checks: [
      {
        id: 'gdd-9-r1-read-a-replayed-resolution-q1',
        prompt:
          'You merge a branch with rerere enabled and rerere.autoUpdate unset. Git hits the same conflict you resolved before, then cleanly reuses the recorded resolution. Before you do anything else, where has Git applied the result?',
        options: [
          {
            id: 'a',
            label: 'To the working file, with the index unmerged',
            correct: true,
            explanation:
              'You see the reused text on disk. With autoUpdate at its default, the index keeps the conflict so you can inspect the result before staging it.',
          },
          {
            id: 'b',
            label: 'To the working file and to the index',
            correct: false,
            explanation:
              'You have a resolved file to read, but the default for autoUpdate leaves the index alone. Reuse by itself has not staged your resolution.',
          },
          {
            id: 'c',
            label: 'To the index, with the working file conflicted',
            correct: false,
            explanation:
              'You would see the replayed text in the opposite place. Rerere writes the working file, and the unset autoUpdate leaves your index unmerged.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-read-a-replayed-resolution-q2',
        variantOf: 'gdd-9-r1-read-a-replayed-resolution-q1',
        prompt:
          'Your rebase stops on a conflict with rerere enabled and rerere.autoUpdate unset. You confirm rerere has cleanly reused your previous resolution. You have not run git add since the replay. What state should your teammate expect to see for that path?',
        options: [
          {
            id: 'a',
            label: 'An unresolved file and a staged resolution',
            correct: false,
            explanation:
              'You can read the reused text in the file. Git writes it there and leaves your index unchanged with this setting.',
          },
          {
            id: 'b',
            label: 'A resolved file and an unmerged index entry',
            correct: true,
            explanation:
              'You get the reused text in the worktree during a rebase too. With autoUpdate unset, your index still holds the unmerged path.',
          },
          {
            id: 'c',
            label: 'A resolved file and a staged resolution',
            correct: false,
            explanation:
              'You get a resolved working file, but Git does not stage it with autoUpdate at the default. The index still reflects the conflict.',
          },
        ],
      },
    ],
    parentAnchor: 'part-6-rerere-records-one-resolution-and-can-replay-it',
    parentSectionTitle: 'Part 6: Rerere records one resolution and can replay it',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_RERERE, RERERE_CONFIG, RERERE_SOURCE],
  },
  {
    id: 'gdd-9-r1-share-a-hooks-directory',
    number: 4,
    title: 'One Directory for Your Hooks',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You maintain hooks for several repositories and want a change in one directory to reach them without copying files again. Setting core.hooksPath changes where Git looks for hook files in the repositories that see that setting. If those repositories point to the same directory, you can maintain the hook there and Git reads it there when the event happens. With the default $GIT_DIR/hooks, each repository looks in its own hooks directory. An init.templateDir supplies files when you run git init, so you get copies in the repositories you initialise.',
    workedExample: {
      title: 'An update for two existing repositories',
      language: 'text',
      code:
        'You have two repositories and an executable central-hooks/pre-commit.\n' +
        'Both repositories see core.hooksPath pointing to that same directory.\n' +
        'You update pre-commit in central-hooks.\n' +
        'The next commit in either repository looks for the hook in central-hooks.',
      takeaway:
        'You maintain the one file because both repositories look in the same directory when they commit.',
    },
    checks: [
      {
        id: 'gdd-9-r1-share-a-hooks-directory-q1',
        prompt:
          'You maintain a pre-commit program for three existing repositories. You need each repository to use the current executable in a single directory, even after you edit the program. Which arrangement meets that goal?',
        options: [
          {
            id: 'a',
            label: 'Point init.templateDir at the program’s directory.',
            correct: false,
            explanation:
              'Your template directory supplies files for git init to copy. Edits there do not change where an existing repository looks when you commit.',
          },
          {
            id: 'b',
            label: 'Place a copy in each repository’s $GIT_DIR/hooks.',
            correct: false,
            explanation:
              'You can run a hook from each default directory, but those copies are separate. Editing one file leaves the other copies unchanged.',
          },
          {
            id: 'c',
            label: 'Set core.hooksPath to a shared lookup location.',
            correct: true,
            explanation:
              'You change the directory Git searches when each hook event happens. The repositories can read the file you maintain in that location.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-share-a-hooks-directory-q2',
        variantOf: 'gdd-9-r1-share-a-hooks-directory-q1',
        prompt:
          'You add an executable commit-msg to central-hooks after two repositories have been set up. You want to predict whether the next commit in both will pick it up as soon as the file appears there. Which arrangement gives you that behavior?',
        options: [
          {
            id: 'a',
            label: 'Both repositories point core.hooksPath at central-hooks.',
            correct: true,
            explanation:
              'You have already redirected the lookup for both repositories. When Git searches for commit-msg, it sees the new file in the directory they share.',
          },
          {
            id: 'b',
            label: 'Both repositories read from their own $GIT_DIR/hooks.',
            correct: false,
            explanation:
              'You are still using the two default directories. Adding the file in central-hooks puts it outside the directory Git searches for either repository.',
          },
          {
            id: 'c',
            label: 'Both repositories point init.templateDir at central-hooks.',
            correct: false,
            explanation:
              'You have set a place to copy templates from at initialisation. That setting does not redirect the live hook search to central-hooks during a commit.',
          },
        ],
      },
    ],
    parentAnchor: 'part-7-the-same-programs-in-more-than-one-repository',
    parentSectionTitle: 'Part 7: The same programs in more than one repository',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CORE, GIT_INIT, HOOKS],
  },
  {
    id: 'gdd-9-r1-diagnose-a-quiet-hook',
    number: 5,
    title: 'Diagnose a Quiet Hook',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You expect Git to run a hook, but you see no sign of it when you commit. Git looks in the active hooks directory for a file named exactly for the event. Your file also needs its executable bit set. Git ignores a file with that bit unset even when the name and directory match. A commit-msg script can refuse your commit if it runs and returns a failing status. You can work out whether Git reached the script before you try to explain what the script did.',
    workedExample: {
      title: 'A file is present but quiet',
      language: 'text',
      code:
        'You add pre-commit to the repository’s active hooks directory.\n' +
        'pre-commit has its executable bit unset.\n' +
        'You make an ordinary commit. Git ignores that file.\n' +
        'The script did not get a chance to print its result.',
      takeaway:
        'You have the right file in the right place, and the executable bit still determines whether Git reaches your code.',
    },
    checks: [
      {
        id: 'gdd-9-r1-diagnose-a-quiet-hook-q1',
        prompt:
          'You copied a working check into the active hooks directory as pre-commit. Its executable bit is unset. You make an ordinary commit, and the output you expect from the check does not appear. What happened to that file during the commit?',
        options: [
          {
            id: 'a',
            label: 'Git started the file because the event name matches.',
            correct: false,
            explanation:
              'You have the matching name, but Git also checks whether the file is executable. A matching name is insufficient to start it.',
          },
          {
            id: 'b',
            label: 'Git started the file because the directory matches.',
            correct: false,
            explanation:
              'You placed it where Git looks. That settles where the lookup happens, and Git still ignores a file there whose executable bit is unset.',
          },
          {
            id: 'c',
            label: 'Git skipped the file because it lacks execute permission.',
            correct: true,
            explanation:
              'You saw no message because Git did not start the program. The executable bit is part of deciding whether the named file runs.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-diagnose-a-quiet-hook-q2',
        variantOf: 'gdd-9-r1-diagnose-a-quiet-hook-q1',
        prompt:
          'You see an ordinary commit succeed during a message format check. Your commit-msg file sits in the active hooks directory with its executable bit unset. What does the success tell you about the role of that script?',
        options: [
          {
            id: 'a',
            label: 'The script played no part in the outcome.',
            correct: true,
            explanation:
              'You got a commit without Git starting the file. The missing executable bit means the result gives you no verdict from your script.',
          },
          {
            id: 'b',
            label: 'The script gave the message a passing status.',
            correct: false,
            explanation:
              'A passing status would come from a script Git ran. Your file is ignored while its executable bit is unset.',
          },
          {
            id: 'c',
            label: 'The script rejected the message too late.',
            correct: false,
            explanation:
              'Your commit-msg hook can refuse the commit before it exists. Here Git did not start the file, so there was no late rejection.',
          },
        ],
      },
    ],
    parentAnchor: 'part-8-when-a-hook-does-not-run',
    parentSectionTitle: 'Part 8: When a hook does not run',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CORE, GIT_COMMIT, HOOKS],
  },
];

export const GIT_DEEP_DIVE_HOOKS_RERERE_PACK: DailyPack = {
  id: 'git-deep-dive-hooks-rerere',
  title: 'Hooks and Rerere',
  subtitle: 'Practice reading staged changes, checking commit messages, reviewing a reused resolution and diagnosing hooks.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 9: Automation and Customization — Hooks and Rerere',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
