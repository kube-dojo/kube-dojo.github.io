import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.5-editing-files/';
const LAB_ID = 'Kitchen Memo Board';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-kitchen-memo-board`;

const COREUTILS_CAT = {
  title: 'GNU Coreutils manual: cat invocation',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html',
};
const COREUTILS_PWD = {
  title: 'GNU Coreutils manual: pwd invocation',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html',
};
const NANO_EDITING = {
  title: 'Debian nano(1) manual: editing',
  url: 'https://manpages.debian.org/bookworm/nano/nano.1.en.html#EDITING',
};
const NANO_WRITE_OUT = {
  title: 'Debian nanorc(5) manual: Write Out and Exit',
  url: 'https://manpages.debian.org/bookworm/nano/nanorc.5.en.html',
};
const BASH_SUBSTITUTION = {
  title: 'Bash Reference Manual: command substitution',
  url: 'https://www.gnu.org/software/bash/manual/bash.html#Command-Substitution',
};
const BASH_SCRIPTS = {
  title: 'Bash Reference Manual: shell scripts',
  url: 'https://www.gnu.org/software/bash/manual/bash.html#Shell-Scripts',
};
const LINUX_EXECVE = {
  title: 'Linux execve(2): interpreter scripts and permission errors',
  url: 'https://man7.org/linux/man-pages/man2/execve.2.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-5-confirm-the-saved-file',
    number: 1,
    title: 'Save the Edit and Verify the File',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Before opening a practice file by its relative name, use pwd to check your working directory. In nano, Write Out writes the buffer to the filename you confirm. Use Exit to return to the shell, then use cat to display the short file from disk. Compare its contents with the text you meant to save.',
    workedExample: {
      title: 'Verify the pantry note after editing',
      language: 'text',
      code: '$ pwd\n/home/lee/kubedojo-editing\n\nIn nano, add "Count the clean trays." on the second line.\nChoose Write Out, confirm memo.txt, then choose Exit.\n\n$ cat memo.txt\nCheck the pantry before opening.\nCount the clean trays.',
      takeaway:
        'The first line of output identifies the directory. The two lines from cat let you confirm the file contains the note and the follow-up you expected.',
    },
    checks: [
      {
        id: 'ztt-0-5-confirm-the-saved-file-q1',
        prompt: 'The edit belongs in /home/lee/kubedojo-editing. After exiting, pwd prints /tmp and cat memo.txt shows your new text. What should you verify next?',
        options: [
          { id: 'a', label: 'Read memo.txt from the intended workspace.', correct: true, explanation: 'The output confirms the contents of /tmp/memo.txt. Read the file in the intended directory to check whether the edit landed there.' },
          { id: 'b', label: 'Count the edit as complete because cat printed the new text.', correct: false, explanation: 'The output shows what was saved at the path you gave cat. Your current directory points that relative name at the practice copy in /tmp.' },
        ],
      },
    ],
    parentAnchor: 'verify-and-reopen-files-deliberately',
    parentSectionTitle: 'Verify and Reopen Files Deliberately',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NANO_WRITE_OUT, COREUTILS_CAT, COREUTILS_PWD],
  },
  {
    id: 'ztt-0-5-move-a-line',
    number: 2,
    title: 'Move a Line in Nano',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'With the key bindings shown in the lesson, Ctrl+K cuts the current line and Ctrl+U pastes the cut text at the cursor. To move one whole line, place the cursor at the start of that line, cut it, then place the cursor at the start of the destination line and paste. Check the surrounding lines before you save.',
    workedExample: {
      title: 'Put the opening check first',
      language: 'text',
      code: 'Start with:\nCount the trays.\nCheck the pantry.\n\nCut the second line. Move to the start of the first line and paste.\n\nResult:\nCheck the pantry.\nCount the trays.',
      takeaway:
        'The cut removes the pantry line from its original place. Pasting at the beginning of the first line puts the pantry check before the tray count.',
    },
    checks: [
      {
        id: 'ztt-0-5-move-a-line-q1',
        prompt: 'You have cut one line and moved the cursor to where it belongs. With the lesson key bindings, what pastes it?',
        options: [
          { id: 'a', label: 'Ctrl+K', correct: false, explanation: 'Ctrl+K cuts the line under the cursor. At the destination, you want to insert the line you already cut.' },
          { id: 'b', label: 'Ctrl+U', correct: true, explanation: 'Ctrl+U inserts the cut text where the cursor now sits.' },
        ],
      },
    ],
    parentAnchor: 'move-around-search-cut-and-paste',
    parentSectionTitle: 'Move Around, Search, Cut, and Paste',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NANO_EDITING],
  },
  {
    id: 'ztt-0-5-insert-command-output',
    number: 3,
    title: 'Put a Command Result Inside a Line',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Inside a double-quoted Bash string, $(command) runs the command and inserts its output. Use this when a saved script should report something about the current run. For example, $(pwd) fills in the working directory each time the line runs. Predict what echo receives by replacing that expression with the text pwd prints.',
    workedExample: {
      title: 'Label the working directory in a script',
      language: 'text',
      code: 'Script line:\n  echo "Working directory: $(pwd)"\n\nRun from /home/lee/kubedojo-editing:\n  Working directory: /home/lee/kubedojo-editing',
      takeaway:
        'The label comes from the saved script. Bash runs pwd and fills in the path before echo prints the line.',
    },
    checks: [
      {
        id: 'ztt-0-5-insert-command-output-q1',
        prompt: 'You run the same script by absolute path from /tmp. What does that line print?',
        options: [
          { id: 'a', label: 'Working directory: /tmp', correct: true, explanation: 'The pwd substitution reports the working directory at the time the line runs.' },
          { id: 'b', label: 'Working directory: /home/lee/kubedojo-editing', correct: false, explanation: 'That directory contains the script. The substitution uses the working directory for this run, which is /tmp.' },
        ],
      },
    ],
    parentAnchor: 'write-your-first-script',
    parentSectionTitle: 'Write Your First Script',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_SUBSTITUTION, COREUTILS_PWD],
  },
  {
    id: 'ztt-0-5-choose-how-to-start-a-script',
    number: 4,
    title: 'Distinguish Reading From Direct Execution',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'For a readable practice script, bash report.sh tells Bash to open and interpret the file. With ./report.sh you ask Linux to execute the file directly. That route needs execute permission and uses the interpreter named in the shebang. Look at the access requirements for the command you ran before you change the script itself.',
    workedExample: {
      title: 'Predict both commands for a file you own',
      language: 'text',
      code: 'report.sh starts with #!/bin/bash and contains echo "Ready".\nFile mode: -rw-r--r--\n\nbash report.sh  -> Ready\n./report.sh     -> Permission denied',
      takeaway:
        'The owner can read the script, so Bash can run its commands when given the filename. The missing execute bit blocks the direct form.',
    },
    checks: [
      {
        id: 'ztt-0-5-choose-how-to-start-a-script-q1',
        prompt: 'The script above prints Ready through bash report.sh. Why can ./report.sh still fail?',
        options: [
          { id: 'a', label: 'Linux requires the .bash filename extension.', correct: false, explanation: 'The shebang supplies the interpreter for this script. The access shown in this example is missing execute permission.' },
          { id: 'b', label: 'The file has read permission but lacks execute permission.', correct: true, explanation: 'Bash can read the file when you supply it as an argument. Direct execution requires the execute bit as well.' },
        ],
      },
    ],
    parentAnchor: 'write-your-first-script',
    parentSectionTitle: 'Write Your First Script',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_SCRIPTS, LINUX_EXECVE],
  },
];

export const ZTT_MODULE_0_5_PACK: DailyPack = {
  id: 'ztt-module-0.5',
  title: 'Editing Files',
  subtitle: 'Verify a saved edit, move a line and run a short Bash script.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.5: Editing Files',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
