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

That one line shows the first important separation. Programs in a high-level language are written to be human-readable, and they must also be translatable into unambiguous instructions for the computer's hardware.

Some languages produce an executable file before you run them. Go follows this model: `go build` compiles the source code, and the compiler generates machine code for a target operating system and CPU architecture. The example below is readable by a human, but the processor runs the machine code the compiler produced, not the words `package`, `import`, or `fmt.Println`.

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

Once the binary exists, running it is simpler from the user's point of view. The operating system refuses to run a file you have no execute permission for; otherwise it loads the program and starts it. That is why, after installation, a tool can be run by typing its path or command name.

```bash
./my-program
```

If you compiled the Go example above into `my-program`, running it would print the text below.

```text
Hello from Go!
```

Not every language makes you compile first. The Python interpreter reads and executes code interactively or runs a script from a file, and JavaScript is interpreted or compiled just in time. Other tools arrive already built: the Kubernetes documentation installs `kubectl` by downloading a release binary or from a package. So installing a tool means placing its executable files, the libraries they need, and their supporting files where the operating system and your shell can find them.

Pause and predict: if a processor ultimately runs machine instructions, what has to be true before a command like `htop` can work from any terminal window? Think through the path from source code, to packaged files, to an executable location, to your shell finding the command name without you typing a full path.

<details><summary>Check your prediction</summary>

For `htop` to run by name from a given shell, check these conditions:

1. **Compatibility**: The executable must be in a format your system recognizes and built for its processor architecture.
2. **A directory on `PATH`**: The binary must sit in one of the directories listed in your shell's `PATH` variable, such as `/usr/bin` or `/usr/local/bin`, because the shell searches those directories for a command name without a slash.
3. **Execute permission**: Your user must be permitted to execute the file.
4. **Shared libraries**: The dynamic linker must be able to find the shared libraries the program needs.

A package manager can install a package and the packages it depends on, but the shell still finds commands through its `PATH`.

</details>

## Packages and Package Managers

A package is a bundle of files plus metadata such as its name, version, maintainer, the packages it depends on, and a description. It can also carry scripts that run during installation or removal. Signed repository metadata lets the package manager check that the files came from the repository you configured.

A package manager finds packages in the sources you have configured, installs them, and later upgrades or removes them. Those checks show where a package came from, not that the software is safe to run. APT reads its package sources from `/etc/apt/sources.list` and the files in `/etc/apt/sources.list.d/`, and its manual calls such a source a repository; in Homebrew, a third-party repository is called a tap.

