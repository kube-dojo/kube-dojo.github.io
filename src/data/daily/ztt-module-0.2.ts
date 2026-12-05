import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal/';
const LAB_ID = 'Your First Terminal Session';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-your-first-terminal-session`;

const BASH_PROMPTING = {
  title: 'GNU Bash manual: Bash variables, including the PS1 and PS2 prompt strings',
  url: 'https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html',
};
const PTY = {
  title: 'Linux man-pages: pty(7), the pseudoterminal a terminal application uses',
  url: 'https://man7.org/linux/man-pages/man7/pty.7.html',
};
const POWERSHELL_PROMPTS = {
  title: 'PowerShell documentation: about_Prompts',
  url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_prompts?view=powershell-7.5',
};
const POWERSHELL_SCRIPTS = {
  title: 'PowerShell documentation: about_Scripts',
  url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_scripts?view=powershell-7.5',
};
const POSIX_MV = {
  title: 'POSIX mv utility',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mv.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-2-terminal-shell-prompt',
    number: 1,
    title: 'Name the Terminal, the Shell, and the Prompt',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Three words describe one window. The terminal displays text and accepts what you type. The shell is the program that reads and runs the commands you enter there. The prompt is the text the shell shows when it is ready for more input. Keeping the three apart tells you where to look when something seems stuck: the window may be fine while the shell is still busy, and the prompt is the signal that it is ready again.',
    workedExample: {
      title: 'Label one macOS window',
      language: 'text',
      code: 'Last login: Mon Mar 23 10:15:00 on ttys000\nyourname@your-mac ~ %',
      takeaway:
        'The window is the terminal. The first line is an informational message. The second line is the prompt that the shell, normally zsh on macOS, prints when it is ready, so the next command goes after the "%".',
    },
    checks: [
      {
        id: 'ztt-0-2-terminal-shell-prompt-q1',
        prompt: 'You press Enter, text appears, and no prompt comes back. Which part has not signalled that it is ready?',
        options: [
          { id: 'a', label: 'The shell, because the prompt is the text it shows when it is ready.', correct: true, explanation: 'The terminal is still displaying text. The missing prompt means the shell is not yet waiting for your next command.' },
          { id: 'b', label: 'The terminal, because it stopped displaying text.', correct: false, explanation: 'The terminal just displayed the output. The ready signal you are missing is the shell’s prompt.' },
        ],
      },
    ],
    parentAnchor: 'what-youll-be-able-to-do',
    parentSectionTitle: "What You'll Be Able to Do",
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PTY, BASH_PROMPTING],
  },
  {
    id: 'ztt-0-2-prompt-cue',
    number: 2,
    title: 'Read the Prompt Symbol as a Signal',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A prompt can be as small as one symbol. In a Bash example, a single "$" shows that the shell is ready. Lessons sometimes print that symbol at the start of an example line to separate the prompt from the command. The symbol is a cue, not part of what you type. PowerShell prompts look different, for example "PS C:\\Users\\Learner>", and there the ">" belongs to the normal prompt.',
    workedExample: {
      title: 'Type only the command',
      language: 'text',
      code: 'Lesson line: $ echo "Hello"\nYou type:    echo "Hello"',
      takeaway:
        'Leave out the leading "$" and the space after it. If you paste the "$", the shell can read it as a command name and report that it cannot find it.',
    },
    checks: [
      {
        id: 'ztt-0-2-prompt-cue-q1',
        prompt: "A lesson shows this line: $ echo 'Hello, World!' What should you type at your own prompt?",
        options: [
          { id: 'a', label: "echo 'Hello, World!'", correct: true, explanation: 'The "$" is the prompt cue the lesson printed. The command starts at echo.' },
          { id: 'b', label: "$ echo 'Hello, World!'", correct: false, explanation: 'Copying the cue makes "$" the first word, and the shell can report that it cannot find a command with that name.' },
        ],
      },
    ],
    parentAnchor: 'opening-the-terminal-and-reading-the-prompt',
    parentSectionTitle: 'Opening the Terminal and Reading the Prompt',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_PROMPTING, POWERSHELL_PROMPTS],
  },
  {
    id: 'ztt-0-2-commands-are-text',
    number: 3,
    title: 'Keep Commands as Text You Can Rerun',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A command is text. You can save it in a note or a script, read it again, and run it again. A script is a text file that contains commands. That is a strength a graphical interface does not give you for free: clicks are hard to write down, while a command line can be copied exactly. Repeating is not automatic, though. Before you rerun a saved command, check that its effects and its target are still the ones you want.',
    workedExample: {
      title: 'A command journal entry',
      language: 'text',
      code: "Command: echo 'Terminal check'\nOutput:  Terminal check\nWhy:     confirm the shell prints what I type",
      takeaway:
        'The entry records the exact command, a short sample of its output, and why you ran it. Someone else can read it, run the same text, and compare the result.',
    },
    checks: [
      {
        id: 'ztt-0-2-commands-are-text-q1',
        prompt: 'You find a saved command in last week’s notes. What do you check before running it again?',
        options: [
          { id: 'a', label: 'That its effects and target are still appropriate.', correct: true, explanation: 'Saved text runs exactly as written, so confirm what it will act on before you press Enter.' },
          { id: 'b', label: 'Nothing: a saved command always does the same safe thing.', correct: false, explanation: 'The text is the same, but the files, machine, or account it acts on may have changed.' },
        ],
      },
    ],
    parentAnchor: 'gui-and-terminal-two-interfaces-different-strengths',
    parentSectionTitle: 'GUI and Terminal: Two Interfaces, Different Strengths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POWERSHELL_SCRIPTS, BASH_PROMPTING],
  },
  {
    id: 'ztt-0-2-uniform-rename',
    number: 4,
    title: 'Choose the Terminal for One Rule Applied Many Times',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Some tasks repeat one rule many times, such as renaming hundreds of files the same way. A shell loop can apply one naming rule to each file, which is tedious to do by clicking. The same power needs care: a rename can overwrite a file that already has the new name. Check the proposed names and any existing files before renaming, and use a graphical interface when the task is visual or exploratory.',
    workedExample: {
      title: 'Read a loop without running it',
      language: 'text',
      code: 'for f in *.txt; do mv "$f" "backup_$f"; done',
      takeaway:
        'The naming rule is "backup_$f": it builds each destination by putting backup_ before the old name. Read it as an illustration for now; the loop can overwrite existing backup_ files.',
    },
    checks: [
      {
        id: 'ztt-0-2-uniform-rename-q1',
        prompt: 'You must rename 300 report files by adding the same prefix. Which interface fits, and what do you check first?',
        options: [
          { id: 'a', label: 'The terminal; check the proposed names and any existing files first.', correct: true, explanation: 'One rule applied to every file suits a shell loop, and checking first avoids overwriting a file that already has a new name.' },
          { id: 'b', label: 'A graphical file manager, renaming each file by hand.', correct: false, explanation: 'Three hundred identical edits by hand are slow and easy to get wrong; the uniform rule is what the terminal is good at.' },
        ],
      },
    ],
    parentAnchor: 'gui-and-terminal-two-interfaces-different-strengths',
    parentSectionTitle: 'GUI and Terminal: Two Interfaces, Different Strengths',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POSIX_MV],
  },
];

export const ZTT_MODULE_0_2_PACK: DailyPack = {
  id: 'ztt-module-0.2',
  title: 'What Is a Terminal?',
  subtitle: 'Tell the terminal, the shell, and the prompt apart, and decide when a command beats a click.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.2: What is a Terminal?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
