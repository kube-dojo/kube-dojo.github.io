/**
 * Daily Dojo pack for Zero to Terminal Module 0.3 (First Terminal Commands), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.3 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.3-first-commands/';
const LAB_ID = 'Build a Restaurant File Structure';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-build-a-restaurant-file-structure`;

const SECTION_NAVIGATE = {
  anchor: 'navigate-directory-paths-with-pwd-ls-and-cd',
  title: 'Navigate Directory Paths with `pwd`, `ls`, and `cd`',
};
const SECTION_CREATE = {
  anchor: 'create-folders-and-files-with-mkdir-touch-cp-and-mv',
  title: 'Create Folders and Files with `mkdir`, `touch`, `cp`, and `mv`',
};
const SECTION_DELETE = {
  anchor: 'delete-and-clean-up-safely-with-rm-and-clear',
  title: 'Delete and Clean Up Safely with `rm` and `clear`',
};
const SECTION_PIPES = {
  anchor: 'combine-commands-with-pipes-and-filters',
  title: 'Combine Commands with Pipes and Filters',
};

const PWD_SPEC = { title: 'POSIX: pwd', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/pwd.html' };
const CD_SPEC = { title: 'POSIX: cd', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cd.html' };
const PATH_RESOLUTION = {
  title: 'path_resolution(7) manual page',
  url: 'https://man7.org/linux/man-pages/man7/path_resolution.7.html',
};
const MKDIR_SPEC = { title: 'POSIX: mkdir', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html' };
const TOUCH_SPEC = { title: 'POSIX: touch', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/touch.html' };
const CP_SPEC = { title: 'POSIX: cp', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cp.html' };
const MV_SPEC = { title: 'POSIX: mv', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mv.html' };
const MV_GNU = {
  title: 'GNU coreutils manual: mv invocation',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/mv-invocation.html',
};
const RM_SPEC = { title: 'POSIX: rm', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/rm.html' };
const MAC_DELETE = {
  title: 'Apple Support: Delete files and folders on Mac',
  url: 'https://support.apple.com/guide/mac-help/delete-files-and-folders-on-mac-mchlp1093/mac',
};
const SHELL_SPEC = {
  title: 'POSIX: Shell Command Language',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html',
};
const ECHO_SPEC = { title: 'POSIX: echo', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/echo.html' };
const CAT_SPEC = { title: 'POSIX: cat', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cat.html' };
const GREP_SPEC = { title: 'POSIX: grep', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/grep.html' };

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-3-r2-where-am-i',
    number: 1,
    title: 'A Command Acts Where You Are Standing',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run `mkdir projects`, it succeeds, and later the folder is not where you expected. Nothing went wrong with `mkdir`: the shell always has a current working directory, and a relative name such as `projects` or `notes.txt` is resolved from there. `cd` changes that location silently when it succeeds, while `mkdir` creates a folder and `touch` creates an empty file, and neither moves you anywhere. So the habit is a short loop before you create, copy, move or delete anything: `pwd` to print where you are, `ls` to see what is there, and `cd` to move on purpose, then `pwd` again to confirm.',
    workedExample: {
      title: 'The folder that landed in the wrong place',
      language: 'text',
      code:
        '$ pwd\n' +
        '/home/yourname/Downloads\n' +
        '$ mkdir projects\n' +
        '(the new folder is /home/yourname/Downloads/projects)\n' +
        '$ cd ~\n' +
        '$ pwd\n' +
        '/home/yourname',
      takeaway:
        'The shell was still in Downloads, so `projects` was created there; `pwd` before `mkdir` would have shown that, and `cd ~` then returns you to a known place.',
    },
    checks: [
      {
        id: 'ztt-0-3-r2-where-am-i-q1',
        prompt:
          '`pwd` prints `/home/yourname/Desktop`. You run `mkdir drafts` and then `touch todo.txt`. Where is `todo.txt`?',
        options: [
          {
            id: 'a',
            label: 'In your home directory, the default for new files.',
            correct: false,
            explanation:
              'A relative name is resolved from the current working directory, here Desktop, not from your home directory.',
          },
          {
            id: 'b',
            label: 'In Desktop, where the shell is still standing.',
            correct: true,
            explanation:
              '`mkdir` only creates the folder; the shell stays in Desktop, so `touch` resolves the relative name `todo.txt` from there, in Desktop.',
          },
          {
            id: 'c',
            label: 'In Desktop/drafts, the folder you just made.',
            correct: false,
            explanation:
              '`mkdir` does not move you into the new folder. Only `cd` changes your location, so `todo.txt` was created where the shell already stood.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_NAVIGATE.anchor,
    parentSectionTitle: SECTION_NAVIGATE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PWD_SPEC, CD_SPEC, PATH_RESOLUTION, MKDIR_SPEC, TOUCH_SPEC],
  },
  {
    id: 'ztt-0-3-r2-copy-or-move',
    number: 2,
    title: 'Copy Keeps the Original, Move Does Not',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are tidying a project: one file has to appear in a second folder, and another has to move somewhere else. `cp` and `mv` look alike: both take a source and then a destination. The difference is what is left behind. `cp` creates a duplicate and leaves the original in place, so afterwards there are two files. `mv` changes a file’s name or location, so afterwards there is one file, somewhere else or under a new name; renaming is a move too, because a file’s name is part of its path. Pick by the result you want: two files, use `cp`; one file in a new place, use `mv`. With either command, check the destination first, because an existing file there can be overwritten.',
    workedExample: {
      title: 'Two requirements, two commands',
      language: 'text',
      code:
        'Logo must stay in assets/ and also be in public/   -> cp assets/logo.png public/\n' +
        'Config must move to settings/, with no copy left   -> mv app.conf settings/',
      takeaway:
        'The logo needs two files, so `cp`; the config needs one file in a new place, so `mv`, which leaves nothing behind.',
    },
    checks: [
      {
        id: 'ztt-0-3-r2-copy-or-move-q1',
        prompt:
          'Before a command, only the current folder held `draft.txt`. Afterwards, `ls` lists `draft.txt` here, and `ls backup/` lists `draft.txt` too. Which command ran?',
        options: [
          {
            id: 'a',
            label: '`cp draft.txt backup/`',
            correct: true,
            explanation:
              '`cp` creates a duplicate and leaves the original in place, and the source comes before the destination, so there are now two files.',
          },
          {
            id: 'b',
            label: '`mv draft.txt backup/`',
            correct: false,
            explanation:
              '`mv` changes the file’s location and leaves nothing behind, so `draft.txt` would no longer be in the current folder.',
          },
          {
            id: 'c',
            label: '`cp backup/ draft.txt`',
            correct: false,
            explanation:
              'Both commands take the source first and the destination second. This line names `backup/` as the thing to copy, the reverse of what happened.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CREATE.anchor,
    parentSectionTitle: SECTION_CREATE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CP_SPEC, MV_SPEC, MV_GNU],
  },
  {
    id: 'ztt-0-3-r2-rm-has-no-trash',
    number: 3,
    title: '`rm` Has No Trash to Restore From',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'On a desktop, deleting a file usually moves it to the Trash, where you can put it back until the Trash is emptied. The terminal’s `rm` is more direct: it removes the file at the path you give, with no Trash and no Undo for ordinary users. If you need the file again, it has to come from a backup, a copy or version control. That is why deleting gets its own routine: run `pwd` to confirm where you are, `ls` to confirm the exact name, and remove only that target. When being wrong would be costly, first move the file into a holding folder and delete it once you are sure.',
    workedExample: {
      title: 'Check, then remove',
      language: 'text',
      code:
        '$ pwd\n' +
        '/home/yourname/kubedojo-first-commands\n' +
        '$ ls\n' +
        'daily-specials.txt    my-first-folder    sample-cafe\n' +
        '$ rm daily-specials.txt',
      takeaway:
        'The location and the exact name were confirmed before `rm` ran, because once it runs there is no Trash to bring the file back from.',
    },
    checks: [
      {
        id: 'ztt-0-3-r2-rm-has-no-trash-q1',
        prompt:
          'You ran `rm report.txt` in the wrong folder and removed a file you still needed. Where can you get it back from?',
        options: [
          {
            id: 'a',
            label: 'From the desktop Trash, where `rm` puts removed files.',
            correct: false,
            explanation:
              'Ordinary `rm` does not send files to the desktop Trash. The Trash is a safety net of the graphical file manager, not of `rm`.',
          },
          {
            id: 'b',
            label: 'From a backup, a copy or version control, if one exists.',
            correct: true,
            explanation:
              '`rm` removes the file name immediately and has no recovery workflow of its own, so a backup, copy or version-control record is the way back.',
          },
          {
            id: 'c',
            label: 'By pressing Undo in the terminal straight after `rm`.',
            correct: false,
            explanation:
              'The terminal has no Undo button for `rm`. Check the location and the name before you remove anything.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DELETE.anchor,
    parentSectionTitle: SECTION_DELETE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MAC_DELETE, RM_SPEC, MV_SPEC],
  },
  {
    id: 'ztt-0-3-r2-empty-pipe-output',
    number: 4,
    title: 'Empty Output Can Be an Answer',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You filter a file for one word, get no output at all, and wonder whether the command broke. A pipe, written `|`, sends the output of the command on its left into the command on its right. In `cat daily-specials.txt | grep "pasta"`, `cat` prints the file and `grep` keeps only the lines that contain `pasta`. Filters answer exactly the question you ask, so sometimes the answer is nothing: if no line matches, `grep` prints nothing, and that is not an error. When a filter comes back empty, look at the unfiltered input, for example by running `cat daily-specials.txt` on its own, or try a broader search word before deciding that something is broken.',
    workedExample: {
      title: 'A search that finds nothing',
      language: 'text',
      code:
        '$ cat daily-specials.txt | grep "pizza"\n' +
        '(no output, no error)\n' +
        '$ cat daily-specials.txt\n' +
        'Wednesday: pasta with marinara',
      takeaway:
        'The pipe worked; the file simply has no line with `pizza`, which running `cat` on its own made visible.',
    },
    checks: [
      {
        id: 'ztt-0-3-r2-empty-pipe-output-q1',
        prompt:
          '`cat orders.txt | grep "refund"` prints nothing and shows no error. Before you report the command as broken, what do you run next?',
        options: [
          {
            id: 'a',
            label: 'The same pipeline again, since the pipe likely failed.',
            correct: false,
            explanation:
              'Empty output is not a sign of failure. A filter such as `grep` prints nothing when no line matches, so rerunning the same line answers the same question again.',
          },
          {
            id: 'b',
            label: 'A different file, since `cat` could not read this one.',
            correct: false,
            explanation:
              'No error appeared, and empty output from a filter usually means no line matched. Look at what the input contains before you change it.',
          },
          {
            id: 'c',
            label: '`cat orders.txt` alone, to see the unfiltered text.',
            correct: true,
            explanation:
              'Inspecting the unfiltered output shows whether any line could match. If none mentions `refund`, the empty result was the right answer; a broader search word is the other check.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PIPES.anchor,
    parentSectionTitle: SECTION_PIPES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SHELL_SPEC, GREP_SPEC, CAT_SPEC, ECHO_SPEC],
  },
];

export const ZTT_MODULE_0_3_PACK: DailyPack = {
  id: 'ztt-module-0.3',
  title: 'First Terminal Commands',
  subtitle: 'Know where a command acts, copy or move on purpose, delete with care, and read filter output.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.3: First Terminal Commands',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
