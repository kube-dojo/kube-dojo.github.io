---
title: "Module 0.9: Software and Packages"
slug: prerequisites/zero-to-terminal/module-0.9-software-and-packages
sidebar:
  order: 10
revision_pending: false
lab:
  id: "prereq-0.9-packages"
  url: "https://killercoda.com/kubedojo/scenario/prereq-0.9-packages"
  duration: "20 min"
  difficulty: "beginner"
  environment: "ubuntu"
---
> **Complexity**: `[MEDIUM]` - Long-form foundational read for absolute beginners
>
> **Time to Complete**: 80–100 minutes (read + hands-on exercise)
>
> **Prerequisites**: [Module 0.4: Files and Directories](/prerequisites/zero-to-terminal/module-0.4-files-and-directories/) and [Module 0.7: What is Networking?](/prerequisites/zero-to-terminal/module-0.7-what-is-networking/) - You should be comfortable with the terminal, navigating files, and basic networking concepts.

---

## What You'll Be Able to Do

After this module, you will be able to install useful command-line tools, choose the right package-management workflow for your operating system, and inspect what a package brings onto your machine before you trust it in daily engineering work.

- **Execute** software installations from the terminal using your OS's package manager.
- **Compare** package managers such as `apt`, `brew`, and `dnf` so you can choose the right tool for a given operating system.
- **Evaluate** the security and stability implications of updating or removing packages on a development machine or server.
- **Diagnose** dependency requirements by extracting package metadata about installed software and its supporting libraries.

## Why This Module Matters

Hypothetical scenario: You are onboarding to a Kubernetes learning environment, and the setup guide asks you to install `kubectl`, `helm`, `kind`, `htop`, and a text editor. If you treat each tool as a separate website download, every machine becomes a slightly different snowflake: one laptop has an older binary, another has the wrong CPU build, and a server is missing a support library that nobody remembered to document. A package manager turns installation into commands you can review, repeat, and later use to upgrade or remove the same software.

A package manager is not magic, and it is not risk-free, but it gives you a controlled path through a messy problem. A package carries files, a version, a list of the other packages it depends on, and sometimes scripts that run during installation, and the package manager keeps a record of what it installed. Learning that path early will make future container, cloud, and Kubernetes modules feel much less mysterious.

In this module you will build a practical mental model for software installation from the terminal. You will see how source code becomes a program, why packages exist, what `sudo` changes, how dependencies are resolved, and how to install, update, remove, search, and inspect small tools. The goal is not to memorize every package-manager flag. The goal is to recognize the workflow well enough that a new command such as `brew info`, `apt show`, or `dnf install` feels like a variation on a pattern you already understand.

## Software, Source Code, and Executables

Software is a set of instructions that tells a computer what to do. When you run a command such as `ls`, the operating system loads a program file from disk and runs it as a new process.

Here is a short software example in Python. The line is ordinary text, and you can read the instruction without knowing much about how processors work. The Python interpreter reads the text and runs it, so this line prints a greeting.

```python
print("Hello, World!")
```

That one line gives you the first important separation: source code is for humans and tools, while running programs are for the operating system and processor. A programming language is like a recipe language with strict grammar. The computer is an extremely literal cook; it will follow valid instructions quickly, but it will not guess what you meant when punctuation, indentation, filenames, permissions, or dependency versions are wrong.

Some languages produce an executable file before you run them. Go commonly follows this model: `go build` compiles the source code, and the compiler generates machine code for a target operating system and CPU architecture. The example below is readable by a human, but the processor runs the machine code the compiler produced, not the words `package`, `import`, or `fmt.Println`.

```go
package main

import "fmt"

func main() {
    fmt.Println("Hello from Go!")
}
```

The journey from readable code to a program you can run can have several stages. A compiled executable must match the operating system and CPU architecture it was built for. A script can also be executable, as long as the interpreter it names is installed.

```text
Source Code  ->  Compiler  ->  Binary (executable)
(recipe)        (translator)  (the finished dish, ready to serve)
```

```mermaid
flowchart LR
    A["Source Code<br/>main.go"] -->|Compiler| B(Translation Phase)
    B -->|Machine Code| C["Binary Executable<br/>./my-program"]

    style A fill:#f9f,stroke:#333,stroke-width:2px,color:#111
    style C fill:#bbf,stroke:#333,stroke-width:2px,color:#111
```

Once the binary exists, running it is simpler from the user's point of view. The operating system refuses to run a file you have no execute permission for; otherwise it loads the program and starts it. That is why many tools can be run by typing a path or command name after installation.

```bash
./my-program
```

If you compiled the Go example above into `my-program`, running it would print the text below, and the program would exit after doing exactly one job.

```text
Hello from Go!
```

Not every language makes you compile first. Python code is usually run by an interpreter, JavaScript is interpreted or compiled just in time, and many cloud-native tools, such as `kubectl`, are distributed as ready-made binaries that you never build yourself. So installing a tool means placing its executable files, the libraries they need, and their supporting files where the operating system and your shell can find them.

Pause and predict: if a processor ultimately runs machine instructions, what has to be true before a command like `htop` can work from any terminal window? Think through the path from source code, to packaged files, to an executable location, to your shell finding the command name without you typing a full path.

<details><summary>Check your prediction</summary>

For `htop` to run by name from a given shell, check these conditions:

