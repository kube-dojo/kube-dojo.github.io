import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.4-files-and-directories/';
const LAB_ID = 'Building Your First Directory Structure';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-building-your-first-directory-structure`;

const PATH_RESOLUTION = {
  title: 'Linux path_resolution(7)',
  url: 'https://man7.org/linux/man-pages/man7/path_resolution.7.html',
};
const POSIX_LS = {
  title: 'POSIX ls utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html',
};
const POSIX_HEAD = {
  title: 'POSIX head utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/head.html',
};
const POSIX_TAIL = {
  title: 'POSIX tail utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/tail.html',
};
const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-4-trace-the-path',
    number: 1,
    title: 'Find Where a Path Starts',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'An absolute path starts with / and begins at the root of the filesystem. For a relative path, start with the working directory. Each .. takes you up to a parent directory. When a teammate gives you a relative path, ask where you should stand before you use it. If you both need to read the same file from different working directories, give its absolute path.',
    workedExample: {
      title: 'Trace the same relative path from two directories',
      language: 'text',
      code: 'From /home/lee/cafe/menu:\n  ../notes.txt identifies /home/lee/cafe/notes.txt\nFrom /home/lee/cafe/menu/drafts:\n  ../notes.txt identifies /home/lee/cafe/menu/notes.txt',
      takeaway:
        'The first .. reaches cafe. The second reaches menu. If both people want the note directly inside cafe, /home/lee/cafe/notes.txt identifies it from either place.',
    },
    checks: [
      {
        id: 'ztt-0-4-trace-the-path-q1',
        prompt: 'You are in /home/lee/cafe/menu/drafts. Which relative path points to the note directly inside cafe?',
        options: [
          { id: 'a', label: '../../notes.txt', correct: true, explanation: 'The first .. reaches menu and the second reaches cafe, the directory containing the note.' },
          { id: 'b', label: '../notes.txt', correct: false, explanation: 'A single .. stops at menu, so this path points to a note inside menu.' },
        ],
      },
    ],
    parentAnchor: 'absolute-and-relative-paths',
    parentSectionTitle: 'Absolute and Relative Paths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PATH_RESOLUTION],
  },
  {
    id: 'ztt-0-4-read-one-end',
    number: 2,
    title: 'Read Just the Lines You Need',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Pick the end of the file that contains the evidence you need. Use head to inspect the first lines, such as a column header near the top of a report. Use tail to inspect the last lines, such as the newest entries in a log that appends events in order. With either command, -n followed by a number lets you choose how many lines to show.',
    workedExample: {
      title: 'Look at the first two and last two entries',
      language: 'text',
      code: 'Suppose practice.log contains one entry per line in order:\n08:00 open\n08:05 prepare\n08:10 serve\n08:15 close\n\n$ head -n 2 practice.log\n08:00 open\n08:05 prepare\n\n$ tail -n 2 practice.log\n08:10 serve\n08:15 close',
      takeaway:
        'The same line count gives two views of the same file. Choose head for the start and tail for the end.',
    },
    checks: [
      {
        id: 'ztt-0-4-read-one-end-q1',
        prompt: 'You need the three newest lines of a long log that appends entries in order. What do you run?',
        options: [
          { id: 'a', label: 'head -n 3 practice.log', correct: false, explanation: 'This selects three lines from the beginning, where the oldest entries are.' },
          { id: 'b', label: 'tail -n 3 practice.log', correct: true, explanation: 'The latest entries were appended at the end, and tail selects three lines from there.' },
        ],
      },
    ],
    parentAnchor: 'reading-files-without-flooding-your-terminal',
    parentSectionTitle: 'Reading Files Without Flooding Your Terminal',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_HEAD, POSIX_TAIL],
  },
  {
    id: 'ztt-0-4-list-hidden-names',
    number: 3,
    title: 'Find a Name That Starts With a Dot',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A plain ls listing leaves out names that begin with a dot. Add -a to include them. If you already know the name, pass the whole name, including the dot, as a path. You can use ls -l on that path to inspect the entry without printing the contents of the file.',
    workedExample: {
      title: 'Locate a practice file called .draft-menu',
      language: 'text',
      code: '$ ls\nrecipes  shopping-list.txt\n$ ls -a\n.  ..  .draft-menu  recipes  shopping-list.txt',
      takeaway:
        'Both commands list the same directory. The second includes .draft-menu. Once you know the spelling, ls -l .draft-menu can show its metadata directly.',
    },
    checks: [
      {
        id: 'ztt-0-4-list-hidden-names-q1',
        prompt: 'A teammate says .draft-menu is in the current directory. Plain ls lists two other entries. What is your next check?',
        options: [
          { id: 'a', label: 'Run ls -a.', correct: true, explanation: 'The -a option includes names with a leading dot, so the listing can show .draft-menu.' },
          { id: 'b', label: 'Create a new .draft-menu.', correct: false, explanation: 'A plain listing leaves dot-prefixed names out. Check the listing with -a before creating anything.' },
        ],
      },
    ],
    parentAnchor: 'hidden-names-and-configuration',
    parentSectionTitle: 'Hidden Names and Configuration',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_LS],
  },
  {
    id: 'ztt-0-4-list-or-traverse',
    number: 4,
    title: 'Tell Listing From Directory Search',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Read and execute permission have different effects on a directory. Read permission lets you list entry names. Execute permission on a directory, also called search permission, lets you look up a name inside it. When a file looks readable but you cannot open it, check directory search permission along the path as well as read permission on the file.',
    workedExample: {
      title: 'Trace an access failure to the enclosing directory',
      language: 'text',
      code: 'Suppose you own both entries and the other parent directories allow search.\n\nDirectory recipes/            dr--------\nFile recipes/notes.txt       -rw-r--r--\n\nYou can list the entry name notes.txt.\nReading recipes/notes.txt fails during path lookup.',
      takeaway:
        'The file grants you read permission, but the path lookup needs search permission on recipes before it can reach notes.txt.',
    },
    checks: [
      {
        id: 'ztt-0-4-list-or-traverse-q1',
        prompt: 'You can list names in recipes, but opening the readable file by its known name fails in the example. Which bit is missing?',
        options: [
          { id: 'a', label: 'Read permission on recipes.', correct: false, explanation: 'Read permission on the directory already lets you list the entry names.' },
          { id: 'b', label: 'Search permission on recipes.', correct: true, explanation: 'The execute bit on the directory would let the system look up notes.txt inside it.' },
        ],
      },
    ],
    parentAnchor: 'reading-permission-strings-from-ls--l',
    parentSectionTitle: 'Reading Permission Strings from `ls -l`',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_LS, PATH_RESOLUTION],
  },
];

export const ZTT_MODULE_0_4_PACK: DailyPack = {
  id: 'ztt-module-0.4',
  title: 'Files and Directories',
  subtitle: 'Trace paths, read a few lines and interpret a directory listing.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.4: Files and Directories',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
