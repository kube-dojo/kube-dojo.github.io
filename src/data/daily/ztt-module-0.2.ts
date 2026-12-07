/**
 * Daily Dojo pack for Zero to Terminal Module 0.2 (What is a Terminal?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.2 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal/';
const LAB_ID = 'Your First Terminal Session';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-your-first-terminal-session`;

const SECTION_INTERFACES = {
  anchor: 'gui-and-terminal-two-interfaces-different-strengths',
  title: 'GUI and Terminal: Two Interfaces, Different Strengths',
};
const SECTION_PROMPT = {
  anchor: 'opening-the-terminal-and-reading-the-prompt',
  title: 'Opening the Terminal and Reading the Prompt',
};
const SECTION_INFO = {
  anchor: 'your-first-information-commands',
  title: 'Your First Information Commands',
};
const SECTION_QUOTING = {
  anchor: 'command-structure-and-quoting',
  title: 'Command Structure and Quoting',
};

const MDN_COMMAND_LINE_SOURCE = {
  title: 'MDN: Command line crash course (source)',
  url: 'https://raw.githubusercontent.com/mdn/content/main/files/en-us/learn_web_development/getting_started/environment_setup/command_line/index.md',
};
const MDN_COMMAND_LINE = {
  title: 'MDN: Command line crash course',
  url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Command_line',
};
const BASH_MAN = {
  title: 'bash(1) manual page',
  url: 'https://manpages.debian.org/stable/bash/bash.1.en.html',
};
const VISIO_FLOWCHART = {
  title: 'Microsoft Support: Create a basic flowchart in Visio',
  url: 'https://support.microsoft.com/en-gb/visio/create-a-basic-flowchart-in-visio?nochrome=true',
};
const GRAFANA_TIME = {
  title: 'Grafana documentation: Read time series',
  url: 'https://grafana.com/docs/learning-paths/explore-time-series/read-time/',
};
const TERMINAL_PROMPT = {
  title: 'Apple Support: Terminal window prompt',
  url: 'https://support.apple.com/en-tm/guide/terminal/apd5265185d-f365-44cb-8b09-71a064a42125/mac',
};
const WINDOWS_TERMINAL_FAQ = {
  title: 'Microsoft Learn: Windows Terminal FAQ',
  url: 'https://learn.microsoft.com/en-us/windows/terminal/faq',
};
const WINDOWS_TERMINAL = {
  title: 'Microsoft Learn: Windows Terminal',
  url: 'https://learn.microsoft.com/en-us/windows/terminal/',
};
const WHOAMI_MAN = {
  title: 'whoami(1) manual page',
  url: 'https://man7.org/linux/man-pages/man1/whoami.1.html',
};
const HOSTNAME_MAN = {
  title: 'hostname(1) manual page',
  url: 'https://manpages.debian.org/trixie/hostname/hostname.1.en.html',
};
const PSREADLINE = {
  title: 'Microsoft Learn: PSReadLine functions',
  url: 'https://learn.microsoft.com/en-us/powershell/module/psreadline/about/about_psreadline_functions?view=powershell-7.5',
};
const TERMIOS_MAN = {
  title: 'termios(3) manual page',
  url: 'https://man7.org/linux/man-pages/man3/termios.3.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-2-r2-pick-the-interface',
    number: 1,
    title: 'Pick the Interface for the Job',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Say you have to rename hundreds of files with the same naming rule. In a graphical interface you would click through them one by one; in a terminal, one short loop can apply the rule to each file. That is the real difference between the two. A terminal is strong at precise commands that you can save, review and run again, because a command is just text. A graphical interface is strong where pictures carry the meaning, such as drawing a diagram or reading a chart that shows when traffic rises and falls. Neither one is better in general: pick the one that fits the task, and use both in the same workflow when that helps.',
    workedExample: {
      title: 'Three tasks, two interfaces',
      language: 'text',
      code:
        'Rename 300 files with one naming rule  -> terminal: one loop, the same rule for each file\n' +
        'Draw an architecture diagram          -> GUI: shape and layout are the work\n' +
        'See when traffic rose during the day  -> GUI: a time-series chart shows it',
      takeaway:
        'The terminal wins the task that repeats one exact step many times, and the graphical interface wins the tasks where the picture is the point.',
    },
    checks: [
      {
        id: 'ztt-0-2-r2-pick-the-interface-q1',
        prompt: 'For which of these tasks is the terminal the better place to start?',
        options: [
          {
            id: 'a',
            label: 'Arranging shapes and spacing in a network diagram.',
            correct: false,
            explanation:
              'When shape, spacing and layout are the actual work, as in a diagram, a graphical tool fits better. The terminal is strong at precise, repeatable commands, not at drawing.',
          },
          {
            id: 'b',
            label: 'Repeating the same file operation on 200 files.',
            correct: true,
            explanation:
              'Repeating one file operation many times is where a command or script avoids repetitive clicking. A loop applies the same step to each file; check the targets before you run it.',
          },
          {
            id: 'c',
            label: 'Seeing on a chart when traffic rose and fell today.',
            correct: false,
            explanation:
              'A time-series chart in a graphical dashboard shows when traffic rises and falls. Here the picture carries the meaning, so the graphical view is the better start.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_INTERFACES.anchor,
    parentSectionTitle: SECTION_INTERFACES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [MDN_COMMAND_LINE_SOURCE, MDN_COMMAND_LINE, BASH_MAN, VISIO_FLOWCHART, GRAFANA_TIME],
  },
  {
    id: 'ztt-0-2-r2-prompt-cue',
    number: 2,
    title: 'The Prompt Is Not Part of the Command',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You copy a line from a guide, paste it into your terminal, and get an error. Often the cause is the first character. The prompt is the text the shell shows when it is ready for your next command, and it usually ends in a symbol: `$` in many Linux and WSL shells, `%` in zsh on a Mac. Guides, including this course, sometimes print that symbol in front of a command so you can tell the prompt from the command. It is a cue, not something to type. If a guide shows `$ echo "Hello"`, you type only `echo "Hello"`; copying the `$` as well can make the shell report an error.',
    workedExample: {
      title: 'What the guide shows and what you type',
      language: 'text',
      code:
        'Guide shows:   $ echo "Hello"\n' +
        'You type:      echo "Hello"\n' +
        'Shell prints:  Hello',
      takeaway:
        'The `$` was the guide’s picture of the prompt; the command starts after it, so only `echo "Hello"` goes into your terminal.',
    },
    checks: [
      {
        id: 'ztt-0-2-r2-prompt-cue-q1',
        prompt:
          'A guide shows `$ whoami`. You pasted that line into your terminal exactly as shown, and the shell printed an error. What should you change?',
        options: [
          {
            id: 'a',
            label: 'Wrap the whole line in quotes, as `"$ whoami"`.',
            correct: false,
            explanation:
              'Quotes group text into one argument, so the shell would look for one command named `$ whoami`, prompt symbol included. The `$` has to go, not be wrapped.',
          },
          {
            id: 'b',
            label: 'Type the command name in capitals, as `Whoami`.',
            correct: false,
            explanation:
              'Bash looks up a command name exactly as typed, so `Whoami` is not the `whoami` command. Keep the name as shown and remove the leading `$`.',
          },
          {
            id: 'c',
            label: 'Delete the leading `$` and the space after it.',
            correct: true,
            explanation:
              'The `$` is a prompt cue, not part of the command. Copying it in can make the shell report an error, so type only `whoami`.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PROMPT.anchor,
    parentSectionTitle: SECTION_PROMPT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_MAN, TERMINAL_PROMPT],
  },
  {
    id: 'ztt-0-2-r2-which-machine',
    number: 3,
    title: 'Check Which Machine You Are On',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'With two terminal windows open, it is easy to type into the wrong one. One window may be your own laptop and another a practice machine, or even a production server. The prompt often shows a user and a machine name, which helps, but prompts can be customised, so the label alone is not proof. Two read-only commands answer the question directly: `whoami` prints the user account running the shell, and `hostname` prints the machine name. Run them before a command that should only reach one machine. The account matters as well, because it affects which files you may change.',
    workedExample: {
      title: 'Two windows during a practice lab',
      language: 'text',
      code:
        'Window 1 prompt:  alex@laptop ~ $\n' +
        'Window 2 prompt:  alex@training-vm /tmp $\n' +
        'In window 2:      whoami    -> alex\n' +
        '                  hostname  -> training-vm',
      takeaway:
        'The prompt of window 2 points at the practice machine, and `whoami` and `hostname` confirm it before you run anything there.',
    },
    checks: [
      {
        id: 'ztt-0-2-r2-which-machine-q1',
        prompt:
          'Your prompt shows `alex@lab-02`, and you are about to run a cleanup command meant only for that practice machine. What do you do first?',
        options: [
          {
            id: 'a',
            label: 'Run `whoami` and `hostname` and read what they print.',
            correct: true,
            explanation:
              'They report the account and the machine name directly. A prompt label is a useful clue, but prompts can be customised, so confirm before you act.',
          },
          {
            id: 'b',
            label: 'Go ahead, since the prompt already names `lab-02`.',
            correct: false,
            explanation:
              'Prompts can be customised, so a label is a clue rather than proof. Confirm the session with `whoami` and `hostname` before changing anything.',
          },
          {
            id: 'c',
            label: 'Go ahead, since this window runs on your own laptop.',
            correct: false,
            explanation:
              'Different terminal windows or tabs can be connected to different local or remote machines. Check which session this one uses before you act.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_INFO.anchor,
    parentSectionTitle: SECTION_INFO.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WINDOWS_TERMINAL_FAQ, BASH_MAN, WHOAMI_MAN, HOSTNAME_MAN, WINDOWS_TERMINAL],
  },
  {
    id: 'ztt-0-2-r2-unfinished-quote',
    number: 4,
    title: 'When the Prompt Turns Into `>`',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You press Enter, and instead of your normal prompt the terminal shows a bare `>` on a new line. Nothing seems to happen. The usual cause is a quote you opened and never closed: quotes group text into one argument, so an opening quote without its closing partner leaves the command unfinished, and the shell waits for the rest. That waiting prompt is called a continuation prompt; Bash shows `>`, and zsh can show `dquote>`. You have two ways out: type the missing closing quote and press Enter, or press Ctrl+C, with no text selected, to throw the unfinished line away. Then compare the display with your normal prompt.',
    workedExample: {
      title: 'A missing closing quote in Bash',
      language: 'text',
      code:
        'You type:      echo "Meeting at three\n' +
        'Terminal:      >\n' +
        'You press:     Ctrl+C (no text selected)\n' +
        'Terminal:      your normal prompt returns\n' +
        'You type:      echo "Meeting at three"\n' +
        'Shell prints:  Meeting at three',
      takeaway:
        'The `>` meant the shell was still waiting for the closing quote; Ctrl+C threw the unfinished line away, and the corrected command with both quotes ran.',
    },
    checks: [
      {
        id: 'ztt-0-2-r2-unfinished-quote-q1',
        prompt:
          'In Bash you type `echo "Lunch is at noon` and press Enter. The terminal shows `>` instead of your normal prompt. What is going on?',
        options: [
          {
            id: 'a',
            label: 'The command is still running and printing its output.',
            correct: false,
            explanation:
              'A running command keeps printing output without the prompt. Here the prompt changed to `>` right after an opening quote, so the shell is waiting for input.',
          },
          {
            id: 'b',
            label: 'The `>` is an error, and the command has been lost.',
            correct: false,
            explanation:
              'The `>` signals unfinished input, not an error. You can still finish the quote and press Enter, or cancel with Ctrl+C.',
          },
          {
            id: 'c',
            label: 'The shell is waiting for the closing quote to finish the line.',
            correct: true,
            explanation:
              'An opening quote without its partner leaves the command unfinished, so Bash shows its continuation prompt `>`. Close the quote or press Ctrl+C with no text selected.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_QUOTING.anchor,
    parentSectionTitle: SECTION_QUOTING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_MAN, PSREADLINE, TERMIOS_MAN],
  },
];

export const ZTT_MODULE_0_2_PACK: DailyPack = {
  id: 'ztt-module-0.2',
  title: 'What Is a Terminal?',
  subtitle: 'Read the prompt, check where you are, and get unstuck when the terminal waits.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.2: What is a Terminal?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
