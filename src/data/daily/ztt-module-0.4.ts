/**
 * Daily Dojo pack for Zero to Terminal Module 0.4 (Files and Directories), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.4 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.4-files-and-directories/';
const LAB_ID = 'Building Your First Directory Structure';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-building-your-first-directory-structure`;

const SECTION_PATHS = {
  anchor: 'absolute-and-relative-paths',
  title: 'Absolute and Relative Paths',
};
const SECTION_READING = {
  anchor: 'reading-files-without-flooding-your-terminal',
  title: 'Reading Files Without Flooding Your Terminal',
};
const SECTION_HIDDEN = {
  anchor: 'hidden-names-and-configuration',
  title: 'Hidden Names and Configuration',
};
const SECTION_PERMISSIONS = {
  anchor: 'reading-permission-strings-from-ls--l',
  title: 'Reading Permission Strings from `ls -l`',
};

const PATH_RESOLUTION = {
  title: 'path_resolution(7) manual page',
  url: 'https://man7.org/linux/man-pages/man7/path_resolution.7.html',
};
const TILDE_EXPANSION = {
  title: 'GNU Bash manual: Tilde Expansion',
  url: 'https://www.gnu.org/software/bash/manual/html_node/Tilde-Expansion.html',
};
const CAT_SPEC = { title: 'POSIX: cat', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cat.html' };
const HEAD_SPEC = { title: 'POSIX: head', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/head.html' };
const TAIL_SPEC = { title: 'POSIX: tail', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/tail.html' };
const LS_SPEC = { title: 'POSIX: ls', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html' };
const KUBECTL_CONFIG = {
  title: 'Kubernetes documentation: kubectl config',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config/',
};
const ID_SPEC = { title: 'POSIX: id', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/id.html' };

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-4-r2-path-for-a-script',
    number: 1,
    title: 'A Path That Works From Anywhere',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A command that worked in your terminal can fail when a teammate runs it from a different folder. The reason is the path. An absolute path starts at `/` and names the same location wherever you are standing, as long as the file exists and is readable. A relative path, such as `../README.md`, starts from the current working directory, so it names a different place as soon as someone runs it from somewhere else. A path starting with `~` adapts to each user’s home directory, which suits personal configuration but means two users reach two different files. For a script that must read one fixed file from any directory, use the absolute path.',
    workedExample: {
      title: 'One file, three ways to name it',
      language: 'text',
      code:
        'File:                          /home/user/projects/app/README.md\n' +
        'From /home/user/projects/app/src:  ../README.md works\n' +
        'From /tmp:                     ../README.md names /README.md\n' +
        'For another user:              ~/projects/app/README.md is in their home\n' +
        'From anywhere, for anyone:     /home/user/projects/app/README.md',
      takeaway:
        'Only the absolute path names the same file no matter where the script starts or who runs it; the relative and `~` forms depend on the caller.',
    },
    checks: [
      {
        id: 'ztt-0-4-r2-path-for-a-script-q1',
        prompt:
          'A script reads `../data/prices.csv`. It works when you start it from `/home/user/shop/bin`, but it fails when a teammate starts it from `/home/user`. What explains the failure?',
        options: [
          {
            id: 'a',
            label: '`..` means the folder above the script file itself.',
            correct: false,
            explanation:
              'A relative path starts from the working directory, not from the script’s own folder. That is why the same script reaches different places when started from different folders.',
          },
          {
            id: 'b',
            label: 'The teammate cannot read the file, an access problem.',
            correct: false,
            explanation:
              'Nothing here points to access: the script did not reach the same file at all. `../data/prices.csv` is relative, so it starts from wherever the script is started and names a different file from `/home/user`.',
          },
          {
            id: 'c',
            label: 'From `/home/user`, `..` leads to `/home`, a different place.',
            correct: true,
            explanation:
              'A relative path starts from the working directory, and `..` goes up one level. From `/home/user` the script looks for `/home/data/prices.csv`; an absolute path starting at `/` would name the same file from anywhere.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATHS.anchor,
    parentSectionTitle: SECTION_PATHS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PATH_RESOLUTION, TILDE_EXPANSION],
  },
  {
    id: 'ztt-0-4-r2-read-the-right-end',
    number: 2,
    title: 'Read the Part of the File You Need',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You open a log with `cat`, and thousands of lines scroll past; the few recent entries you wanted are buried. `cat` prints the whole file, which suits a short note but not a large log. Before reading, ask whether you need all of the file, its beginning or its end. `head` shows the beginning, ten lines by default, which is where headers and column notes usually sit. `tail` shows the end, also ten lines by default, and for a log that adds entries in time order, the end is where the newest events are. Both take `-n` to choose how many lines you get.',
    workedExample: {
      title: 'Three files, three commands',
      language: 'text',
      code:
        'A two-line note:                      cat notes.txt\n' +
        'Column notes in the first two lines:  head -n 2 report.csv\n' +
        'Newest entries of a 10,000-line log:  tail -n 20 app.log',
      takeaway:
        'Each command matches the part of the file the task needs: all of a small note, the top of a report, the end of a growing log.',
    },
    checks: [
      {
        id: 'ztt-0-4-r2-read-the-right-end-q1',
        prompt:
          '`head access.log` shows requests from last March, but you want the ten most recent requests. The server adds each request at the end of the file, which is now very long. Which command fits?',
        options: [
          {
            id: 'a',
            label: '`cat access.log`',
            correct: false,
            explanation:
              '`cat` prints the whole long file, which buries the recent requests and makes the terminal hard to use. It suits small files.',
          },
          {
            id: 'b',
            label: '`tail access.log`',
            correct: true,
            explanation:
              '`tail` shows the end of the file, the last ten lines by default, and in a log that grows at the bottom, the end is where the newest requests are.',
          },
          {
            id: 'c',
            label: '`head -n 40 access.log`',
            correct: false,
            explanation:
              '`head` shows the beginning of the file, and `-n 40` only shows more of it. In this log the beginning holds the oldest requests, as the March entries showed.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_READING.anchor,
    parentSectionTitle: SECTION_READING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CAT_SPEC, HEAD_SPEC, TAIL_SPEC],
  },
  {
    id: 'ztt-0-4-r2-hidden-is-not-secret',
    number: 3,
    title: 'Hidden Does Not Mean Secret',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run `ls` in your home folder and cannot see a configuration folder that a tool says is there. A name that starts with a dot, such as `.env` or `.kube`, does not appear in a plain `ls` listing; `ls -a` shows it. Many tools keep configuration under such names. The dot only changes what the default listing shows. It does not protect the file: anyone with enough filesystem permission can still read it, and you can still open it directly by its name whether or not `ls` displayed it. What protects a file is its permissions, careful sharing, and not printing sensitive content where others can see it. To check who can read a file without showing its contents, look at its entry with `ls -l`.',
    workedExample: {
      title: 'The same folder, listed twice',
      language: 'text',
      code:
        '$ ls\n' +
        'recipes    shopping-list.txt\n' +
        '$ ls -a\n' +
        '.   ..   .draft-menu   recipes   shopping-list.txt',
      takeaway:
        '`.draft-menu` was there all along; the plain listing left it out, but it is just as readable as the other files to anyone with permission.',
    },
    checks: [
      {
        id: 'ztt-0-4-r2-hidden-is-not-secret-q1',
        prompt: 'A teammate renames `env.txt` to `.env` to keep its contents private. What does the leading dot change?',
        options: [
          {
            id: 'a',
            label: 'It keeps the name out of a plain `ls` listing.',
            correct: true,
            explanation:
              'A leading dot only hides the name from the default listing. It gives no protection against reading; permissions do that.',
          },
          {
            id: 'b',
            label: 'It stops other accounts from reading the file.',
            correct: false,
            explanation:
              'Hidden does not mean secret. Any account with enough filesystem permission can still read a dotfile.',
          },
          {
            id: 'c',
            label: 'It makes the file unreachable by name until you run `ls -a`.',
            correct: false,
            explanation:
              'You can open a dotfile directly by its name if it exists and you have access. The dot affects the default listing, not the path.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_HIDDEN.anchor,
    parentSectionTitle: SECTION_HIDDEN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LS_SPEC, KUBECTL_CONFIG],
  },
  {
    id: 'ztt-0-4-r2-directory-r-and-x',
    number: 4,
    title: 'On a Directory, `x` Means You Can Go In',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You can see the file names in a folder, yet opening one of them fails with `Permission denied`. The `ls -l` mode string explains it. Its first character is the type, `d` for a directory or `-` for a file; the next nine characters are three sets of `r`, `w` and `x`: owner, group, then others. Only one set applies to you: the owner set if you own the entry, otherwise the group set if you belong to its group, otherwise the others set. On a directory, `r` lets you list the names inside, and `x`, called search permission, lets you enter it or look up a name in it. Opening a file needs `x` on every directory on the way to it and `r` on the file.',
    workedExample: {
      title: 'A group that can read but not search',
      language: 'text',
      code:
        'drwxr-----  2 amina recipe-team 4096 Mar 23 10:00 recipes\n' +
        'You: not amina, member of recipe-team -> group set applies: r--\n' +
        'ls recipes               -> lists the names\n' +
        'cat recipes/notes.txt    -> Permission denied (no x on recipes)',
      takeaway:
        'The group set `r--` lets you list the names but gives no search permission, so the lookup of a file inside the directory fails.',
    },
    checks: [
      {
        id: 'ztt-0-4-r2-directory-r-and-x-q1',
        prompt:
          'You do not own the directory `shared` and are not in its group. `ls -ld shared` shows `drwx-----x`, its parent directories let you through, and `shared/menu.txt` is readable by everyone. What can you do?',
        options: [
          {
            id: 'a',
            label: 'List the names inside, but not open `menu.txt`.',
            correct: false,
            explanation:
              'Listing needs `r`, and the others set `--x` that applies to you has none. `x`, search permission, is what lets you look up a name you already know.',
          },
          {
            id: 'b',
            label: 'Open `menu.txt` by its name, but not list the names.',
            correct: true,
            explanation:
              'The others set `--x` applies to you. `x` lets you look up `menu.txt`, and the file is readable, so you can open it; without `r` you cannot list the names.',
          },
          {
            id: 'c',
            label: 'Neither list the names nor open `menu.txt` inside it.',
            correct: false,
            explanation:
              'On a directory, `x` means you may enter it or look up a name in it, so a name you already know still works even without `r`.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PERMISSIONS.anchor,
    parentSectionTitle: SECTION_PERMISSIONS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [LS_SPEC, ID_SPEC, PATH_RESOLUTION],
  },
];

export const ZTT_MODULE_0_4_PACK: DailyPack = {
  id: 'ztt-module-0.4',
  title: 'Files and Directories',
  subtitle: 'Pick a path that works, read the right part of a file, and read who may open it.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.4: Files and Directories',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