1. **Compatibility**: The executable must be built for your system's operating system and processor architecture.
2. **A directory on `PATH`**: The binary must sit in one of the directories listed in your shell's `PATH` variable, such as `/usr/bin` or `/usr/local/bin`, because the shell searches only those directories for a command name without a slash.
3. **Execute permission**: Your user must be permitted to execute the file.
4. **Shared libraries**: The dynamic linker must be able to find every shared library the program needs.

A package manager can install the executable and its declared dependencies, but each shell still finds commands through its own `PATH`.

</details>

## Packages and Package Managers

Installing from source by hand is possible, but then you, not a package manager, have to build the program, put its files in the right places, and remember how to update or remove it later. Every manual step is another place where two machines can drift apart.

A package is a bundle of files plus metadata such as its name, version, maintainer, the packages it depends on, and a description. It can also carry scripts that run during installation or removal. Signed repository metadata lets the package manager check that the files came from the repository you configured.

A package manager finds packages in the sources you have configured, installs them, and later upgrades or removes them. Those checks show where a package came from, not that the software is safe to run. A catalog of packages is called a repository in many Linux systems; in Homebrew, a third-party repository is called a tap.

Homebrew has its own vocabulary. A formula is a package definition that builds from upstream sources, a cask installs software that upstream has already built, the Cellar is the directory that holds installed formula versions, and a bottle is a prebuilt package that saves building from source. See the [Homebrew terminology](https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md#homebrew-terminology).

```bash
sudo apt install htop
brew install htop
```

Those two commands express the same goal on different platforms. On Ubuntu or Debian, `apt` installs software into system directories, so it needs administrator privileges. On macOS, Homebrew installs into its own prefix, and once Homebrew is set up, installing and updating formulae does not need `sudo`. The details differ, but the pattern is stable: search the catalog, resolve dependencies, download files, install them, and record what happened.

| Package Manager | Operating System | Install Command |
|-----------------|------------------|-----------------|
| **apt** | Ubuntu, Debian (Linux) | `sudo apt install package-name` |
| **dnf** | Fedora, Red Hat Enterprise Linux (Linux) | `sudo dnf install package-name` |
| **brew** (Homebrew) | macOS (and Linux) | `brew install package-name` |
| **pacman** | Arch Linux | `sudo pacman -S package-name` |
| **winget** | Windows | `winget install package-name` |

This module's examples use `apt` for Ubuntu and Debian and `brew` for macOS. That does not make the other tools unimportant. Fedora's `dnf`, Arch's `pacman`, and Windows' `winget` solve the same family of problems with different commands and repositories. Once you recognize the concepts, learning a new package manager becomes a translation exercise instead of a new discipline.

Package managers also keep a record you can query. You can ask what is installed, which version you have, which version a repository offers, and which other packages it needs. That is much better than relying on memory or a folder full of downloaded installers. When a future module asks you to install `kubectl`, you should immediately think about the same questions: which package source is trusted, which version do I need, what else is installed with it, and how will I update it when Kubernetes moves forward?

Exercise scenario: You are preparing two laptops for a study group. One runs Ubuntu, and the other runs macOS. You want both learners to install `htop`, `tree`, and eventually Kubernetes tooling without creating a pile of manual steps. The right answer is not one universal command; the right answer is one repeatable package-management workflow per operating system, written down clearly enough that each learner can run it and inspect the result.

A written command such as `sudo apt install tree` can be reviewed, kept in documentation, repeated in a lab, and compared with a teammate's command history. A sentence like "I downloaded the tool from the website" leaves too many questions unanswered: which website, which file, which version, which architecture, and which update path?

## Privilege, Trust, and `sudo`

A system package installs its files into system directories. On a Linux system, executable programs usually live under `/usr/bin`, libraries under `/usr/lib`, and system-wide configuration under `/etc`.

`sudo` runs a command as another user, root by default, when the configured security policy permits it. Depending on that policy, it may ask for your password and may log the command. The extra authority applies to the command you put after `sudo`, so read that command before you run it.

```bash
apt install htop
sudo apt install htop
```

On Ubuntu or Debian, the first command runs as your ordinary user, so `apt` stops with a permission error. The second command runs `apt` as root and can proceed if your user is permitted to use `sudo`. This is not busywork. It is a safety boundary that makes you notice when a command is about to change the system rather than only your home directory. You will see the first command's error yourself in Task 2 of the exercise.

When `sudo` asks for a password, it normally turns off echo while you type, so the screen shows nothing. Type carefully and press Enter; the keyboard is still working. The `sudo` configuration can change this behavior.

Homebrew takes a different path for day-to-day package management. Its documentation says that formula installation and updates do not require `sudo`, so run routine Homebrew commands as the account that owns the installation. Some casks and services do need elevated privileges, and the Homebrew documentation covers those cases. Different package managers have different privilege models, so copy commands with context instead of treating `sudo` as decoration.

```bash
brew install htop
```

Trust is the other half of privilege. A Debian package can include maintainer scripts that `dpkg` runs during installation, and an installed package can put new commands on your `PATH`. That does not mean package managers are unsafe; it means installation is a security decision. Prefer official repositories, vendor documentation, and well-known package sources, and be especially cautious with commands copied from random comments or scripts that pipe a network download directly into a shell.

Privilege should feel deliberate, not scary. The healthiest habit is to pause when a command asks for administrator authority and ask what protected resource it needs. Installing a system package is a reasonable use of that authority; editing random files under `/usr` by hand usually is not. This pause becomes more important when you later install container runtimes, cloud CLIs, and Kubernetes helpers that can affect networking, credentials, or background services.

## Dependencies and Version Constraints

Software often uses other software. A web application might require a database driver, a command-line tool might require a terminal UI library, and a Python application might require Python and additional packages. These required supporting pieces are dependencies.

```mermaid
flowchart TD
    A[Web Application] --> B[Database Driver]
    A --> C[Web Framework]
    B --> D[Core Network Library]
    C --> D

    style A fill:#dfd,stroke:#333,stroke-width:2px,color:#111
```

A Debian package lists the packages it needs in its `Depends` field and the packages normally installed alongside it in its `Recommends` field. When you ask `apt` to install one program, it also installs the packages that program depends on and, by default, its recommended packages. Beginners sometimes worry that the package manager is doing something suspicious because it downloads more than they typed. In many cases, that extra work is exactly the reason you are using the package manager in the first place.

```bash
sudo apt install some-program
```

A package manager may list additional packages before asking for confirmation. This synthetic example shows one style of that list; the wording depends on the `apt` version, and the list alone does not say which relationship pulled in each package.

```text
Reading package lists... Done
The following additional packages will be installed:
  dependency-1 dependency-2 dependency-3
```

Dependencies become difficult when versions disagree. Program A may require version 1.0 of `libfoo`, while Program B requires version 2.0 of the same library. If only one version can occupy the relevant location, the requirements conflict. Separate environments, such as a Python virtual environment for one project's Python packages, let each application keep its own copies.

Package managers cannot remove all version tension, but they can make it visible and manageable. `dpkg` keeps a database of installed packages, `apt` works out a set of versions that satisfies every dependency, and `apt upgrade` leaves a package at its current version rather than remove another installed package to upgrade it. That is a major improvement over a manual folder of downloaded binaries, where you may not even know which file introduced an incompatible library.

Pause and predict: imagine one command-line app strictly requires `libfoo` version 1.0 and another strictly requires `libfoo` version 2.0. If your operating system has one shared library location for that dependency, which app becomes risky to install second, and why might a container or isolated environment make the conflict easier to manage?

<details><summary>Check your prediction</summary>

Whichever app is installed second may conflict with the first if both require incompatible versions in the same location. A package manager may refuse the plan, or a replacement could break the first app; the scenario alone does not establish the outcome.

Separate environments can give applications different dependency trees, but only within their boundary. A Python virtual environment, for example, has its own installed Python packages while it still runs on top of the base Python installation.

</details>

This is also why "it installed successfully" is not the same as "the system is in the desired state." A package can install while pulling in a newer library than expected or leaving an old configuration file in place. Package managers handle a large part of the mechanical work, but verification remains your responsibility. The right question after an install is what changed and whether the tool now behaves as required.

## Installing, Updating, Removing, and Searching

Package managers normally separate refreshing metadata from installing packages. On Ubuntu and Debian, `apt update` downloads package information from every configured source. It does not upgrade any installed package; it refreshes the local catalog so later install or upgrade commands work from current information.

```bash
sudo apt update
```

On macOS, Homebrew has its own metadata update workflow. If Homebrew is not installed yet, follow the [Homebrew installation documentation](https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md). Its installer is a script that you download and run with Bash, so copy the command only from that documentation, read it first, and notice how different it is from installing an ordinary formula.

Once Homebrew is present, `brew update` fetches the newest version of Homebrew and its formula definitions. This is the Homebrew equivalent of refreshing the catalog.

```bash
brew update
```

Now you can install a monitoring tool. `htop` is an interactive process viewer: it shows running processes and resource usage in the terminal and lets you interact with the process list.

```bash
sudo apt install htop
```

The same package on macOS uses Homebrew's command shape. Notice that the package name stays the same while the package manager and privilege model change. That is the comparison habit you want to develop.

```bash
brew install htop
```

After installation, launch the program from the terminal. You will see an interactive display with resource meters in its header and a list of processes below. Press `q` to quit when you are done exploring, because terminal programs often have keyboard controls rather than graphical close buttons.

```bash
htop
```

The next tool, `tree`, lists the contents of directories as an indented tree. It is useful when you need to explain a project layout, compare expected files with actual files, or include a directory snapshot in troubleshooting notes.

```bash
sudo apt install tree
```

On macOS, use the Homebrew form. Again, do not treat the Linux and macOS commands as interchangeable, because the operating systems use different package stores and privilege assumptions.

```bash
brew install tree
```

Once installed, run `tree` against a directory. If you kept the `kubedojo-recipes` workspace from Module 0.4, run this from the directory that contains it:

```bash
tree kubedojo-recipes
```

This synthetic example shows a possible outline. The actual files depend on what you created. If the directory does not exist, `tree` reports `[error opening dir]`, counts zero directories and files, and exits with a non-zero status.

```text
kubedojo-recipes
└── recipes
    ├── appetizers
    │   └── bruschetta.txt
    ├── desserts
    │   └── tiramisu.txt
    └── main-courses
        └── pasta-carbonara.txt
```

Updating installed software is a separate operational decision. On Ubuntu and Debian, refresh the index, then list available upgrades before deciding what to change:

```bash
sudo apt update
apt list --upgradeable
```

On macOS, list outdated Homebrew packages with:

```bash
brew outdated
```

`apt upgrade` installs the available upgrades. It installs new packages when an upgrade needs them, but it never removes an installed package: if upgrading a package would require removing another one, that upgrade is not performed. You will often see the refresh and the upgrade joined with `&&`, which means "run the second command only if the first command succeeds." By default, though, `apt update` can still exit successfully after a transient error while refreshing one of your sources, so `&&` alone could start an upgrade from stale information. The `--error-on=any` option makes any refresh error fail the command, which stops the chain:

```bash
sudo apt update --error-on=any && sudo apt upgrade
```

Homebrew uses a similar two-step shape with different verbs. `brew update` refreshes Homebrew's metadata, while `brew upgrade` upgrades outdated, unpinned packages.

```bash
brew update && brew upgrade
```

Run either upgrade only after reviewing the list of available upgrades, ideally in a disposable lab or virtual machine first.

Removing software should also go through the package manager when possible. If you installed a package with `apt`, let `apt` remove it so the package database stays accurate. Deleting a program's files by hand leaves the package database claiming the package is still installed, and it leaves its configuration files and dependencies behind.

```bash
sudo apt remove package-name
```

`apt remove` removes the named package but usually leaves its modified configuration files. `apt purge` also removes those leftover configuration files, but not data or configuration in your home directory. Packages that were installed automatically as dependencies stay after removal; `apt autoremove` removes the ones that are no longer needed. Read its proposed list before confirming, since it may include software you still use. See the [apt manual](https://manpages.debian.org/trixie/apt/apt.8.en.html).

Homebrew has the same idea with a different verb. If you installed a formula with Homebrew, uninstall it with Homebrew. `brew autoremove` then uninstalls formulae that were installed only as dependencies and are no longer needed.

```bash
brew uninstall package-name
```

Searching is how you avoid guessing package names. If you only remember that you want a system monitor, search for a keyword and read the results. This is safer than repeatedly mistyping names or downloading a similarly named tool from an untrusted source.

```bash
apt search keyword
```

Homebrew search works the same way conceptually. It searches Homebrew's formula names and cask tokens for your term, then you can use `brew info` to inspect a candidate before installation.

```bash
brew search keyword
```

Pause and reflect: which approach would you choose here and why: installing a tool immediately because a blog post mentions its name, or searching the package manager and inspecting the package metadata first? Consider what operational and security risks arise when you run installation commands directly from third-party guides without verifying package provenance.

<details><summary>Check your prediction</summary>

Search and inspect metadata first. `apt show` lists a package's version, dependencies, size, the source it comes from, and its description. Check the project documentation separately when deciding whether to trust it.

A blog post may be outdated or target a different release. `apt show` and `brew info` provide useful evidence, but neither proves that a package is safe, maintained, or suitable for your system.

</details>

Updates and removals deserve the same discipline as installs because they change the dependency graph too. Read the packages to be installed, upgraded, removed, or left unchanged, then decide whether the plan matches your intention.

## Reading Package Metadata

Installing a tool is only half the skill. The other half is reading the package manager's explanation of what it knows. Package metadata answers questions such as which version is available, which repository provides it, which dependencies it needs, and what description the maintainer published. This is the difference between "I ran a command" and "I can diagnose what the command changed."

On Ubuntu and Debian systems, `apt show` displays metadata for a package, such as its version, dependencies and the source it comes from. To compare the version installed on your machine with the candidate, the version `apt` would select for installation, use `apt-cache policy`. `command -v` prints the path of the command your shell would run.

```bash
apt show htop
apt-cache policy htop
command -v htop
```

On macOS, Homebrew's equivalent inspection command is `brew info`. It shows a summary of information about a formula or cask. The exact fields vary by formula, but the habit is the same: inspect before you assume.

```bash
brew info htop
```

You can also inspect installed packages broadly. On Ubuntu and Debian, `apt list --installed` prints installed package records. Piping the output to `head -n 20` shows only the first 20 lines, which keeps the first practice run manageable. When its output goes into a pipe, `apt` may also print a warning that its command-line interface is not stable for scripts; that is expected, because `apt` is designed for people at a terminal and scripts should use `apt-get` or `apt-cache`.

```bash
apt list --installed | head -n 20
```

Homebrew's list command shows installed formulae and casks. On a fresh machine this might be short; on a developer laptop it can reveal years of accumulated tools. Reading the list is a good way to find packages that should be upgraded, documented, or removed.

```bash
brew list
```

Version checks are a practical habit because bug reports and setup guides often depend on exact versions. Many command-line tools have a version option; `htop` accepts `--version` or `-V`. When a teammate says "it works for me," the next useful question is often "which version are you running?"

```bash
htop --version
```

For deeper dependency inspection on Debian-based systems, `apt-cache depends` groups the packages related to a package by relationship type, such as `Depends:`, `Suggests:` or `Conflicts:`. The `Depends:` lines name the packages it needs, `Suggests:` lines are optional extras, and `Conflicts:` lines name packages that cannot be installed alongside it. You do not need to memorize every line, but you should recognize that package metadata is queryable evidence.

```bash
apt-cache depends htop
```

Metadata reading becomes more important as the tools become more powerful. Installing `tree` is low risk, but installing a database, container runtime, cloud CLI, or Kubernetes tool can bring in many more dependencies and change how your machine behaves. The inspection habit you practice here scales into real operational caution later.

Exercise scenario: A teammate says their `htop` screen looks different from yours, and both of you insist the tool is installed correctly. Before reinstalling anything, compare package metadata and version output on both machines. If the package version, repository source, or build differs, you have a concrete explanation to investigate instead of arguing from screenshots.

Your setup instructions should name the operating system, package manager, command, expected version when it matters, and verification command, because the same package name can bring a different version on another platform or release. Good setup instructions are specific enough to reproduce, but not so brittle that they pretend every platform is identical.

## Patterns & Anti-Patterns

| Pattern | Use It When | Why It Works |
|---------|-------------|--------------|
| Prefer the platform package manager | You need common system tools such as `htop`, `tree`, `curl`, or editors | The package manager records what it installed, so upgrades and removals stay manageable. |
| Inspect package metadata first | The package is unfamiliar, privileged, network-facing, or part of a setup guide | Metadata shows a package's version, dependencies, source and description before the install changes your machine. |
| Update metadata before install or upgrade | The system is new, recently offline, or responding to a security advisory | Refreshing downloads current package information; check its output for errors before relying on it. |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Copying installer commands from untrusted pages | You may run code with your user's privileges or administrator privileges without knowing its source | Prefer official docs, platform repositories, and package metadata you can inspect. |
| Mixing package manager and manual installs for one tool | Your shell may run a different version than the one you meant to use | Pick one installation method per tool unless you have a documented reason. |
| Ignoring update output | You miss removals, held-back upgrades, dependency changes, or download errors | Read the planned changes before confirming and verify versions afterward. |

## When You'd Use This vs Alternatives

| Situation | Prefer | Reason |
|-----------|--------|--------|
| Installing a common terminal utility | `apt`, `dnf`, `pacman`, or `brew` | The tool is part of the machine environment and should be updated with the machine. |
| Installing a fast-moving vendor CLI | Official vendor repository or installer | The vendor documents its supported install methods and versions; for `kubectl`, the Kubernetes documentation also states which cluster versions it supports. |
| Installing libraries for one application | Project-level package manager or isolated environment | The dependency belongs to the project, not every user and service on the machine. |
| Diagnosing what is already installed | Package metadata commands | The package database gives evidence about versions, dependencies, and install source. |

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting `sudo` with `apt install` on Linux | The learner remembers the package name but forgets that installing a system package needs root. | Re-run the install as `sudo apt install package-name`, then read the prompt and package plan before confirming. |
| Using `sudo` with normal Homebrew installs | The learner assumes every install command needs administrator privileges because Linux examples often use `sudo`. | Use `brew install package-name` without `sudo` unless official Homebrew documentation says otherwise for a special case. |
| Installing before refreshing package metadata | The local package index is stale, especially on a new machine or after a long offline period. | Run `sudo apt update` or `brew update` first so installs and upgrades use current catalog information. |
| Ignoring the dependency list | Extra packages look like noise, so the learner confirms without reading what else will be installed. | Pause at the install plan and scan dependencies, removals, upgrades, and disk usage before accepting. |
| Typing a package name from memory | Similar names and typos can produce failed installs or risky lookalike-package situations. | Use `apt search keyword` or `brew search keyword`, then inspect the candidate with `apt show` or `brew info`. |
| Deleting installed files by hand | The learner sees a binary path and removes it without updating the package database. | Remove software with the same package manager that installed it, such as `sudo apt remove package-name` or `brew uninstall package-name`. |
| Treating updates as harmless on servers | Package managers make updates easy, so it is tempting to apply them without testing or reading the plan. | Test important updates in a safe environment, read the proposed changes, apply them deliberately, and verify versions afterward. |

## Quiz

Use these scenarios to test whether you can reason about package management rather than only recall command names. Each answer explains the operational tradeoff, because real troubleshooting usually depends on why the command is appropriate.

<details><summary>Question 1: You need to execute software installations for <code>htop</code>, <code>tree</code>, and a Kubernetes client on an Ubuntu learning machine. A friend suggests downloading random binaries from search results because it seems faster. What package-management approach should you choose first, and why?</summary>

Start with the operating system package manager or the official vendor installation instructions, not random search-result binaries. A package manager gives you a repeatable command, dependency handling, version metadata, and a removal or upgrade path. For Kubernetes tooling, follow the official documentation, which states which `kubectl` versions work with your cluster. The faster-looking manual download creates more uncertainty about source, updates, and which binary your shell will run.

</details>

<details><summary>Question 2: You compare package managers across two machines: Ubuntu uses <code>apt</code>, macOS uses <code>brew</code>, and Fedora documentation mentions <code>dnf</code>. What should stay conceptually the same even though the commands differ?</summary>

The shared concept is that these package managers can search configured catalogs, handle dependencies, install packages, and provide update and removal commands. The command syntax and privilege model differ, so copying `sudo apt install` onto macOS is the wrong translation. Refresh metadata, inspect package details, choose a source, and verify the result.

</details>

<details><summary>Question 3: You no longer need a package on a shared Ubuntu server. What is the difference between remove, purge and autoremove, and what should you check first?</summary>

`remove` removes the package while usually retaining modified configuration; `purge` also removes those configuration files. `autoremove` targets automatically installed dependencies that are no longer needed. Check the proposed removal list and whether other users or services need the software before confirming.

</details>

<details><summary>Question 4: You evaluate a security update for a command-line tool on a shared development server. Why is "always auto-upgrade everything immediately" too simplistic, and what safer workflow should you use?</summary>

Automatic upgrades download and install new versions without anyone reading the plan first, and a new version can behave differently from the one you tested. The safer workflow is to refresh metadata, read the proposed upgrade plan, test important changes where possible, apply the update deliberately, and verify the installed version afterward. That still treats security updates as important, but it adds stability controls. Package managers make execution easy; engineers still own timing, testing, and verification.

</details>

<details><summary>Question 5: You install a small weather CLI and the package manager plans to install several dependencies, including a networking library. Should you cancel just because extra packages appear?</summary>

Not automatically. Extra packages may be required dependencies, such as libraries for HTTP requests, terminal output, or language runtimes, and `apt` also installs recommended packages by default. You should read the dependency list and decide whether it is reasonable for the tool, especially if the package is unfamiliar or privileged. Cancel when the plan looks surprising or untrusted, but do not assume every dependency is a problem.

</details>

<details><summary>Question 6: A teammate's laptop runs a different <code>htop</code> than yours. Which commands would you compare on Ubuntu and macOS before reinstalling anything, and what would each tell you?</summary>

On Ubuntu, compare `command -v htop` (which file the shell runs), `htop --version` (what that file reports), and `apt-cache policy htop` (the installed and candidate versions and where each version comes from). On macOS, compare `command -v htop`, `htop --version`, and `brew info htop`. Differences in path, version, or repository explain the behavior better than a reinstall, which would hide the evidence.

</details>

## Hands-On Exercise: Your First Software Installations

Exercise scenario: you are writing the setup notes for the two-laptop study group from earlier in this module. Prove each step on your own machine first: refresh the catalog, install `htop` and `tree`, run them, then find, list and inspect packages the way a teammate would when something looks different. Tasks 1 to 3 show every command. In Tasks 4 and 5 you choose the commands yourself, with hints if you need them, and Task 6 asks you to diagnose transcripts without a recipe. Finish with the cleanup.

Use either the Ubuntu/Debian path or the macOS path depending on your machine. If you are using a temporary lab environment, it is normal for the package lists and installed package counts to differ from your personal computer.

On Windows, use an authorized Ubuntu WSL shell or an appropriate Ubuntu lab shell; the [linked Killercoda scenario](https://killercoda.com/kubedojo/scenario/prereq-0.9-packages) is an additional option.

### Task 1: Refresh the Package Catalog

On Ubuntu or Debian, refresh the package list before installing anything. The `--error-on=any` option makes the command fail if any source could not be refreshed, so a successful finish means the refresh worked. Read the output and notice that this command downloads metadata rather than installing any update.

```bash
sudo apt update --error-on=any
```

On macOS, refresh Homebrew's metadata. If Homebrew is not installed on your machine, use the official Homebrew installation documentation before continuing rather than copying installer commands from an unrelated page.

```bash
brew update
```

<details><summary>Solution notes for Task 1</summary>

The successful result is not a particular package count. The important sign is that the command completes without authentication, network, or repository errors; with `--error-on=any`, any such error also makes it exit with a failure status. If Linux asks for your password after `sudo`, type it even though the terminal normally does not display characters.

</details>

### Task 2: Install and Run `htop`

On Ubuntu or Debian, first predict what happens when you ask `apt` to install `htop` without `sudo`, then run it and read the error. If your shell is already root, as in some lab environments, this command installs `htop` instead.

```bash
apt install htop
```

Now install `htop` with `sudo`. When prompted, read the proposed package and dependency plan, then type `y` only if it matches your expectations. The `-y` option answers yes to prompts automatically, which is convenient in scripted labs but skips that review on important machines, so this exercise leaves it out.

```bash
sudo apt install htop
```

On macOS, install the same tool with Homebrew. Notice again that the package name is the same while the package manager and privilege model differ.

```bash
brew install htop
```

Run `htop` after installation. Explore the CPU bars, memory usage, process list, and process IDs, then press `q` to quit the interactive screen.

```bash
htop
```

<details><summary>Solution notes for Task 2</summary>

Without `sudo`, an ordinary user's `apt install` stops with lock-file errors such as `Could not open lock file ... (13: Permission denied)` and `are you root?`; the exact wording depends on the `apt` version and language. A successful `htop` run opens the interactive interface rather than printing "command not found." If the command is missing, verify that the install completed successfully and that you are using the same terminal environment where the package manager placed the executable.

</details>

### Task 3: Install and Use `tree`

On Ubuntu or Debian, install `tree` through `apt`. Read the dependency plan when prompted, then confirm with `y` only if it looks right. This utility is small, but it teaches the same install pattern you will later use for more important tools.

```bash
sudo apt install tree
```

On macOS, install `tree` through Homebrew. If the formula is already installed but outdated, Homebrew may upgrade it.

```bash
brew install tree
```

Create a small practice folder to look at. If `~/kubedojo-tree-practice` already exists, choose an unused name and use it in every command of this task and the cleanup.

```bash
mkdir -p ~/kubedojo-tree-practice/recipes/desserts ~/kubedojo-tree-practice/notes
touch ~/kubedojo-tree-practice/recipes/desserts/tiramisu.txt
tree ~/kubedojo-tree-practice
```

The outline should show `notes`, `recipes`, `desserts` and `tiramisu.txt`, then a summary line that counts the directories and ends with `1 file`.

Now predict what `tree` prints for a folder that does not exist, then check:

```bash
tree ~/kubedojo-no-such-folder
```

Finally, limit the depth. The `-L 1` option means "show only one level deep," so this listing shows `notes` and `recipes` but not `desserts` or `tiramisu.txt`:

```bash
tree -L 1 ~/kubedojo-tree-practice
```

<details><summary>Solution notes for Task 3</summary>

The missing folder produces `[error opening dir]` and `0 directories, 0 files`, and `tree` exits with a non-zero status. That is a file-system state issue rather than a package issue: the program ran and reported a missing path. Before reinstalling a package, test it against a directory you know exists, as you did with the practice folder.

</details>

### Task 4: Search, List, and Check Versions

A teammate asks three questions about your machine. Choose a command for each before you open the hints; every one appeared earlier in this module.

1. Which packages are installed? Show only the first 20 lines.
2. Which available packages relate to system monitoring, if you do not know their names?
3. Which version of `htop` does your shell run?

<details><summary>Hint 1: which tool answers each question</summary>

The package manager answers the first two: one command lists installed packages and another searches the catalog by keyword. A pipe into `head` limits how much you see. The program itself answers the third through a version option.

</details>

<details><summary>Hint 2: the commands</summary>

On Ubuntu or Debian:

```bash
apt list --installed | head -n 20
apt search "system monitor"
htop --version
```

On macOS:

```bash
brew list | head -n 20
brew search "monitor"
htop --version
```

</details>

<details><summary>Solution notes for Task 4</summary>

The installed list, the search results and a version string answer the three questions. When `apt` output goes into a pipe, a warning that `apt` does not have a stable CLI interface is expected; the package lines still appear. Search results can differ between machines because package repositories, operating systems, and metadata freshness differ. Keep the version string for your setup notes: it is one of the first facts to collect when two machines behave differently.

</details>

### Task 5: Inspect Dependencies

Now explain `htop` to your study group: what it depends on and, on Ubuntu or Debian, whether the installed version matches the candidate, the version APT's policy selects for installation. On macOS, ask instead whether Homebrew lists `htop` as outdated. Decide which metadata commands answer each part before you open the hints.

<details><summary>Hint 1: where the answers live</summary>

The package manager's metadata answers both parts. One command shows a package's full description, another lists its relationships to other packages by type, and a third compares the installed version with the candidate version. On macOS, one Homebrew command shows the summary and another lists outdated packages.

</details>

<details><summary>Hint 2: the commands</summary>

On Ubuntu or Debian:

```bash
apt show htop
apt-cache depends htop
apt-cache policy htop
```

On macOS:

```bash
brew info htop
brew outdated htop
```

</details>

<details><summary>Solution notes for Task 5</summary>

You are not expected to memorize every dependency. The success condition is that you can explain at least one dependency or package detail in your own words. `apt show` lists the version, dependencies, source and description. `apt-cache depends` labels each relationship: the `Depends:` lines are what `htop` needs, while `Suggests:` lines are optional. In the `apt-cache policy` output, the `Installed:` line shows the version on your machine and the `Candidate:` line shows the version APT's policy selects for installation; the version table beneath them lists each version and where it comes from. On macOS, look for the same kinds of detail in the `brew info` summary; `brew outdated htop` lists `htop` only if a newer version is available. That explanation is the bridge between running commands and diagnosing package behavior.

</details>

### Task 6: Package Diagnostics (Unguided)

This unguided task uses simulated transcripts. Identify what each output establishes, which causes remain hypotheses, and what evidence is needed before recommending a change. Do not infer a unique cause or an official release-version matrix from these limited illustrations.

Synthetic transcript A depicts a newly provisioned Ubuntu server where an engineer attempts to install Nginx:

```text
ubuntu@web-node-01:~$ sudo apt install nginx
Reading package lists... Done
Building dependency tree... Done
Reading state information... Done
E: Unable to locate package nginx
ubuntu@web-node-01:~$
```

Synthetic transcript B depicts a confirmation prompt for a network diagnostic utility recommended on a community forum:

```text
admin@prod-api-02:~$ sudo apt install net-speed-check
Reading package lists... Done
Building dependency tree... Done
The following additional packages will be installed:
  libx11-6 libx11-data libxau6 libxcb1 libxdmcp6 x11-common xterm
The following NEW packages will be installed:
  libx11-6 libx11-data libxau6 libxcb1 libxdmcp6 net-speed-check x11-common xterm
0 upgraded, 8 newly installed, 0 to remove and 12 not upgraded.
Need to get 4,120 kB of archives.
After this operation, 18.5 MB of additional disk space will be used.
Do you want to continue? [Y/n]
```

Synthetic transcript C depicts two engineers comparing `htop` versions after noticing differences in output and hotkeys:

```text
# Simulated workstation A; no Ubuntu release-version association is asserted:
alice@workstation:~$ htop --version
htop 3.0.5

# Simulated workstation B; no Ubuntu release-version association is asserted:
bob@workstation:~$ htop --version
htop 3.3.0
```

<details><summary>Hint: separate evidence from causes</summary>

For each transcript, write one sentence about what the output shows and one about what could have caused it. Then name a read-only command from Task 4 or Task 5 that would test that cause.

</details>

<details><summary>Solution notes for Task 6</summary>

Transcript A: APT cannot locate `nginx` in the package information currently available to it. An empty or stale index is one hypothesis, not a demonstrated cause. Check the package spelling and configured repositories; on an authorized practice machine, run `sudo apt update` and inspect its output for repository, network, or authentication errors. Retry installation only after confirming the intended package is available; refreshing configured sources does not repair every missing-package cause.

Transcript B: The plan lists additional packages and projected disk use; it does not establish which are required dependencies, why they were selected, or whether they will run. Cancel with `n` and inspect the package metadata and proposed dependencies before deciding whether this tool is appropriate for the server.

Transcript C: These simulated outputs show different `htop` versions on two workstations; they are not a verified package-version matrix for those Ubuntu releases. Different release repositories, enabled sources, updates, or installation methods could explain the difference. Compare `command -v htop`, `apt show htop`, and `apt-cache policy htop` on each machine to inspect the selected executable, installed package, candidate version, and where each version comes from before attributing the behavior to an OS release or reinstalling anything.

</details>

### Success Criteria

- [ ] Execute software installations for `htop` and `tree` using the package manager for your operating system.
- [ ] Explain the error `apt install` prints without `sudo` and why `sudo` changes the outcome.
- [ ] Compare the Ubuntu/Debian and macOS command shapes for update, install, search, list, and inspect workflows.
- [ ] Evaluate update and removal commands by explaining what changes they make and when you would be cautious.
- [ ] Diagnose dependency requirements for an installed package using `apt show`, `apt-cache depends`, `apt-cache policy`, or `brew info`.
- [ ] Run `htop`, quit it with `q`, and confirm its installed version.
- [ ] Use `tree` to display a directory and explain whether an error is a package problem or a missing-directory problem.
- [ ] Distinguish observed package errors from hypotheses, evaluate dependency plans, and identify evidence needed to explain version differences.

### Cleanup

Remove the practice folder, then remove `tree` if you installed it only for this exercise and no one else on the machine needs it. Review the proposed changes before confirming. On Ubuntu or Debian:

```bash
rm -r ~/kubedojo-tree-practice
sudo apt remove tree
apt list --installed tree
```

After the removal, the list shows no installed `tree` entry. On macOS, run `rm -r ~/kubedojo-tree-practice` and `brew uninstall tree`, then check that `brew list` no longer shows `tree`. Before running `apt purge`, `apt autoremove` or `brew autoremove`, explain what each would remove and read its list first.

## Sources

- [Debian trixie: apt manual](https://manpages.debian.org/trixie/apt/apt.8.en.html)
- [Debian trixie: apt-get manual](https://manpages.debian.org/trixie/apt/apt-get.8.en.html)
- [Debian trixie: apt-cache manual](https://manpages.debian.org/trixie/apt/apt-cache.8.en.html)
- [Debian trixie: apt-secure manual](https://manpages.debian.org/trixie/apt/apt-secure.8.en.html)
- [Debian trixie: dpkg manual](https://manpages.debian.org/trixie/dpkg/dpkg.1.en.html)
- [Debian trixie: deb-control manual](https://manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html)
- [Debian trixie: sudo manual](https://manpages.debian.org/trixie/sudo/sudo.8.en.html)
- [Debian trixie: sudoers manual](https://manpages.debian.org/trixie/sudo/sudoers.5.en.html)
- [Debian trixie: bash manual](https://manpages.debian.org/trixie/bash/bash.1.en.html)
- [Debian trixie: htop manual](https://manpages.debian.org/trixie/htop/htop.1.en.html)
- [Debian trixie: tree manual](https://manpages.debian.org/trixie/tree/tree.1.en.html)
- [Linux man-pages: hier, execve and ld.so](https://man7.org/linux/man-pages/man7/hier.7.html)
- [Homebrew documentation: Installation](https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md)
- [Homebrew documentation: FAQ](https://github.com/Homebrew/brew/blob/7.0.19/docs/FAQ.md)
- [Homebrew documentation: Manpage](https://github.com/Homebrew/brew/blob/7.0.19/docs/Manpage.md)
- [Homebrew documentation: Formula Cookbook](https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md)
- [Ubuntu noble: dnf manual](https://manpages.ubuntu.com/manpages/noble/man8/dnf.8.html)
- [Debian trixie: pacman manual](https://manpages.debian.org/trixie/pacman-package-manager/pacman.8.en.html)
- [Microsoft Learn: Windows Package Manager](https://learn.microsoft.com/en-us/windows/package-manager/winget/)
- [Python documentation: venv](https://github.com/python/cpython/blob/v3.14.0/Doc/library/venv.rst)
- [Kubernetes documentation: Install tools](https://kubernetes.io/docs/tasks/tools/)

## Next Module

**Continue to**: [Module 0.10: What is the Cloud?](/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud/) - You now have the package-management foundation you need to install cloud and Kubernetes tooling without treating every setup guide as a mystery.
