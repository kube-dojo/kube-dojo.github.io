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
              'Your last commit still holds its own version. The colon and path select the file contents you put in the index for this commit.',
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
      'You want Git to refuse a commit when the first line of your finished message fails the repository’s rule. A commit-msg hook receives the path to your message file after you finish editing the message and before Git creates the commit. It can read the message and abort the commit by returning a non-zero status. A pre-commit hook runs before Git obtains your proposed message. A prepare-commit-msg hook gets the prepared message before the editor opens. A post-commit hook runs after the commit exists, so its status comes too late to change the outcome.',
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
          'You write a commit message in the editor Git opens. You want a script to read the first line after you finish typing and refuse the commit if the line fails your team’s format rule. Which hook can do both?',
        options: [
          {
            id: 'a',
            label: 'The pre-commit hook',
            correct: false,
            explanation:
              'Your pre-commit hook can stop the commit, but it runs before Git obtains the proposed message. It does not get the finished message to check.',
          },
          {
            id: 'b',
            label: 'The commit-msg hook',
            correct: true,
            explanation:
              'You get the message file path at this point, and Git still honors a failing status by aborting the commit.',
          },
          {
            id: 'c',
            label: 'The prepare-commit-msg hook',
            correct: false,
            explanation:
              'You can edit the prepared message with this hook, but it runs before the editor opens. It does not get the line you finish writing there.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-check-the-final-message-q2',
        variantOf: 'gdd-9-r1-check-the-final-message-q1',
        prompt:
          'You resolve a merge conflict and run git commit. Git opens an editor with a suggested message, and you replace its first line. You need a script that reads your revision from the message file path Git supplies and can stop the commit if the line fails. Which hook serves that purpose?',
        options: [
          {
            id: 'a',
            label: 'The post-commit hook',
            correct: false,
            explanation:
              'Your commit already exists when post-commit starts. A failure there comes after Git has made the commit.',
          },
          {
            id: 'b',
            label: 'The prepare-commit-msg hook',
            correct: false,
            explanation:
              'You get the prepared merge message in this hook before the editor opens. Your replacement line has yet to be written.',
          },
          {
            id: 'c',
            label: 'The commit-msg hook',
            correct: true,
            explanation:
              'You see the message file after your edit. A failing status from this hook can prevent Git from committing the merge result.',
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
      'You maintain hooks for several repositories and find an old copy next to the repository’s data. Setting core.hooksPath changes where Git looks for hook files in the repositories that see that setting. If those repositories point to the same directory, you maintain the hook there and Git reads it when the event happens. A matching file in $GIT_DIR/hooks stays out of that lookup, even when it is executable. Without core.hooksPath, the repository searches that default directory. An init.templateDir supplies files to copy at git init, so you get copies in the repositories you initialise.',
    workedExample: {
      title: 'An update for two existing repositories',
      language: 'text',
      code:
        'You have two repositories, each with a pre-commit in its default directory.\n' +
        'You have another executable pre-commit in central-hooks.\n' +
        'Both repositories see core.hooksPath pointing to that same directory.\n' +
        'You update pre-commit in central-hooks.\n' +
        'The next commit in either repository runs the updated hook in central-hooks.',
      takeaway:
        'You maintain the one file because both repositories look in the same directory when they commit.',
    },
    checks: [
      {
        id: 'gdd-9-r1-share-a-hooks-directory-q1',
        prompt:
          'You maintain two existing repositories. Both see core.hooksPath pointing to central-hooks. You have an executable pre-commit there and another in each local $GIT_DIR/hooks directory. You start an ordinary commit in one repository. Which hook files does Git run for that event?',
        options: [
          {
            id: 'a',
            label: 'The local program runs once.',
            correct: false,
            explanation:
              'Your local file would be found through the default lookup. With the setting in effect, Git searches central-hooks for this event.',
          },
          {
            id: 'b',
            label: 'The shared and local programs run.',
            correct: false,
            explanation:
              'You redirected the lookup with core.hooksPath. It replaces the default directory for this repository, so Git does not run the local copy as a second check.',
          },
          {
            id: 'c',
            label: 'The shared program runs once.',
            correct: true,
            explanation:
              'Your setting directs Git to the shared directory for the event. You get one run from the repository where you committed.',
          },
        ],
      },
      {
        id: 'gdd-9-r1-share-a-hooks-directory-q2',
        variantOf: 'gdd-9-r1-share-a-hooks-directory-q1',
        prompt:
          'You update the executable commit-msg in one repository’s $GIT_DIR/hooks to accept a new title. That repository has core.hooksPath set to central-hooks, where its executable commit-msg still rejects the title. A rejecting check stops the commit. What happens when you commit with the new title?',
        options: [
          {
            id: 'a',
            label: 'The shared rule blocks the commit.',
            correct: true,
            explanation:
              'Your change was in the default directory. Git looks in central-hooks for commit-msg, so it still sees the rule that rejects the title.',
          },
          {
            id: 'b',
            label: 'The local rule now lets the commit proceed.',
            correct: false,
            explanation:
              'You edited the local file, but Git looks in the configured directory. The change to the default directory does not affect this check.',
          },
          {
            id: 'c',
            label: 'Both rules run and the commit stops.',
            correct: false,
            explanation:
              'You would get a refusal from the shared file. Your core.hooksPath changes the lookup to that directory, so Git does not run the local file.',
          },
        ],
      },
    ],
    parentAnchor: 'part-7-the-same-programs-in-more-than-one-repository',
    parentSectionTitle: 'Part 7: The same programs in more than one repository',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CORE, GIT_COMMIT, GIT_INIT, HOOKS],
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
          'You copied a check into the active hooks directory as pre-commit. Its executable bit is unset. When you make an ordinary commit, what does Git do with that file?',
        options: [
          {
            id: 'a',
            label: 'Git runs the check because the file name matches.',
            correct: false,
            explanation:
              'You have the matching name, but Git also checks whether the file is executable. A matching name is insufficient to start it.',
          },
          {
            id: 'b',
            label: 'Git reports an error and stops the commit.',
            correct: false,
            explanation:
              'You get the same hook behavior as when the file is absent. The missing executable bit means Git skips the script and gets no failing status from it.',
          },
          {
            id: 'c',
            label: 'Git skips the file because it lacks execute permission.',
            correct: true,
            explanation:
              'You still have the file in the right place. Git uses the executable bit to decide whether to start the named hook.',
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
