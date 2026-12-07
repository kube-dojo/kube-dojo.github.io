/**
 * Daily Dojo pack for Zero to Terminal Module 0.9 (Software and Packages), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.9 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.9-software-and-packages/';
const LAB_ID = 'Your First Software Installations';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-your-first-software-installations`;

const SECTION_SUDO = {
  anchor: 'privilege-trust-and-sudo',
  title: 'Privilege, Trust, and `sudo`',
};
const SECTION_DEPENDENCIES = {
  anchor: 'dependencies-and-version-constraints',
  title: 'Dependencies and Version Constraints',
};
const SECTION_LIFECYCLE = {
  anchor: 'installing-updating-removing-and-searching',
  title: 'Installing, Updating, Removing, and Searching',
};
const SECTION_METADATA = {
  anchor: 'reading-package-metadata',
  title: 'Reading Package Metadata',
};

const APT_PRIVATE_MAIN = {
  title: 'APT source code: apt-private/private-main.cc',
  url: 'https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-main.cc',
};
const APT_DEBSYSTEM = {
  title: 'APT source code: apt-pkg/deb/debsystem.cc',
  url: 'https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/deb/debsystem.cc',
};
const APT_PRIVATE_SHOW = {
  title: 'APT source code: apt-private/private-show.cc',
  url: 'https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc',
};
const SUDO_MAN = {
  title: 'Debian manual page: sudo(8)',
  url: 'https://manpages.debian.org/trixie/sudo/sudo.8.en.html',
};
const BREW_INSTALLATION = {
  title: 'Homebrew documentation: Installation',
  url: 'https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md',
};
const BREW_FAQ = {
  title: 'Homebrew documentation: FAQ',
  url: 'https://github.com/Homebrew/brew/blob/7.0.19/docs/FAQ.md',
};
const DEB_CONTROL_MAN = {
  title: 'Debian manual page: deb-control(5)',
  url: 'https://manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html',
};
const APT_GET_MAN = {
  title: 'Debian manual page: apt-get(8)',
  url: 'https://manpages.debian.org/trixie/apt/apt-get.8.en.html',
};
const APT_MAN = {
  title: 'Debian manual page: apt(8)',
  url: 'https://manpages.debian.org/trixie/apt/apt.8.en.html',
};
const DPKG_MAN = {
  title: 'Debian manual page: dpkg(1)',
  url: 'https://manpages.debian.org/trixie/dpkg/dpkg.1.en.html',
};
const BASH_MAN = {
  title: 'Debian manual page: bash(1)',
  url: 'https://manpages.debian.org/trixie/bash/bash.1.en.html',
};
const HTOP_MAN = {
  title: 'Debian manual page: htop(1)',
  url: 'https://manpages.debian.org/trixie/htop/htop.1.en.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-9-r1-when-install-needs-sudo',
    number: 1,
    title: 'When an Install Needs sudo',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Whether you type `sudo` before an install command depends on the package manager. Installing a system package with APT needs root privileges, so on Ubuntu you type `sudo apt install htop`. `sudo` runs the command you put after it as root, when your system’s security policy permits it, and it may ask for your password first. If you run `apt install` as your ordinary user, the install stops with an error. Homebrew on macOS works differently: it installs into its own prefix, and once Homebrew is set up, installing formulae does not need `sudo`. Adding `sudo` to a `brew` command is not a harmless extra. It trusts the owner of the Homebrew prefix, and anyone who can modify Homebrew’s code, to run arbitrary code as root.',
    workedExample: {
      title: 'The same tool on two systems',
      language: 'bash',
      code:
        '# Ubuntu: installing a system package needs root\n' +
        'sudo apt install htop\n' +
        '\n' +
        '# macOS: Homebrew installs formulae without sudo\n' +
        'brew install htop',
      takeaway:
        'Both commands install htop, but only the APT command runs through sudo, because installing a system package needs root; the Homebrew command runs as the account that owns the installation.',
    },
    checks: [
      {
        id: 'ztt-0-9-r1-when-install-needs-sudo-q1',
        prompt: 'A classmate on Ubuntu types `apt install tree` as their ordinary user. What happens?',
        options: [
          {
            id: 'a',
            label: 'APT asks for their password, then installs tree.',
            correct: false,
            explanation:
              'Asking for a password is something `sudo` may do before it runs a command as root. Plain `apt install` runs as the ordinary user, without the root privileges that installing a system package needs.',
          },
          {
            id: 'b',
            label: 'It stops with an error, because it needs root.',
            correct: true,
            explanation:
              'Installing a system package with APT needs root privileges, so run as an ordinary user the install stops with an error. Running it again as `sudo apt install tree` is the fix.',
          },
          {
            id: 'c',
            label: 'tree installs under their own account, like Homebrew.',
            correct: false,
            explanation:
              'This mixes up the two managers. Homebrew installs formulae into its own prefix without `sudo`, but APT installs system packages, and that needs root.',
          },
        ],
      },
      {
        id: 'ztt-0-9-r1-when-install-needs-sudo-q2',
        prompt: 'Your setup notes for a Mac say `sudo brew install tree`. What do you change?',
        options: [
          {
            id: 'a',
            label: 'Keep sudo, since installing software needs root.',
            correct: false,
            explanation:
              'That rule comes from APT system packages. Homebrew formula installs do not need `sudo`, and running `brew` with `sudo` trusts the prefix owner, and anyone who can modify Homebrew’s code, to run arbitrary code as root.',
          },
          {
            id: 'b',
            label: 'Keep sudo, but read the command before you run it.',
            correct: false,
            explanation:
              'Reading the command after `sudo` is a good habit, but formula installs do not need `sudo`, and with it Homebrew’s code would run as root.',
          },
          {
            id: 'c',
            label: 'Drop sudo and run it as the account that owns Homebrew.',
            correct: true,
            explanation:
              'Homebrew’s documentation says formula installation does not require `sudo`, so routine Homebrew commands run as the account that owns the installation.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SUDO.anchor,
    parentSectionTitle: SECTION_SUDO.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [APT_PRIVATE_MAIN, APT_DEBSYSTEM, SUDO_MAN, BREW_INSTALLATION, BREW_FAQ],
  },
  {
    id: 'ztt-0-9-r1-extra-packages-in-the-plan',
    number: 2,
    title: 'Extra Packages in the Plan',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You ask APT for one program, and its plan lists packages you never named. Those extra packages may be ones the program needs. A Debian package lists the packages it needs in its `Depends` field and, in its `Recommends` field, packages found together with it in all but unusual installations. When APT installs a package, it also installs the packages that package requires. So extra packages are not by themselves a reason to cancel, and they are not something to wave through unread either: the plan is your chance to see what the install will add. To preview the plan without changing anything, run `apt-get install -s` followed by the package name. If `apt` asks you to confirm, answering no stops the install.',
    workedExample: {
      title: 'One package asked for, three more planned',
      language: 'text',
      code:
        '$ sudo apt install weather-cli\n' +
        'The following additional packages will be installed:\n' +
        '  dependency-1 dependency-2 dependency-3',
      takeaway:
        'You named one package, and the plan adds three that it may require or recommend, so reading them before you confirm shows what this install puts on your machine.',
    },
    checks: [
      {
        id: 'ztt-0-9-r1-extra-packages-in-the-plan-q1',
        prompt:
          'You install a small weather tool, and APT’s plan adds three packages you did not name, including a networking library. What do you do?',
        options: [
          {
            id: 'a',
            label: 'Read the added packages before you confirm.',
            correct: true,
            explanation:
              'The added packages may be dependencies the tool requires or packages it recommends. The plan is where you see them, so read the list, and answer no if you do not want the install.',
          },
          {
            id: 'b',
            label: 'Cancel, since extra packages mean something is wrong.',
            correct: false,
            explanation:
              'Extra packages alone are not a warning sign. A package can depend on or recommend other packages, and APT installs the ones it requires, so read them instead of cancelling on sight.',
          },
          {
            id: 'c',
            label: 'Confirm without reading, since you chose the tool.',
            correct: false,
            explanation:
              'The plan can include packages that the tool requires and that you did not name. Confirming without reading skips the moment where you can see what will be installed.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DEPENDENCIES.anchor,
    parentSectionTitle: SECTION_DEPENDENCIES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEB_CONTROL_MAN, APT_GET_MAN, APT_MAN],
  },
  {
    id: 'ztt-0-9-r1-refresh-then-upgrade',
    number: 3,
    title: 'Refresh First, Then Decide on Upgrades',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'On Ubuntu and Debian, refreshing the package catalog is its own step. `apt update` downloads package information from all configured sources, and other `apt` commands, such as upgrades and searches, operate on the information it downloaded. After a refresh, `apt list --upgradeable` lists the available upgrades, and you use that list to decide whether you want them on this machine. The two upgrade commands differ in what they may change. `apt upgrade` installs the available upgrades and installs new packages when an upgrade needs them, but it never removes an installed package: an upgrade that would need a removal is not performed. `apt full-upgrade` can remove installed packages to upgrade the system as a whole.',
    workedExample: {
      title: 'Refresh, list, upgrade',
      language: 'bash',
      code:
        'sudo apt update            # download fresh package information\n' +
        'apt list --upgradeable     # list the available upgrades\n' +
        'sudo apt upgrade           # install them without removing packages',
      takeaway:
        'The refresh comes first because the other commands work from the information it downloads, and the list lets you decide before `apt upgrade` changes anything.',
    },
    checks: [
      {
        id: 'ztt-0-9-r1-refresh-then-upgrade-q1',
        prompt:
          'A shared server must keep every package it has installed. You want to install the available upgrades. Which command do you run?',
        options: [
          {
            id: 'a',
            label: '`sudo apt update`',
            correct: false,
            explanation:
              '`apt update` only downloads package information from the configured sources. Installing the upgrades is a separate step.',
          },
          {
            id: 'b',
            label: '`sudo apt full-upgrade`',
            correct: false,
            explanation:
              '`apt full-upgrade` can remove installed packages to upgrade the system as a whole, which this server cannot accept.',
          },
          {
            id: 'c',
            label: '`sudo apt upgrade`',
            correct: true,
            explanation:
              '`apt upgrade` installs available upgrades and can add new packages an upgrade needs, but it never removes an installed package; an upgrade that would need a removal is not performed.',
          },
        ],
      },
      {
        id: 'ztt-0-9-r1-refresh-then-upgrade-q2',
        prompt:
          'Nobody has used an Ubuntu laptop for months, and you want to install the upgrades its package sources offer now. What do you run?',
        options: [
          {
            id: 'a',
            label: '`sudo apt upgrade`, then `sudo apt update`.',
            correct: false,
            explanation:
              'The order matters. Upgrades operate on the package information that `apt update` downloads, so an upgrade run before the refresh works from the information downloaded months ago.',
          },
          {
            id: 'b',
            label: '`sudo apt update`, then `sudo apt upgrade`.',
            correct: true,
            explanation:
              '`apt update` downloads package information from all configured sources, and upgrades operate on that information, so the refresh comes first and the upgrade second.',
          },
          {
            id: 'c',
            label: '`sudo apt update`, then `apt list --upgradeable`.',
            correct: false,
            explanation:
              'The refresh is the right first step, but `apt list --upgradeable` only lists the available upgrades. Installing them is the job of `apt upgrade`.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [APT_MAN],
  },
  {
    id: 'ztt-0-9-r1-remove-purge-autoremove',
    number: 4,
    title: 'Remove, Purge, or Autoremove',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When you no longer need a package, let the package manager remove it instead of deleting its files yourself. `dpkg --verify` compares installed files with the file information in its database, and it can report a file you deleted by hand as `missing`. APT has three removal commands, and each removes something different. `apt remove` removes the package’s packaged data but leaves its modified configuration files behind. `apt purge` also removes those leftover configuration files, but not data or configuration in your home directory. Packages that were installed automatically as dependencies stay after a removal; `apt autoremove` removes the ones that are no longer needed. Read its proposed list before you confirm, since it may include software you still use.',
    workedExample: {
      title: 'Three commands, three reaches',
      language: 'bash',
      code:
        'sudo apt remove package-name   # modified config files stay\n' +
        'sudo apt purge package-name    # also removes those config files\n' +
        'sudo apt autoremove            # removes unneeded automatic dependencies',
      takeaway:
        'Each command reaches a different set of files: remove leaves modified configuration behind, purge removes it too, and autoremove clears automatically installed dependencies that are no longer needed.',
    },
    checks: [
      {
        id: 'ztt-0-9-r1-remove-purge-autoremove-q1',
        prompt:
          'You no longer need `tree` on a shared Ubuntu server, and you want any configuration files it leaves behind gone as well. Which command do you run?',
        options: [
          {
            id: 'a',
            label: '`sudo apt remove tree`',
            correct: false,
            explanation:
              '`apt remove` removes the packaged data but leaves modified configuration files behind, so the leftover files would stay.',
          },
          {
            id: 'b',
            label: '`sudo apt autoremove`',
            correct: false,
            explanation:
              '`apt autoremove` removes automatically installed dependencies that are no longer needed. Removing `tree` together with its leftover configuration files is a job for another command.',
          },
          {
            id: 'c',
            label: '`sudo apt purge tree`',
            correct: true,
            explanation:
              '`apt purge` removes the package and also its leftover configuration files, though not data or configuration in your home directory.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LIFECYCLE.anchor,
    parentSectionTitle: SECTION_LIFECYCLE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DPKG_MAN, APT_MAN],
  },
  {
    id: 'ztt-0-9-r1-which-htop',
    number: 5,
    title: 'Three Questions About One Command',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your `htop` looks different from a teammate’s, and you both say it is installed correctly. Each check answers one question, so pick the command that answers yours. `command -v htop` reports what the shell would use to run the name `htop`, such as the path of an executable file. `htop --version` prints the version that this `htop` reports. `apt-cache policy htop` compares the version installed on your machine with the candidate, the version `apt` would select for installation. On macOS, compare `command -v htop`, `htop --version` and `brew info htop`.',
    workedExample: {
      title: 'Three commands on Ubuntu',
      language: 'bash',
      code:
        'command -v htop          # what the shell runs for the name htop\n' +
        'htop --version           # the version this htop reports\n' +
        'apt-cache policy htop    # installed and candidate versions in APT',
      takeaway:
        'The three commands answer three different questions: which file the shell runs, which version it reports, and what APT has installed and would install.',
    },
    checks: [
      {
        id: 'ztt-0-9-r1-which-htop-q1',
        prompt:
          'On Ubuntu, you want to know whether a newer `htop` is available to install than the one you have. Which command answers that?',
        options: [
          {
            id: 'a',
            label: '`apt-cache policy htop`',
            correct: true,
            explanation:
              '`apt-cache policy` shows the installed version next to the candidate, the version `apt` would select for installation, so you can see whether they differ.',
          },
          {
            id: 'b',
            label: '`htop --version`',
            correct: false,
            explanation:
              '`htop --version` prints the version of the `htop` you run. It says nothing about which version APT would install.',
          },
          {
            id: 'c',
            label: '`command -v htop`',
            correct: false,
            explanation:
              '`command -v` reports what the shell would run for the name, such as a file path, not which versions are available.',
          },
        ],
      },
      {
        id: 'ztt-0-9-r1-which-htop-q2',
        prompt:
          'Typing `htop` opens an older-looking screen than you expected. What shows you the file your shell runs for that name?',
        options: [
          {
            id: 'a',
            label: '`htop --version`',
            correct: false,
            explanation:
              '`htop --version` tells you which version the program reports, not where the shell found it.',
          },
          {
            id: 'b',
            label: '`command -v htop`',
            correct: true,
            explanation:
              '`command -v` reports what the shell would use to run a command name, such as the path of the executable file.',
          },
          {
            id: 'c',
            label: '`apt-cache policy htop`',
            correct: false,
            explanation:
              '`apt-cache policy` shows the installed and candidate versions in APT. It does not show which file the shell runs for `htop`.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_METADATA.anchor,
    parentSectionTitle: SECTION_METADATA.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [APT_PRIVATE_SHOW, BASH_MAN, HTOP_MAN],
  },
];

export const ZTT_MODULE_0_9_PACK: DailyPack = {
  id: 'ztt-module-0.9',
  title: 'Software and Packages',
  subtitle: 'Install with the right privileges, read what a plan adds, and check what is installed before you change it.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.9: Software and Packages',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
