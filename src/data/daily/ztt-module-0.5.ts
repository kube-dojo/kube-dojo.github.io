/**
 * Daily Dojo pack for Zero to Terminal Module 0.5 (Editing Files), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.5 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.5-editing-files/';
const LAB_ID = 'Kitchen Memo Board';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-kitchen-memo-board`;

const SECTION_MEET_NANO = { anchor: 'meet-nano-before-you-need-it', title: 'Meet nano Before You Need It' };
const SECTION_SAVING = {
  anchor: 'opening-editing-saving-and-exiting',
  title: 'Opening, Editing, Saving, and Exiting',
};
const SECTION_SCRIPT = { anchor: 'write-your-first-script', title: 'Write Your First Script' };

const NANO_MAN = {
  title: 'Debian manual: nano(1)',
  url: 'https://manpages.debian.org/bookworm/nano/nano.1.en.html',
};
const NANORC_MAN = {
  title: 'Debian manual: nanorc(5)',
  url: 'https://manpages.debian.org/bookworm/nano/nanorc.5.en.html',
};
const VIM_INTRO = {
  title: 'Vim documentation: intro.txt',
  url: 'https://raw.githubusercontent.com/vim/vim/master/runtime/doc/intro.txt',
};
const CAT_MANUAL = {
  title: 'GNU coreutils manual: cat invocation',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html',
};
const BASH_MANUAL = {
  title: 'GNU Bash Reference Manual',
  url: 'https://www.gnu.org/software/bash/manual/bash.html',
};
const SHEBANG_DOC = {
  title: 'Ubuntu manual: fish-doc(1), shebang lines',
  url: 'https://manpages.ubuntu.com/manpages/stonking/man1/fish-doc.1.html',
};
const EXECVE_MAN = {
  title: 'execve(2) manual page',
  url: 'https://man7.org/linux/man-pages/man2/execve.2.html',
};
const LS_SPEC = {
  title: 'POSIX: ls',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html',
};
const SETTING_PERMISSIONS = {
  title: 'GNU coreutils manual: Setting permissions',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/Setting-Permissions.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-5-r2-nano-or-vim',
    number: 1,
    title: 'Pick an Editor You Can Use Today',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need to fix a setting in a text file, and all you have open is a terminal. To change a file from the terminal you need a terminal editor, and nano and vim both run there. In nano, what you type goes into the buffer, the copy of the file nano holds open, and the help lines at the bottom of the screen show the important commands. vim works with modes: the same key may insert text in one mode and give a command in another, so typing before you know its modes can do something you did not intend. cat is a different kind of tool: it prints a file to the terminal and changes nothing. So use cat to read a file and nano to change a few lines.',
    workedExample: {
      title: 'What nano shows you',
      language: 'text',
      code:
        '  GNU nano 7.2                    settings.conf\n' +
        '\n' +
        '^G Help  ^O Write Out  ^W Where Is  ^K Cut    ^T Execute  ^C Location\n' +
        '^X Exit  ^R Read File  ^\\ Replace   ^U Paste  ^J Justify  ^/ Go To Line',
      takeaway:
        'nano lists its important commands on the screen, so you can type your change and find Write Out and Exit without having learned anything else first.',
    },
    checks: [
      {
        id: 'ztt-0-5-r2-nano-or-vim-q1',
        prompt:
          'You need to change two lines of a configuration file from the terminal, and you have not learned vim’s modes yet. Which tool fits?',
        options: [
          {
            id: 'a',
            label: 'cat, since it can print the file and change those lines.',
            correct: false,
            explanation:
              'cat prints a file to the terminal; it does not change it. It is the right tool for reading, and nano is the one for changing a few lines.',
          },
          {
            id: 'b',
            label: 'nano, since typing enters text and its help lines show the commands.',
            correct: true,
            explanation:
              'In nano, typing goes into the buffer and the help lines at the bottom show the important commands, so a small edit needs nothing you have not seen.',
          },
          {
            id: 'c',
            label: 'vim, since typing there goes straight into the file as text.',
            correct: false,
            explanation:
              'vim uses modes, so typing can give commands instead of inserting text. That is why it suits people who already know its modes.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MEET_NANO.anchor,
    parentSectionTitle: SECTION_MEET_NANO.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NANO_MAN, VIM_INTRO],
  },
  {
    id: 'ztt-0-5-r2-write-out-before-exit',
    number: 2,
    title: 'Typing Is Not Saving',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You type a change in nano and want to be sure it is really in the file before you close the terminal. When you type in nano, the text goes into the buffer, not into the file. The file on disk changes only when you use Write Out, shown as ^O, which means hold Ctrl and press O; it asks for the filename to write, so read the name before you press Enter. Saving and leaving are separate commands: Exit, ^X, leaves nano, and if there are unsaved changes nano normally asks whether to save them. Commands such as cat read the file on disk and know nothing about nano’s unsaved buffer, so after you leave nano, cat shows you what actually landed in the file.',
    workedExample: {
      title: 'Leaving without saving',
      language: 'text',
      code:
        'nano hello.txt     the file has 3 lines; you type a 4th line\n' +
        'Ctrl+X             nano asks: Save modified buffer?  Y Yes  N No\n' +
        'N                  you leave without saving\n' +
        'cat hello.txt      prints the original 3 lines',
      takeaway:
        'Answering N threw the buffer away, so the file on disk never received the fourth line, and cat shows the three lines that were saved before.',
    },
    checks: [
      {
        id: 'ztt-0-5-r2-write-out-before-exit-q1',
        prompt:
          'You fixed a typo in menu.txt in nano and left with Ctrl+X. When you print the file with cat menu.txt, the typo is still there. What is the most likely reason?',
        options: [
          {
            id: 'a',
            label: 'cat reads nano’s buffer, and the buffer still held the old text.',
            correct: false,
            explanation:
              'cat reads the file on disk and knows nothing about nano’s buffer. The fix was in the buffer; the file is what cat shows.',
          },
          {
            id: 'b',
            label: 'Ctrl+X saved the fix, so the shell is showing an older copy.',
            correct: false,
            explanation:
              'Exit does not save. Saving and leaving are separate commands, and nano asks about unsaved changes before it exits; answering no keeps the file as it was.',
          },
          {
            id: 'c',
            label: 'You left without writing the buffer out, so the file never changed.',
            correct: true,
            explanation:
              'Typed text stays in nano’s buffer until Write Out writes it to the file. Leaving without saving discards the buffer and leaves the file on disk unchanged.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SAVING.anchor,
    parentSectionTitle: SECTION_SAVING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NANO_MAN, NANORC_MAN, CAT_MANUAL],
  },
  {
    id: 'ztt-0-5-r2-shebang',
    number: 3,
    title: 'The First Line Picks the Interpreter',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You type the same few commands every morning and want to run them all with one command instead. A script is a text file of commands that run in sequence: you write them once and run them whenever you need them. When you start a script directly with ./name, two separate things matter. The first line, #!/bin/bash, called the shebang, tells Linux to use Bash to interpret the file. Execute permission decides whether the file may be run directly at all. Running it as bash name chooses Bash yourself, and then Bash only needs to read the file. The .sh at the end of a name does neither job: it is part of the name, nothing more.',
    workedExample: {
      title: 'A short script, line by line',
      language: 'bash',
      code:
        '#!/bin/bash\n' +
        'echo "Today\'s date is: $(date)"\n' +
        'echo "You are logged in as: $(whoami)"',
      takeaway:
        'The first line picks Bash for direct runs; each echo then prints its text, with $(date) and $(whoami) replaced by the output of those commands.',
    },
    checks: [
      {
        id: 'ztt-0-5-r2-shebang-q1',
        prompt:
          'A script with no shebang works when you run bash backup.sh. You want ./backup.sh to use Bash too. What makes that explicit?',
        options: [
          {
            id: 'a',
            label: 'Add #!/bin/bash as the first line of the file.',
            correct: true,
            explanation:
              'The shebang on the first line tells Linux which interpreter runs the file when you start it directly. Execute permission is the other thing a direct run needs.',
          },
          {
            id: 'b',
            label: 'Rename the file so that its name ends in .sh.',
            correct: false,
            explanation:
              'A name ending in .sh does not choose an interpreter or make a file executable. The #! line chooses the interpreter for a direct run.',
          },
          {
            id: 'c',
            label: 'Run chmod u+x, which also picks Bash as the interpreter.',
            correct: false,
            explanation:
              'chmod u+x adds execute permission and nothing else. A direct run needs execute permission and an interpreter, and the #! line names the interpreter.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SCRIPT.anchor,
    parentSectionTitle: SECTION_SCRIPT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_MANUAL, SHEBANG_DOC, EXECVE_MAN],
  },
  {
    id: 'ztt-0-5-r2-execute-bit',
    number: 4,
    title: 'Permission Denied on Your Own Script',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You save a new script, run ./backup.sh, and get Permission denied. The file exists and its commands may be fine, but a newly saved file can lack execute permission, and running it directly needs that permission. Look before you change anything: ls -l shows the mode, and in the first group of three permission characters after the file type, an x means the owner may execute the file. If it is missing on your own practice script, chmod u+x adds execute permission for the owner; the group and other permissions stay the same. A quote without its partner is a different problem, which Bash reports as a syntax error.',
    workedExample: {
      title: 'Read the mode, then add one bit',
      language: 'text',
      code:
        './backup.sh            Permission denied\n' +
        'ls -l backup.sh        -rw-r--r--   (owner: rw-, no x)\n' +
        'chmod u+x backup.sh\n' +
        'ls -l backup.sh        -rwxr--r--   (owner: rwx)',
      takeaway:
        'The owner’s triplet gained an execute bit while the group and other triplets stayed the same, so the script can now be run directly.',
    },
    checks: [
      {
        id: 'ztt-0-5-r2-execute-bit-q1',
        prompt:
          'Your practice script greet.sh fails with Permission denied when you run ./greet.sh, and ls -l shows -rw-rw-r--. What is the focused fix?',
        options: [
          {
            id: 'a',
            label: 'Reopen it in nano and look for a quote without a partner.',
            correct: false,
            explanation:
              'An unbalanced quote gives a syntax error from Bash, which is a different layer. Here the file was never allowed to start, and the mode shows why.',
          },
          {
            id: 'b',
            label: 'Rewrite the commands inside, since they must be failing.',
            correct: false,
            explanation:
              'The commands never ran: the access error stopped the script before it started. Checking the commands comes after the file can be executed.',
          },
          {
            id: 'c',
            label: 'Run chmod u+x greet.sh, then try ./greet.sh again.',
            correct: true,
            explanation:
              'The owner’s triplet rw- has no x, so direct execution is refused. chmod u+x adds execute permission for the owner, and the script can then start.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SCRIPT.anchor,
    parentSectionTitle: SECTION_SCRIPT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [EXECVE_MAN, LS_SPEC, SETTING_PERMISSIONS, BASH_MANUAL],
  },
];

export const ZTT_MODULE_0_5_PACK: DailyPack = {
  id: 'ztt-module-0.5',
  title: 'Editing Files',
  subtitle: 'Change a file safely with nano, save it for real, and get a first script running.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.5: Editing Files',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
