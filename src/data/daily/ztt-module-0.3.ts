import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.3-first-commands/';
const LAB_ID = 'Build a Restaurant File Structure';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-build-a-restaurant-file-structure`;

const POSIX_PWD = {
  title: 'POSIX pwd utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/pwd.html',
};
const POSIX_CD = {
  title: 'POSIX cd utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cd.html',
};
const POSIX_MKDIR = {
  title: 'POSIX mkdir utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html',
};
const POSIX_CP = {
  title: 'POSIX cp utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cp.html',
};
const POSIX_MV = {
  title: 'POSIX mv utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mv.html',
};
const POSIX_SHELL = {
  title: 'POSIX Shell Command Language',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html',
};
const POSIX_DEFINITIONS = {
  title: 'POSIX Base Definitions: definitions of terms',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-3-check-location-first',
    number: 1,
    title: 'Check Where You Are Before You Act',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The pwd command answers "Where am I?" by printing your current working directory. The cd command changes that directory and nothing else: it creates and deletes nothing, but every relative name you type afterwards starts from the new place. The mkdir command is different. It creates a directory and leaves you where you were, so after mkdir my-first-folder your current directory has not changed. Run cd my-first-folder only when you mean to enter it, and run pwd again when you are unsure.',
    workedExample: {
      title: 'Watch which command changes the location',
      language: 'text',
      code: '$ pwd\n/home/yourname/kubedojo-first-commands\n$ mkdir reports\n$ pwd\n/home/yourname/kubedojo-first-commands\n$ cd reports\n$ pwd\n/home/yourname/kubedojo-first-commands/reports',
      takeaway:
        'The mkdir step added a directory but left pwd unchanged. Only cd moved you, so only after cd would a relative name such as notes.txt be created inside reports.',
    },
    checks: [
      {
        id: 'ztt-0-3-check-location-first-q1',
        prompt: 'You run mkdir notes and then touch todo.txt without any cd. Where is todo.txt created?',
        options: [
          { id: 'a', label: 'In the directory pwd printed before mkdir.', correct: true, explanation: 'The mkdir command does not move you, so the relative name todo.txt is resolved from the same current directory.' },
          { id: 'b', label: 'Inside the new notes directory.', correct: false, explanation: 'Creating a directory does not enter it. You would need cd notes first, or the path notes/todo.txt.' },
        ],
      },
    ],
    parentAnchor: 'navigate-directory-paths-with-pwd-ls-and-cd',
    parentSectionTitle: 'Navigate Directory Paths with `pwd`, `ls`, and `cd`',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_PWD, POSIX_CD, POSIX_MKDIR],
  },
  {
    id: 'ztt-0-3-copy-or-move',
    number: 2,
    title: 'Copy Keeps the Original, Move Does Not',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The cp and mv commands both take a source and then a destination, but only cp leaves the original in place. Use cp when you need a duplicate or a fallback before experimenting. Use mv when there should be one final location. The mv command also renames, because a file\'s name is the last part of its path. Before either command, check the destination: an existing file there may be overwritten.',
    workedExample: {
      title: 'Follow one file through three commands',
      language: 'text',
      code: 'cp menu.txt menu-backup.txt\n  -> menu.txt and menu-backup.txt both exist\nmv menu-backup.txt sample-cafe/\n  -> ./menu-backup.txt becomes ./sample-cafe/menu-backup.txt\nmv menu.txt daily-specials.txt\n  -> same directory, new final name',
      takeaway:
        'After the copy there are two files. Each mv changes a path rather than adding a file: the first changes the directory, the second changes only the final name.',
    },
    checks: [
      {
        id: 'ztt-0-3-copy-or-move-q1',
        prompt: 'Before editing settings.txt, you want a fallback you can return to. Which command fits?',
        options: [
          { id: 'a', label: 'cp settings.txt settings-backup.txt', correct: true, explanation: 'A copy leaves settings.txt in place and adds a separate file you can return to, provided the destination name was free.' },
          { id: 'b', label: 'mv settings.txt settings-backup.txt', correct: false, explanation: 'A move renames the only file, so there is no settings.txt left to edit and no second copy to fall back on.' },
        ],
      },
    ],
    parentAnchor: 'create-folders-and-files-with-mkdir-touch-cp-and-mv',
    parentSectionTitle: 'Create Folders and Files with `mkdir`, `touch`, `cp`, and `mv`',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_CP, POSIX_MV],
  },
  {
    id: 'ztt-0-3-names-with-spaces',
    number: 3,
    title: 'Keep a Space From Splitting a Name',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Spaces are allowed in file names, but the shell uses spaces to separate the words of a command into arguments. An unquoted name with a space therefore reaches the command as more than one argument. Quote the whole name when you need the space, or choose a dashed name, which avoids the quoting problem altogether. The practice workspace, kubedojo-first-commands, is a dashed name of this kind.',
    workedExample: {
      title: 'Two ways to make one directory',
      language: 'bash',
      code: 'mkdir "my folder"\nmkdir my-folder',
      takeaway:
        'In both lines mkdir receives one name. The quotes keep the space inside the argument; the dash avoids needing quotes at all.',
    },
    checks: [
      {
        id: 'ztt-0-3-names-with-spaces-q1',
        prompt: 'Which command passes the name "team notes" to mkdir as a single argument?',
        options: [
          { id: 'a', label: 'mkdir "team notes"', correct: true, explanation: 'The quotes stop the shell from splitting at the space, so mkdir receives one argument.' },
          { id: 'b', label: 'mkdir team notes', correct: false, explanation: 'Unquoted, the shell treats the space as a separator, so mkdir receives "team" and "notes" as separate arguments.' },
        ],
      },
    ],
    parentAnchor: 'common-mistakes',
    parentSectionTitle: 'Common Mistakes',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_SHELL, POSIX_MKDIR],
  },
  {
    id: 'ztt-0-3-relative-path-from-here',
    number: 4,
    title: 'Read a Relative Path From Where You Stand',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A relative path starts where pwd says you are. In the exercise, kitchen and storage are sibling directories inside restaurant. From inside kitchen, the path storage/pantry/ is looked up below kitchen, not beside it, so a command using it fails with a missing-path error such as "No such file or directory". Start the path with .. to reach the parent, or cd .. first; from restaurant you can name paths into both directories.',
    workedExample: {
      title: 'Diagnose the failed path, then fix it',
      language: 'text',
      code: 'pwd\n  -> .../kubedojo-first-commands/restaurant/kitchen\ntouch storage/pantry/olive-oil.txt\n  -> No such file or directory\ntouch olive-oil.txt\n  -> the file is created in kitchen\nmv olive-oil.txt ../storage/pantry/\n  -> the file moves to restaurant/storage/pantry/',
      takeaway:
        'The first path failed because it searched below kitchen. Starting with .. climbs to restaurant, where storage exists, so the move reaches the pantry.',
    },
    checks: [
      {
        id: 'ztt-0-3-relative-path-from-here-q1',
        prompt: 'You are in restaurant/kitchen. Which path names the pantry directory?',
        options: [
          { id: 'a', label: '../storage/pantry/', correct: true, explanation: 'The leading .. reaches restaurant, the shared parent, and storage/pantry/ continues from there.' },
          { id: 'b', label: 'storage/pantry/', correct: false, explanation: 'This relative path is looked up inside kitchen, which has no storage directory, so it fails.' },
        ],
      },
    ],
    parentAnchor: 'step-7-diagnostic-challenge-locate-and-relocate-a-misplaced-file',
    parentSectionTitle: 'Step 7: Diagnostic challenge: locate and relocate a misplaced file',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_CD, POSIX_MV, POSIX_DEFINITIONS],
  },
];

export const ZTT_MODULE_0_3_PACK: DailyPack = {
  id: 'ztt-module-0.3',
  title: 'First Terminal Commands',
  subtitle: 'Check where you are, then copy, move and name files on purpose.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.3: First Terminal Commands',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
