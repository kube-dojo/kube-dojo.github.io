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
        prompt:
          'Your team has three jobs this week. For which one is the terminal the better place to start?',
        options: [
          {
            id: 'a',
            label: 'Adjusting box spacing in a flowchart for slides.',
            correct: false,
            explanation:
              'When shape, spacing and layout are the actual work, as in a flowchart, a graphical tool fits better. The terminal is strong at precise, repeatable commands, not at drawing.',
          },
          {
            id: 'b',
            label: 'Moving each of 150 log files into a dated folder.',
            correct: true,
            explanation:
              'Repeating the same file operation many times is where a command or script avoids repetitive clicking. One rule applied to each file does the job; check the targets before you run it.',
          },
          {
            id: 'c',
            label: 'Spotting the busiest hour on a dashboard chart.',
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
          'A guide written on a Mac shows `% hostname`. Your terminal on Linux shows a prompt that ends in `$`. What do you type?',
        options: [
          {
            id: 'a',
            label: 'The line with `$` in place of `%`.',
            correct: false,
            explanation:
              'Your own prompt symbol is not typed either: the shell shows it for you. Typing a `$` in front of the command can make the shell report an error.',
          },
          {
            id: 'b',
            label: 'The whole line, `%` included.',
            correct: false,
            explanation:
              'The `%` is the prompt cue of zsh on a Mac, not part of the command. Copying a prompt symbol in can make the shell report an error.',
          },
          {
            id: 'c',
            label: 'Only the command after the `%`.',
            correct: true,
            explanation:
              'A `$` or `%` at the start of a guide’s line shows where the shell was ready for input. The command starts after it, so you type the command name alone.',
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
          'Your prompt reads `alex@lab-02`, but `hostname` in that window prints `alex-laptop`. Which machine will a command typed in this window run on?',
        options: [
          {
            id: 'a',
            label: '`lab-02`, which the prompt label shows.',
            correct: false,
            explanation:
              'Prompts can be customised, so a label is a clue rather than proof. `hostname` checks the session directly, and here it names a different machine.',
          },
          {
            id: 'b',
            label: 'The laptop, which `hostname` reports.',
            correct: true,
            explanation:
              '`hostname` prints the name of the machine this shell runs on. The prompt label can be customised, so when the two disagree, trust the command.',
          },
          {
            id: 'c',
            label: 'Unknown until `whoami` names the machine.',
            correct: false,
            explanation:
              '`whoami` prints the user account running the shell, not the machine. `hostname` is the command that gives the machine name, and it has already answered.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_INFO.anchor,
    parentSectionTitle: SECTION_INFO.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WINDOWS_TERMINAL_FAQ, BASH_MAN, WHOAMI_MAN, HOSTNAME_MAN],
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
          'In zsh you type `echo "Done` and press Enter. The terminal now shows `dquote>`, and you want to keep the command rather than retype it. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Wait, because the command is still running.',
            correct: false,
            explanation:
              'A running command prints output without your prompt. `dquote>` is zsh’s continuation prompt: the shell is waiting for more input, not running anything.',
          },
          {
            id: 'b',
            label: 'Type the missing `"` and press Enter.',
            correct: true,
            explanation:
              'An opening quote without its partner leaves the command unfinished, and zsh shows `dquote>` while it waits. Typing the closing quote finishes the line.',
          },
          {
            id: 'c',
            label: 'Press Ctrl+C, which finishes and runs the line.',
            correct: false,
            explanation:
              'Ctrl+C, with no text selected, throws the unfinished line away instead of running it. Use it when you want to start over, not to keep the command.',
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