Homebrew has its own vocabulary. A formula is a package definition that builds from upstream sources, a cask installs software that upstream has already built, the Cellar is the directory that holds installed formula versions, and a bottle is a prebuilt package that saves building from source. See the [Homebrew terminology](https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md#homebrew-terminology).

```bash
sudo apt install htop
brew install htop
```

Those two commands express the same goal on different platforms. Installing system packages with APT needs root privileges, so the Ubuntu command runs `apt` through `sudo`, which runs it as root. On macOS, Homebrew installs into its own prefix, and once Homebrew is set up, installing and updating formulae does not need `sudo`. With APT, installing a package can also install packages it requires, and `dpkg` keeps the record of installed packages.

| Package Manager | Operating System | Install Command |
|-----------------|------------------|-----------------|
| **apt** | Ubuntu, Debian (Linux) | `sudo apt install package-name` |
| **dnf** | Fedora, Red Hat Enterprise Linux (Linux) | `sudo dnf install package-name` |
| **brew** (Homebrew) | macOS (and Linux) | `brew install package-name` |
| **pacman** | Arch Linux | `sudo pacman -S package-name` |
| **winget** | Windows | `winget install package-name` |

This module's examples use `apt` for Ubuntu and Debian and `brew` for macOS. That does not make the other tools unimportant. Fedora's `dnf`, Arch's `pacman`, and Windows' `winget` solve the same family of problems with different commands and repositories. Once you recognize the concepts, learning a new package manager becomes a translation exercise instead of a new discipline.

Package managers also keep a record you can query. You can ask what is installed, which version you have, which version a repository offers, and which other packages it needs. When a future module asks you to install `kubectl`, you should immediately think about the same questions: which package source is trusted, which version do I need, what else is installed with it, and how will I update it when Kubernetes moves forward?

Exercise scenario: You are preparing two laptops for a study group. One runs Ubuntu, and the other runs macOS. You want both learners to install `htop`, `tree`, and eventually Kubernetes tooling without creating a pile of manual steps. The right answer is not one universal command; the right answer is one repeatable package-management workflow per operating system, written down clearly enough that each learner can run it and inspect the result.

## Privilege, Trust, and `sudo`

A system package installs its files into system directories. On a Linux system, `/usr/bin` is the primary directory for executable programs, `/usr/lib` holds libraries, and `/etc` holds configuration files that are local to the machine.

`sudo` runs a command as another user, root by default, when the configured security policy permits it. Depending on that policy, it may ask for your password and may log the command. The extra authority applies to the command you put after `sudo`, so read that command before you run it.

```bash
apt install htop
sudo apt install htop
```

The first command runs `apt install` as your ordinary user, without the root privileges that installing a system package needs, so the install stops with an error. The second command runs `apt` as root and can proceed if your user is permitted to use `sudo`. Task 2 lets you try the first command; if your lab shell is already root, read the solution notes for Task 2 instead.

When `sudo` asks for a password, it normally turns off echo while you type, so the screen shows nothing. Type carefully and press Enter; the keyboard is still working. The `sudo` configuration can change this behavior.

Homebrew takes a different path for day-to-day package management. Its documentation says that formula installation and updates do not require `sudo`, so run routine Homebrew commands as the account that owns the installation. Some casks and services do need elevated privileges, and the Homebrew documentation covers those cases.

```bash
brew install htop
```

Trust is the other half of privilege. A Debian package can include maintainer scripts that `dpkg` runs during installation. Trusting an APT archive means that you trust the archive maintainer, not that the archive's packages are free of malicious code. OWASP's guidance for software components is to obtain them only from official sources over secure links and to prefer signed packages.

Privilege should feel deliberate, not scary. When a command asks for administrator authority, pause and ask what protected resource it needs.

## Dependencies and Version Constraints

Software can use other software. A web application might require a database driver, a command-line tool might require a terminal UI library, and a Python application might require Python and additional packages. These required supporting pieces are dependencies.

```mermaid
flowchart TD
    A[Web Application] --> B[Database Driver]
    A --> C[Web Framework]
    B --> D[Core Network Library]
    C --> D

    style A fill:#dfd,stroke:#333,stroke-width:2px,color:#111
```

A Debian package lists the packages it needs in its `Depends` field and, in its `Recommends` field, the packages found together with it in all but unusual installations. When you ask `apt` to install one program, it can also install packages that program requires.

```bash
sudo apt install some-program
```

Before it installs packages, `apt` prints a plan that lists the packages it will install, as you will see in Task 2. This synthetic example shows the start of one.

```text
The following additional packages will be installed:
  dependency-1 dependency-2 dependency-3
```

Dependencies become difficult when versions disagree. Program A may require version 1.0 of `libfoo`, while Program B requires version 2.0 of the same library. Debian packages can also declare conflicts: packages that conflict, for example by containing files with the same names, cannot be installed at the same time. Separate environments, such as a Python virtual environment for one project's Python packages, let each application keep its own copies.

`dpkg` keeps a database of installed packages, and `apt upgrade` leaves a package at its current version rather than remove another installed package to upgrade it.

Pause and predict: imagine one command-line app strictly requires `libfoo` version 1.0 and another strictly requires `libfoo` version 2.0. If your operating system has one shared library location for that dependency, which app becomes risky to install second, and why might a container or isolated environment make the conflict easier to manage?

<details><summary>Check your prediction</summary>

Whichever app is installed second may conflict with the first if both require incompatible versions in the same location. If the packages declare the conflict, the package manager will not install both at the same time; the scenario alone does not establish the outcome.

Separate environments can give applications different dependency trees, but only within their boundary. A Python virtual environment, for example, has its own installed Python packages while it still runs on top of the base Python installation.

</details>

A package can install while leaving an old configuration file in place. After an install, check what changed and whether the tool now behaves as required.

## Installing, Updating, Removing, and Searching

On Ubuntu and Debian, refreshing metadata is a separate step from installing packages. `apt update` downloads package information from all configured sources, and other commands, such as upgrades and searches, then operate on that information.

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

On macOS, Homebrew has an `htop` formula, installed with Homebrew's command shape. Compare the two commands: both name `htop`, but the Homebrew form has no `sudo`.

```bash
brew install htop
```

After installation, launch the program from the terminal. You will see an interactive display with resource meters in its header and a list of processes below. Press `q` to quit when you are done exploring.

```bash
htop
```

The next tool, `tree`, lists the contents of directories as an indented tree.

```bash
sudo apt install tree
```

Homebrew has a `tree` formula too. On macOS, use the Homebrew form.

```bash
brew install tree
```

Once installed, run `tree` against a directory. If you kept the `kubedojo-recipes` workspace from Module 0.4, run this from the directory that contains it:

```bash
tree kubedojo-recipes
```

This synthetic example shows a possible outline. The actual files depend on what you created.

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

`apt upgrade` installs the available upgrades. It installs new packages when an upgrade needs them, but it never removes an installed package: if upgrading a package would require removing another one, that upgrade is not performed. You can join the refresh and the upgrade with `&&`, which means "run the second command only if the first command succeeds." The `apt-get update` option `--error-on=any` makes the refresh fail if any error occurred, even a transient one, so the chain stops there:

```bash
sudo apt-get update --error-on=any && sudo apt upgrade
```

Homebrew uses a similar two-step shape with different verbs. `brew update` refreshes Homebrew's metadata, while `brew upgrade` upgrades outdated, unpinned packages.

```bash
brew update && brew upgrade
```

Use the list you just printed to decide whether you want those upgrades on this machine.

If you want APT to remove a package it installed, use its remove command. Deleting a file yourself can leave a mismatch: `dpkg --verify` compares installed files with the file information in its database and can report a deleted file as `missing`.

```bash
sudo apt remove package-name
```

`apt remove` removes the named package's packaged data but leaves its modified configuration files behind. `apt purge` also removes those leftover configuration files, but not data or configuration in your home directory. Packages that were installed automatically as dependencies stay after removal; `apt autoremove` removes the ones that are no longer needed. Read its proposed list before confirming, since it may include software you still use. See the [apt manual](https://manpages.debian.org/trixie/apt/apt.8.en.html).

Homebrew has the same idea with a different verb. If you installed a formula with Homebrew, uninstall it with Homebrew. `brew autoremove` then uninstalls formulae that were installed only as dependencies and are no longer needed.

```bash
brew uninstall package-name
```

If you only remember that you want a system monitor, search for a keyword and read the results instead of guessing a package name. `apt search` looks for your terms in the list of available packages and displays the matches.

```bash
apt search keyword
```

Homebrew search works the same way conceptually. It searches Homebrew's formula names and cask tokens for your term, then you can use `brew info` to inspect a candidate before installation.

```bash
brew search keyword
```

Pause and reflect: which approach would you choose here and why: installing a tool immediately because a blog post mentions its name, or searching the package manager and inspecting the package metadata first? Consider what operational and security risks arise when you run installation commands directly from third-party guides without verifying package provenance.

<details><summary>Check your reasoning</summary>

Search and inspect metadata first. `apt show` lists a package's version, dependencies, size, the source it comes from, and its description. Check the project documentation separately when deciding whether to trust it.

A blog post may be outdated or target a different release.

</details>

Upgrades and removals change installed packages too. `apt upgrade` installs new packages when an upgrade requires them, `apt full-upgrade` can remove installed packages to upgrade the system as a whole, and `apt autoremove` removes automatically installed dependencies that are no longer needed. If APT asks you to confirm, the plan gives you a chance to check which packages it would change.

## Reading Package Metadata

Installing a tool is one part of the skill. Another part is reading the package manager's explanation of what it knows. Package metadata answers questions such as which version is available, which repository provides it, which dependencies it needs, and what description the maintainer published. This is the difference between "I ran a command" and "I can diagnose what the command changed."

With APT, `apt show` displays metadata for a package, such as its version, dependencies and the source it comes from. To compare the version installed on your machine with the candidate, the version `apt` would select for installation, use `apt-cache policy`. `command -v` reports what the shell would use to run a command name, such as the path of an executable file.

```bash
apt show htop
apt-cache policy htop
command -v htop
```

On macOS, Homebrew's equivalent inspection command is `brew info`. It shows a summary of information about a formula or cask. Inspect before you assume.

```bash
brew info htop
```

You can also inspect installed packages broadly. `apt list --installed` prints installed package records. Piping the output to `head -n 20` shows only the first 20 lines, which keeps the first practice run manageable. By default, when its standard output is not a terminal, as in a pipe, `apt` also prints `WARNING: apt does not have a stable CLI interface. Use with caution in scripts.` The `apt` manual explains that `apt` is designed as an end-user tool that may change behavior between versions, and that scripts should prefer `apt-get` and `apt-cache`.

```bash
apt list --installed | head -n 20
```

Homebrew's list command shows installed formulae and casks. On a fresh machine this might be short; on a developer laptop it can reveal years of accumulated tools. Reading the list is a good way to find packages that should be upgraded, documented, or removed.

```bash
brew list
```

Version checks are a practical habit because a bug report or setup guide can depend on an exact version. `htop` prints its version with `--version` or `-V`. When a teammate says "it works for me," a useful next question is "which version are you running?"

```bash
htop --version
```

For deeper dependency inspection, `apt-cache depends` shows a listing of each dependency a package has. In package metadata, the `Depends` field names the packages a package needs, `Suggests` names related packages that may enhance it but are not needed to install it, and `Conflicts` names packages that cannot be installed at the same time as it. You do not need to memorize every field, but you should recognize that package metadata is queryable evidence.

```bash
apt-cache depends htop
```

Exercise scenario: A teammate says their `htop` screen looks different from yours, and both of you insist the tool is installed correctly. Before reinstalling anything, compare package metadata and version output on both machines. If the package version, repository source, or build differs, you have a concrete explanation to investigate instead of arguing from screenshots.

Your setup instructions should name the operating system, package manager, command, expected version when it matters, and verification command, because the same package name can bring a different version on another release. Good setup instructions are specific enough to reproduce, but not so brittle that they pretend every platform is identical.

## Patterns & Anti-Patterns

| Pattern | Use It When | Why It Works |
|---------|-------------|--------------|
| Install with your OS package manager | When APT on Ubuntu or Debian, or Homebrew on macOS, offers the tool | Both managers provide commands to install, list, upgrade and remove packages. |
| Inspect package metadata first | Before you install an unfamiliar package | `apt show` lists dependencies, sources and a description. `brew info` shows a summary of a formula or cask. |
| Refresh the package catalog | When you want an upgrade or search to use fresh package information | `apt update` downloads package information from configured sources. `brew update` fetches the latest Homebrew and formula definitions. |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Copying installer commands from untrusted pages | Under `sudo`, the copied commands run as the superuser or another user that the security policy permits | Obtain software only from official sources, as OWASP advises for software components, and inspect package metadata. |
| Mixing package manager and manual installs for one tool | With two copies on `PATH`, a `PATH` search finds the one in the earliest directory, and Bash can also reuse a path it remembered from an earlier search | If you want one command name to point to one copy, choose one installation method and keep one copy on `PATH`. Use `command -v` to see which copy Bash would run. |
| Ignoring update output | `apt upgrade` can install new packages, and `apt full-upgrade` can remove installed ones | If APT asks you to confirm, use its package plan to decide whether those changes are acceptable. Afterward, use the version check from the previous section to see which version the tool reports. |

## When You'd Use This vs Alternatives

| Situation | Prefer | Reason |
|-----------|--------|--------|
| Installing a terminal utility | `apt`, `dnf`, `pacman`, or `brew` | Each of these has commands to install, upgrade and remove packages. |
| Installing a fast-moving vendor CLI | Official vendor repository or installer | The vendor documents its supported install methods and versions; for `kubectl`, the Kubernetes documentation also states which cluster versions it supports. |
| Installing libraries for one application | Project-level package manager or isolated environment | A Python virtual environment, for example, has its own installed Python packages, isolated from other environments. |
| Diagnosing what is already installed | Package metadata commands | In `dpkg-query --list` output, the second status letter shows whether a package is installed (`i`) or only its configuration files remain (`c`). |

## Common Mistakes

| Mistake | What Happens | How to Fix It |
|---------|--------------|---------------|
| Forgetting `sudo` with `apt install` on Linux | The install stops with an error, because installing a system package needs root privileges. | Re-run the install as `sudo apt install package-name`, then read the package plan, and the prompt if `apt` shows one. |
| Using `sudo` with Homebrew formula installs | Running a `brew` command with `sudo` trusts the Homebrew prefix owner, and anyone who can modify Homebrew's code, to run arbitrary code as root. | Use `brew install package-name` without `sudo` unless official Homebrew documentation says otherwise for a special case. |
| Assuming the local package catalog is current | Other `apt` commands, such as upgrades, operate on the package information that `apt update` downloads. | If you want fresh catalog data, `sudo apt update` downloads package information and `brew update` fetches the latest formula definitions. |
| Ignoring the dependency list | The plan can include packages that the named package requires and that you did not name. | Use `apt-get install -s package-name` to see the simulated changes. The real install can show the new packages, counts of package changes, and space needed. |
| Typing a package name from memory | When APT's package information has no entry for the typed name, `apt` reports `Unable to locate package`. | Use `apt search keyword` or `brew search keyword`, then inspect the candidate with `apt show` or `brew info`. |
| Deleting installed files by hand | `dpkg --verify` can list a deleted file as `missing`. | To remove the whole package, APT has `sudo apt remove package-name` and Homebrew has `brew uninstall package-name`. |
| Treating updates as harmless on servers | An upgrade can install new packages, and a full upgrade can remove installed ones. | Use the plan to see whether the proposed changes affect software your server needs. After the update, check whether that software still works and reports the version you expected. |

## Quiz

Use these scenarios to test whether you can reason about package management rather than only recall command names. Each answer explains why the command fits the situation.

<details><summary>Question 1: You need to execute software installations for <code>htop</code>, <code>tree</code>, and a Kubernetes client on an Ubuntu learning machine. A friend suggests downloading random binaries from search results because it seems faster. What package-management approach should you choose first, and why?</summary>

Start with the operating system package manager or the official vendor installation instructions, not random search-result binaries: OWASP's guidance is to obtain software components only from official sources over secure links. A package manager gives you a repeatable command, dependency handling, version metadata, and a removal or upgrade path. For Kubernetes tooling, follow the official documentation, which states which `kubectl` versions work with your cluster.

</details>

<details><summary>Question 2: You compare package managers across two machines: Ubuntu uses <code>apt</code>, macOS uses <code>brew</code>, and Fedora documentation mentions <code>dnf</code>. What should stay conceptually the same even though the commands differ?</summary>

The shared concept is that these package managers can search for packages, handle dependencies, install packages, and provide update and removal commands. The command syntax differs, and after its initial installation Homebrew does not need `sudo` to install formulae. Refresh metadata, inspect package details, choose a source, and verify the result.

</details>

<details><summary>Question 3: You no longer need a package on a shared Ubuntu server. What is the difference between remove, purge and autoremove, and what should you check first?</summary>

`remove` removes the package but leaves its modified configuration files behind; `purge` also removes those configuration files. `autoremove` targets automatically installed dependencies that are no longer needed. Check the proposed removal list and whether other users or services need the software before confirming.

</details>

<details><summary>Question 4: You evaluate a security update for a command-line tool on a shared development server. Why is "always auto-upgrade everything immediately" too simplistic, and what safer workflow should you use?</summary>

Automatic upgrades download and install new versions without anyone reading the plan first. OWASP counts both untested compatibility of updated libraries and failure to upgrade in a timely fashion as signs of vulnerable components, and NIST describes patch management as identifying, prioritizing, acquiring, installing and verifying the installation of updates. Refresh metadata, review the list of available upgrades, test the update where you can, apply it promptly, and verify the installed version afterward.

</details>

<details><summary>Question 5: You install a small weather CLI and the package manager plans to install several dependencies, including a networking library. Should you cancel just because extra packages appear?</summary>

Not automatically. Extra packages may be packages the program depends on, which it requires, or packages it recommends, which are found together with it in all but unusual installations. Preview the plan with `apt-get install -s` followed by the CLI's package name, an estimate that changes nothing, then read the list and inspect any unfamiliar package with `apt show` before you install; if `apt` asks for confirmation, answering no aborts the install.

</details>

<details><summary>Question 6: A teammate's laptop runs a different <code>htop</code> than yours. Which commands would you compare on Ubuntu and macOS before reinstalling anything, and what would each tell you?</summary>

On Ubuntu, compare `command -v htop` (what the shell resolves `htop` to), `htop --version` (the version that `htop` reports), and `apt-cache policy htop` (the installed and candidate versions, and the priority and package lists APT shows for each version). On macOS, compare `command -v htop`, `htop --version`, and `brew info htop`.

</details>

## Hands-On Exercise: Your First Software Installations

Exercise scenario: you are writing the setup notes for the two-laptop study group from earlier in this module. Prove each step on your own machine first: refresh the catalog, install `htop` and `tree`, run them, then find, list and inspect packages the way a teammate would when something looks different. Tasks 1 to 3 show every command. In Tasks 4 and 5 you choose the commands yourself, with hints if you need them, and Task 6 asks you to diagnose transcripts without a recipe. Finish with the cleanup.

Use either the Ubuntu/Debian path or the macOS path depending on your machine. If you are using a temporary lab environment, the package lists and installed package counts can differ from your personal computer.

On Windows, follow the Ubuntu path in the [Windows Subsystem for Linux](https://learn.microsoft.com/en-us/windows/wsl/install), which installs Ubuntu by default, or in the [linked Killercoda scenario](https://killercoda.com/kubedojo/scenario/prereq-0.9-packages), which runs this lab on Ubuntu.

### Task 1: Refresh the Package Catalog

On Ubuntu or Debian, refresh the package list before installing anything. This task uses `apt-get update`, the scripting counterpart of `apt update`. The `--error-on=any` option makes the command fail if any source could not be refreshed, so a successful finish means the refresh worked. Read the output and notice that this command downloads metadata rather than installing any update.

```bash
sudo apt-get update --error-on=any
```

On macOS, refresh Homebrew's metadata. If Homebrew is not installed on your machine, use the official Homebrew installation documentation before continuing rather than copying installer commands from an unrelated page.

```bash
brew update
```

<details><summary>Solution notes for Task 1</summary>

The successful result is not a particular package count. The important sign is that the command completes without authentication, network, or repository errors; with `--error-on=any`, any such error also makes it exit with a failure status. If Linux asks for your password after `sudo`, type it even though the terminal normally does not display characters.

</details>

### Task 2: Install and Run `htop`

On Ubuntu or Debian, first predict what happens when you ask `apt` to install `htop` without `sudo`, then run it as your ordinary user and read the error. If your lab shell is already root, skip this command and read the solution notes for this task instead.

```bash
apt install htop
```

Before you install, preview the plan. The `-s` option of `apt-get` simulates the install without changing the system, and an ordinary user can run it:

```bash
apt-get install -s htop
```

The preview is an estimate: `apt` changes the default value of some options compared with `apt-get`, an ordinary user might not have read access to all APT configuration, and locking is disabled, so the system state could change while it runs. Now install `htop` with `sudo` and read the plan `apt` prints. `apt` can install without asking for confirmation, so the preview is your chance to review the plan; if it does ask, type `y` only if the plan matches your expectations. The `-y` option answers yes to prompts automatically, so this exercise leaves it out.

```bash
sudo apt install htop
```

On macOS, install the same tool with Homebrew. Notice again that both commands name `htop`, and the Homebrew form has no `sudo`.

```bash
brew install htop
```

Run `htop` after installation. Explore the meters at the top of the screen and the process list, then press `q` to quit the interactive screen.

```bash
htop
```

<details><summary>Solution notes for Task 2</summary>

Without `sudo`, `apt install` runs as your ordinary user, without the root privileges that installing a system package needs, so it stops with an error. Look for `Could not open lock file` and `are you root?`: APT reports the first when it cannot open its lock file, and the second when it then cannot take that lock. `sudo` runs the command as root, which is why the second install can proceed. A successful `htop` run opens the interactive interface. If the command is missing, verify that the install completed successfully and that you are using the same terminal environment where the package manager placed the executable.

</details>

### Task 3: Install and Use `tree`

On Ubuntu or Debian, install `tree` through `apt`. Read the plan it prints, and if it asks for confirmation, answer `y` only if the plan looks right. This utility is small, but it teaches the same install pattern you will later use for more important tools.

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

The listing should show `notes`, `recipes`, `desserts` and `tiramisu.txt`, the folders and the file you just created, and end with a report of the directories and files it listed.

Now predict what `tree` prints for a folder that does not exist, then check:

```bash
tree ~/kubedojo-no-such-folder
```

Finally, limit the depth. The `-L 1` option means "show only one level deep," so this listing shows `notes` and `recipes` but not `desserts` or `tiramisu.txt`:

```bash
tree -L 1 ~/kubedojo-tree-practice
```

<details><summary>Solution notes for Task 3</summary>

If `tree` ran and printed a message about the missing folder, the program itself is installed, so treat that message as a file-system state issue rather than a package issue. Before reinstalling a package, test it against a directory you know exists, as you did with the practice folder.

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

The installed list, the search results and a version string answer the three questions. When `apt` output goes into a pipe, `apt` by default also prints a warning that it does not have a stable CLI interface; the warning does not stop the command. `apt search` searches each machine's own list of available packages, which `apt update` downloads from that machine's configured sources. Keep the version string for your setup notes.

</details>

### Task 5: Inspect Dependencies

Now explain `htop` to your study group: what it depends on and, on Ubuntu or Debian, whether the installed version matches the candidate, the version APT's policy selects for installation. On macOS, ask instead whether Homebrew lists `htop` as outdated. Decide which metadata commands answer each part before you open the hints.

<details><summary>Hint 1: where the answers live</summary>

The package manager's metadata answers both parts. One command shows a package's details, another lists its dependencies, and a third compares the installed version with the candidate version. On macOS, one Homebrew command shows a summary, another lists dependencies, and a third lists outdated packages.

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
brew deps htop
brew outdated htop
```

</details>

<details><summary>Solution notes for Task 5</summary>

You are not expected to memorize every dependency. The success condition is that you can explain at least one dependency or package detail in your own words. `apt show` lists the version, dependencies, source and description. `apt-cache depends` lists each dependency `htop` has. In package metadata, `Depends` names what a package needs, while `Suggests` names related packages that are not needed to install it. In the `apt-cache policy` output, the `Installed:` line shows the version on your machine and the `Candidate:` line shows the version APT's policy selects for installation; the version table beneath them lists each version with its priority and the package lists APT knows it from. On macOS, `brew info` shows a summary of information about `htop`, `brew deps htop` shows the runtime dependencies of the installed `htop` formula, and `brew outdated htop` lists `htop` only if a newer version is available. That explanation is the bridge between running commands and diagnosing package behavior.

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

Transcript A: APT prints `Unable to locate package nginx` when its package information has no entry for that name; that information comes from the configured sources through `apt update`. The transcript does not show whether the name, the configured sources or the refresh is the problem. Check the spelling with `apt search nginx`. On an authorized practice machine, run `sudo apt-get update --error-on=any`; if it fails, stop and diagnose the errors it prints. Only after a successful refresh, check that `apt-cache policy nginx` shows a version on its `Candidate:` line before you try the install again.

Transcript B: The plan adds seven packages that were not named, among them `xterm` and `libx11-6`, and needs 18.5 MB of additional disk space. `apt-cache depends net-speed-check` lists the tool's dependencies, and `apt show` displays each package's details. Answer no at the prompt to abort the install, then inspect those details before deciding whether this tool belongs on the server.

Transcript C: The simulated outputs show `htop 3.0.5` on workstation A and `htop 3.3.0` on workstation B. Compare `command -v htop`, `apt show htop`, and `apt-cache policy htop` on each machine to inspect what the shell resolves `htop` to, the package's details, the installed and candidate versions, and the priority and package lists APT shows for each version, before reinstalling anything.

</details>

### Success Criteria

- [ ] Execute software installations for `htop` and `tree` using the package manager for your operating system.
- [ ] Explain the error `apt install` prints without `sudo` and why `sudo` changes the outcome.
- [ ] Compare the Ubuntu/Debian and macOS command shapes for update, install, search, list, and inspect workflows.
- [ ] Evaluate update and removal commands by explaining what changes they make and when you would be cautious.
- [ ] Find a package's dependencies with `apt show` or `apt-cache depends` on Ubuntu or Debian, or with `brew deps` on macOS.
- [ ] Check whether a package's installed version matches the candidate with `apt-cache policy`, or on macOS whether `brew outdated` lists it.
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

If APT removed `tree` successfully, the installed list has no entry for it. On macOS, run `rm -r ~/kubedojo-tree-practice` and `brew uninstall tree`, then check that `brew list` no longer shows `tree`. Before running `apt purge`, `apt autoremove` or `brew autoremove`, explain what each would remove and read its list first.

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
- Linux man-pages: [hier(7)](https://man7.org/linux/man-pages/man7/hier.7.html), [execve(2)](https://man7.org/linux/man-pages/man2/execve.2.html) and [ld.so(8)](https://man7.org/linux/man-pages/man8/ld.so.8.html)
- [POSIX.1-2024: environment variables, including PATH](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html)
- [OWASP Top 10 2021: A06 Vulnerable and Outdated Components](https://github.com/OWASP/Top10/blob/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md)
- [NIST SP 800-40 Rev. 4: Guide to Enterprise Patch Management Planning](https://csrc.nist.gov/pubs/sp/800/40/r4/final)
- [Homebrew documentation: Installation](https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md)
- [Homebrew documentation: FAQ](https://github.com/Homebrew/brew/blob/7.0.19/docs/FAQ.md)
- [Homebrew documentation: Manpage](https://github.com/Homebrew/brew/blob/7.0.19/docs/Manpage.md)
- [Homebrew documentation: Formula Cookbook](https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md)
- [Ubuntu noble: dnf manual](https://manpages.ubuntu.com/manpages/noble/man8/dnf.8.html)
- [Debian trixie: pacman manual](https://manpages.debian.org/trixie/pacman-package-manager/pacman.8.en.html)
- [Microsoft Learn: Windows Package Manager](https://learn.microsoft.com/en-us/windows/package-manager/winget/)
- [Microsoft Learn: Install WSL](https://learn.microsoft.com/en-us/windows/wsl/install)
- [Python documentation: venv](https://github.com/python/cpython/blob/v3.14.0/Doc/library/venv.rst)
- [Kubernetes documentation: Install tools](https://kubernetes.io/docs/tasks/tools/)

## Next Module

**Continue to**: [Module 0.10: What is the Cloud?](/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud/) - You now have the package-management foundation you need to install cloud and Kubernetes tooling without treating every setup guide as a mystery.
