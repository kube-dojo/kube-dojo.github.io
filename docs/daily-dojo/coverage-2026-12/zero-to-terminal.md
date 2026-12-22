# Coverage tables: Zero to Terminal

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 0.1: What is a Computer?

Pack `ztt-module-0.1`: 4 units, 7 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose whether CPU, RAM, disk or program behaviour limits a slow computer and name the missing evidence** | unit 1, 3 | **partly practised** | |
| Pauses while switching between many open programs point first to RAM: check memory pressure and swap activity. | unit 1; quiz 1, 4; prediction; lab | practised |  |
| Used memory includes reclaimable cache; read `available` memory or memory pressure to see whether RAM is short. | quiz 4; lab | **unit missing** | `read-a-memory-snapshot` |
| A swap total from one snapshot does not show ongoing paging; compare repeated readings with the time of the delay. | quiz 4; lab | **unit missing** | `read-a-memory-snapshot` |
| Suspect the CPU when the whole system stays almost fully busy during the delay while memory pressure is low. | quiz 4; lab | **unit missing** | `cpu-is-the-bottleneck` |
| One process at 100% may mean one logical CPU, not a saturated machine; read the system-wide summary. | lab | **unit missing** | `cpu-is-the-bottleneck` |
| Space runs out per filesystem, so check the one holding the path that failed, not just the root. | lab | **unit missing** | `check-the-right-filesystem` |
| A disk with plenty of free space can still be slow; slow file access calls for storage activity, not free space. | quiz 5; prediction | **unit missing** | `match-the-fix-to-the-bottleneck` |
| Each fix suits one bottleneck: free space for a full disk, RAM for swapping, an SSD for slow file access. | quiz 1, 5; prediction; lab | **unit missing** | `match-the-fix-to-the-bottleneck` |
| If one app freezes while music and mouse carry on, suspect that program, not the whole computer. | lab | **unit missing** | `how-wide-is-the-failure` |
| A site that is slow on every device points to the network or remote service, not to your computer. | lab | **unit missing** | `how-wide-is-the-failure` |
| If a problem disappears after a restart, repeat the task to see whether it returns. | nothing | leave in the lesson |  |
| **O2. Compare RAM and storage and predict what a power loss destroys or preserves** | unit 1, 2, 3 | **partly practised** | |
| Free storage says nothing about RAM: 256 GB of disk does not give a machine 256 GB of memory. | unit 1; quiz 1, 5; lab | practised |  |
| After a power cut the last saved version normally remains, while changes held only in RAM are at risk. | unit 2; quiz 2; lab | practised |  |
| Saved is not safe forever: theft, failure or deletion needs a second copy elsewhere, not a bigger disk. | quiz 2 | **unit missing** | `saved-is-not-backed-up` |
| **O3. Evaluate whether a Windows or macOS laptop can follow Linux-based Kubernetes examples** | no unit | **no unit question** | |
| Your laptop’s system is separate from the cluster’s: control planes need Linux, and Windows workers run Windows workloads. | quiz 6 | **unit missing** | `laptop-os-and-cluster-os` |
| On Windows or macOS, get Linux tools through WSL, a virtual machine or a remote machine, as the exercise requires. | quiz 6 | **unit missing** | `laptop-os-and-cluster-os` |
| **O4. Make a personal inventory of specs and current resource pressure** | unit 4 | **practised** | |
| GB and GiB count the same bytes in different steps, so a smaller number does not mean lost space. | unit 4 | practised |  |
| Record CPU, RAM, disk size and free space, and system version with your system’s own screens or commands. | lab | better in the lab |  |
| Open the system monitor and find the processes using noticeable CPU and memory. | lab | better in the lab |  |
| **O5. Predict what happens when RAM, disk space or CPU time runs out** | unit 1, 3 | **partly practised** | |
| When RAM fills, the system swaps to disk and slows down; in severe cases it terminates programs. | unit 1; prediction | practised |  |
| When more work is ready than the CPU can run, tasks share its time and are delayed; none gains capacity. | nothing | **unit missing** | `cpu-is-the-bottleneck` |
| A full disk makes saves, updates, downloads and logs fail even when CPU and RAM are free. | unit 3; lab | practised |  |
| **Serves no stated outcome** | | | |
| Clock speed alone does not rank processors, and extra cores help only software that can use them. | lab | leave in the lesson |  |
| The operating system shares CPU time, separates process memory and enforces file permissions. | nothing | leave in the lesson |  |
| A scheduler compares a workload’s memory request with what remains; spare CPU cannot replace memory. | quiz 3; prediction; lab | leave in the lesson |  |
| Early memory used magnetic rings, and SSDs have no moving parts. | nothing | leave in the lesson |  |

## Module 0.2: What is a Terminal?

Pack `ztt-module-0.2`: 4 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare graphical and terminal interfaces and choose the better one for a task** | unit 1 | **practised** | |
| Use the terminal for exact, repeatable or remote work and a GUI where layout, charts or discovery matter. | unit 1; quiz 4, 5; prediction | practised |  |
| **O2. Open a terminal and diagnose the prompt of your shell** | unit 2, 3, 4 | **partly practised** | |
| Open a terminal on your own operating system. | lab | better in the lab |  |
| Prompt parts can name the user, machine and current directory, where `~` means your home directory. | quiz 2; prediction; lab | **unit missing** | `read-the-prompt` |
| A successful command may print nothing; a returned prompt means the shell is ready for another command. | nothing | **unit missing** | `is-the-shell-ready` |
| Compare with your own normal prompt: `>` can mean unfinished input in Bash but is normal in PowerShell. | quiz 1; lab | **unit missing** | `is-the-shell-ready` |
| **O3. Run text, date, `whoami` and `hostname` commands and interpret the output** | unit 3 | **partly practised** | |
| Prompt labels can be customised, so confirm the session with `whoami` and `hostname` before changing anything. | unit 3; quiz 2; prediction; lab | practised |  |
| A timestamp needs its time zone, and the clocks checked, before you compare two machines or logs. | quiz 3; lab | **unit missing** | `timestamps-need-a-zone` |
| A command line is a command name, then options that change behaviour and arguments it acts on. | quiz 6 | leave in the lesson |  |
| Print text and the date with the commands of your own shell. | lab | better in the lab |  |
| The shell runs a command inside `$()` and puts its result into the text. | quiz 7; lab | leave in the lesson |  |
| **O4. Debug copied prompt symbols, typos, incomplete quotes and long-running commands** | unit 2, 4 | **partly practised** | |
| A `$` or `%` before an example command is a prompt cue; type only what follows it. | unit 2; lab | practised |  |
| Output that keeps coming without a prompt means a program still runs; press Ctrl+C once and wait. | lab | **unit missing** | `is-the-shell-ready` |
| An open quote leaves the command unfinished: close the quote to run it, or press Ctrl+C to discard it. | unit 4; quiz 1; lab | practised |  |
| Unquoted spaces split text into separate arguments; quotes keep it as one, though `echo` output can look the same. | lab | **unit missing** | `quotes-make-one-argument` |
| `command not found` names the word the shell looked up: suspect a typo, a copied prompt symbol or a missing tool. | quiz 6; lab | **unit missing** | `read-command-not-found` |
| Predict, run and compare; change one thing between attempts and read the whole error first. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| Before repeating a saved command or loop, check that its effects and target still fit. | prediction | leave in the lesson |  |
| A shared script should use standard command names, not your own aliases. | nothing | leave in the lesson |  |
| Terminals began as hardware that sent keystrokes to a computer. | nothing | leave in the lesson |  |

## Module 0.3: First Terminal Commands

Pack `ztt-module-0.3`: 4 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Navigate with `pwd`, `ls` and `cd` and diagnose a command run in the wrong place** | unit 1 | **partly practised** | |
| A relative name is created where the shell stands; `mkdir` succeeds there and does not move you into the folder. | unit 1; quiz 1; lab | practised |  |
| `..` is the parent, so a sibling folder is reached with `../storage`, not with `storage`. | lab | **unit missing** | `path-through-the-parent` |
| `cd ~` returns home from anywhere, and an absolute path works from anywhere. | quiz 5; lab | leave in the lesson |  |
| `ls -a` adds names that start with a dot; `-l` adds details such as the last change. | prediction | leave in the lesson |  |
| Move with `cd`, confirm with `pwd` and inspect with `ls` around every change. | quiz 1, 5; lab | better in the lab |  |
| **O2. Create with `mkdir`, `touch`, `cp` and `mv` and compare copy with move** | unit 1, 2 | **partly practised** | |
| `mkdir -p` creates missing parents and accepts an existing folder, so its success does not prove the folder is new. | quiz 4; lab | **unit missing** | `mkdir-with-parents` |
| `touch` on an existing file keeps its contents and only updates its times. | lab | leave in the lesson |  |
| `cp` leaves the original and makes a second file; `mv` relocates or renames and leaves one. | unit 2; quiz 2; lab | practised |  |
| `cp` and `mv` can overwrite an existing destination file, so check for that name first. | lab | **unit missing** | `silent-overwrite` |
| Without the trailing slash, `cp menu.txt cafe` creates a file named `cafe` when the folder is missing. | nothing | **unit missing** | `copy-into-a-folder` |
| Copying or removing a folder with its contents needs `-r`. | quiz 7; lab | leave in the lesson |  |
| Unquoted spaces make `mkdir my folder` create two folders. | nothing | leave in the lesson |  |
| **O3. Delete safely with `rm`: judge risk, confirm targets, remove only intended paths** | unit 3 | **partly practised** | |
| `rm` removes a file at once with no Trash or Undo; only a backup, copy or version control brings it back. | unit 3; quiz 3; prediction | practised |  |
| When a mistake would be costly, move the file to a holding folder first and delete later. | quiz 3 | **question missing** | unit 3 |
| Before `rm -r`, check the location, the entry with `ls -ld` and the whole tree with `ls -laR`. | quiz 7; lab | **unit missing** | `inspect-before-rm-r` |
| `rm -f` suppresses prompts, and the built-in guard protects only `/`, not other folders you name by mistake. | nothing | **unit missing** | `inspect-before-rm-r` |
| A listing that starts with `l` and shows `name -> target` is a link, so stop before changing it. | lab | leave in the lesson |  |
| **O4. Combine commands with pipes and filters to inspect files** | unit 4 | **partly practised** | |
| `>` sends output into a file and replaces whatever the file held. | nothing | **unit missing** | `silent-overwrite` |
| A pipe feeds the left command’s output to the right one: `ls \| head -n 5` keeps the first five lines. | unit 4; prediction; lab | practised |  |
| Empty `grep` output means no line matched; look at the unfiltered input before you call it broken. | unit 4; quiz 6; lab | practised |  |
| `history \| grep` finds an earlier command, within the entries your shell keeps or shows. | quiz 6; prediction | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| `clear` empties the display, not the disk, and earlier output may be gone; history keeps commands, not output. | nothing | leave in the lesson |  |
| The linked lab checks files in the `ubuntu` home, so switch to that account first. | nothing | leave in the lesson |  |

## Module 0.4: Files and Directories

Pack `ztt-module-0.4`: 4 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Navigate absolute and relative paths and choose the safer form** | unit 1 | **partly practised** | |
| The tree starts at `/`; home, `/etc`, `/var/log` and `/tmp` hold different kinds of files. | nothing | leave in the lesson |  |
| A relative path starts from the working directory, so the same text names another file from elsewhere. | unit 1; quiz 2; lab | practised |  |
| Choose an absolute path for a fixed file in a script and `~` for each user’s own configuration. | quiz 2; prediction | **unit missing** | `pick-path-form` |
| A leading unquoted `~` expands to your own home; inside double quotes it stays literal. | quiz 1; prediction | **unit missing** | `pick-path-form` |
| `./script.sh` names a script here; a bare name is searched for in the command directories. | nothing | leave in the lesson |  |
| Use `pwd`, `cd ..` and `cd -` to find your place and go back. | lab | better in the lab |  |
| **O2. Read files with cat, head and tail and select by size and purpose** | unit 2 | **practised** | |
| `cat` prints everything, `head` the start, `tail` the end: choose by the part you need. | unit 2; quiz 5; prediction; lab | practised |  |
| **O3. Interpret `ls -l` permissions and diagnose who can read, write or enter** | unit 4 | **partly practised** | |
| `ls -l` shows owner and mode without printing contents; `ls -ld` shows the directory entry, not its list. | quiz 3, 6; lab | **unit missing** | `inspect-the-entry` |
| The mode string is a type character, then owner, group and others sets of `rwx`. | unit 4; lab | practised |  |
| Only one set applies: owner first, else group, else others, even when a later set grants more. | quiz 4; lab | **unit missing** | `which-set-applies` |
| On a directory `r` lists names and `x` lets you enter it or look up a known name. | unit 4; quiz 6 | practised |  |
| Adding or removing a name needs `w` and `x` on the containing directory, not `w` on the file. | nothing | **unit missing** | `change-names-in-a-directory` |
| Trace a failing path one component at a time: missing name, regular file in the way, or missing `x` or `r`. | lab | **unit missing** | `trace-the-path` |
| **O4. Find dotfiles and explain what the dot does not protect** | unit 3 | **practised** | |
| A leading dot only hides a name from plain `ls`; `ls -a` shows it and permissions still decide access. | unit 3; quiz 3; prediction; lab | practised |  |
| **Serves no stated outcome** | | | |
| `>` empties an existing file before writing. | prediction; lab | leave in the lesson |  |
| Backslashes, a missing space, or `touch` for `mkdir` break a path command. | nothing | leave in the lesson |  |
| `/dev/null` and `/proc` are paths that are not ordinary files. | nothing | leave in the lesson |  |

## Module 0.5: Editing Files

Pack `ztt-module-0.5`: 4 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Create and edit plain text files with nano** | unit 1, 2 | **partly practised** | |
| Typing changes nano’s buffer; the file on disk changes only at Write Out, and `cat` reads the disk. | unit 2; quiz 1; prediction; lab | practised |  |
| If a saved edit seems missing, check the file name confirmed at Write Out and the directory you were in. | quiz 1; prediction | **unit missing** | `edit-landed-elsewhere` |
| Before a remote edit, confirm the machine with `hostname` and the directory with `pwd`. | quiz 8; prediction | leave in the lesson |  |
| `^O` in the menu means hold Ctrl and press O, not type a caret. | quiz 2; lab | better in the lab |  |
| Move lines with Ctrl+K and Ctrl+U; repeated cuts stack, so read the final order. | quiz 7; lab | better in the lab |  |
| Search for the full setting name, then check that the match is an active line, not a comment. | prediction; lab | better in the lab |  |
| **O2. Write and verify a simple Bash script** | unit 3 | **partly practised** | |
| The `#!/bin/bash` first line names the interpreter for a direct run; a `.sh` ending does not. | unit 3; quiz 4; lab | practised |  |
| Bash runs `$(date)` at every run, so the same saved script prints new values each time. | lab | **unit missing** | `evaluated-on-each-run` |
| An unclosed quote may be reported at a later line than the one that opened it. | lab | **unit missing** | `syntax-error-line` |
| A saved edit proves only that text was written; run the script or the program’s configuration check before relying on it. | lab | **unit missing** | `saved-is-not-working` |
| Write, save, permit and run a short script that combines several commands. | lab | better in the lab |  |
| `./name` runs the file here; a bare name goes through Bash’s command lookup. | nothing | leave in the lesson |  |
| **O3. Diagnose and fix a missing owner execute bit** | unit 4 | **partly practised** | |
| `bash script` needs only read permission, while `./script` also needs execute permission and an interpreter. | quiz 4 | **question missing** | unit 3 |
| `Permission denied` on your own script: read the mode and add a missing owner bit with `chmod u+x`. | unit 4; quiz 3; prediction; lab | practised |  |
| If the execute bit is set and access is still denied, repeating `chmod` will not help; check path access or `noexec`. | quiz 3 | **unit missing** | `which-layer-failed` |
| Separate the layers: denied means it never started, a syntax error means Bash cannot parse it, wrong output means wrong commands. | quiz 7; lab | **unit missing** | `which-layer-failed` |
| **O4. Choose between nano, vim, `cat` and other viewers** | unit 1 | **partly practised** | |
| For a small terminal edit choose nano; vim’s modes can turn typing into commands, and `cat` cannot edit. | unit 1; quiz 5 | practised |  |
| To only look, use a viewer: `cat` for a short file, `tail` for the end, `less` to browse a long one. | quiz 6; lab | **question missing** | unit 1 |
| **Serves no stated outcome** | | | |
| Check that the editor is GNU nano; `nano -I` skips local settings that change its keys. | nothing | leave in the lesson |  |
| Use `file` to see whether something is plain text before you edit it. | nothing | leave in the lesson |  |
| A here-document with a quoted delimiter saves `$(...)` as text to be expanded later. | nothing | leave in the lesson |  |

## Module 0.6: Git Basics — Track Your Work

Pack `ztt-module-0.6`: 5 units, 13 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose repository state from `git status`, `git diff` and `git log`** | unit 3 | **partly practised** | |
| Read the `git status` headings: untracked, changes not staged and changes to be committed are three different states. | quiz 2; prediction; lab | **question missing** | unit 2 |
| Plain `git diff` shows unstaged changes; `git diff --staged` shows what the next commit records. | unit 3; quiz 3; lab | practised |  |
| In a patch `-` is removed, `+` is added and a changed value shows as both; ask what the field controls. | prediction; lab | **unit missing** | `read-a-patch` |
| A clean status means nothing is uncommitted; it does not mean correct, secure or free of ignored files. | nothing | leave in the lesson |  |
| Use `git log` for committed history, `git status` for file states and `git diff` for uncommitted lines. | quiz 1, 3; lab | **unit missing** | `pick-the-inspection-command` |
| Pushing shares work and does not deploy it, so the live system may run another revision than the newest commit. | quiz 1 | **unit missing** | `pushed-is-not-deployed` |
| **O2. Build focused commits by staging selected changes** | unit 1, 2, 3 | **partly practised** | |
| `git commit` records only what is staged; other edits stay on disk outside the commit. | unit 1; quiz 2; prediction; lab | practised |  |
| `git add` stages the file as it is now; a later edit stays out until you stage it again. | unit 2; lab | practised |  |
| Give each commit one reason, so that it can be reviewed and reverted alone. | lab | **unit missing** | `one-reason-per-commit` |
| A commit message states the reason for the change, not just "update" or "fix". | lab | **unit missing** | `one-reason-per-commit` |
| `git restore --staged` unstages and keeps your edit; plain `git restore` overwrites the edit with the staged copy. | lab | **unit missing** | `unstage-or-discard` |
| **O3. Set up Git safely: identity, new repository and ignore policy** | unit 5 | **partly practised** | |
| `user.name` and `user.email` only label commits; the login and permission for a push are separate. | quiz 4 | **unit missing** | `author-identity` |
| `--local` sets the identity for this repository, while `--global` changes it for the whole account. | lab | **unit missing** | `author-identity` |
| `.git` holds the local history, so deleting it to reset a project destroys that history. | quiz 6 | **unit missing** | `git-folder-is-the-history` |
| Ignoring and untracking leave old commits intact, so a pushed credential must be revoked or rotated. | unit 5; quiz 5; prediction | practised |  |
| An ignore rule has no effect on a tracked file; `git rm --cached` plus a commit stops tracking it. | quiz 5 | **question missing** | unit 5 |
| An ignore pattern hides only matching names: `*.tfstate` covers all such files, `secret-keys.yaml` does not cover `secret-keys.txt`. | quiz 5; prediction; lab | **unit missing** | `which-files-match` |
| A later `!` pattern makes an exception, and a leading `/` anchors it to the ignore file’s folder. | lab | better in the lab |  |
| **O4. Compare local and remote history; choose clone, push, pull, fetch or conflict resolution** | unit 4 | **partly practised** | |
| Use `git clone` when the project already exists and `git init` only for a new one. | lab | **unit missing** | `init-or-clone` |
| When a push is rejected, fetch and compare both histories; forcing can remove a teammate’s commit. | unit 4; quiz 7; prediction; lab | practised |  |
| Fetch updates only your record `origin/main`; your branch and working files stay as they were. | prediction; lab | **question missing** | unit 4 |
| If each side has commits the other lacks, the histories have diverged and a fast-forward is impossible. | prediction; lab | **unit missing** | `has-it-diverged` |
| Merge keeps both histories; rebase replays your commits with new IDs, so use it only on unshared work. | quiz 7; prediction; lab | **unit missing** | `merge-or-rebase` |
| For a conflict, agree the value, remove the markers, stage the file, commit the merge, then verify and push. | quiz 7 | **unit missing** | `resolve-a-conflict` |
| Save or commit edits you still need before you integrate fetched work. | prediction; lab | leave in the lesson |  |
| `-u` records which remote branch your branch tracks for later pulls. | lab | leave in the lesson |  |
| **O5. Design a small Git workflow for Kubernetes files with reviewable, leak-free history** | unit 5 | **partly practised** | |
| Read `git status` and `git diff`, then stage named files; `git add .` can take secrets and generated files. | quiz 3; lab | **unit missing** | `inspect-before-staging` |
| Carry out the edit, stage, commit and log cycle in a repository. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| Git began in 2005 and identifies commits by hashes. | nothing | leave in the lesson |  |

## Module 0.7: What is Networking?

Pack `ztt-module-0.7`: 4 units, 10 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose connectivity failures by separating DNS, IP reachability, ports and HTTP status** | unit 2, 3, 4 | **partly practised** | |
| A test proves only the path from where you ran it; run it from the place that fails. | quiz 2 | **unit missing** | `test-from-failing-source` |
| Reaching the router’s local address leaves DNS and everything beyond the router untested. | prediction; lab | **unit missing** | `test-from-failing-source` |
| The port selects the service: one host can answer on one port while another port refuses, so name `address:port`. | unit 2; quiz 6 | practised |  |
| A refusal means no listener or an active rejection; a timeout has several causes; an accepted connection does not prove health. | quiz 6 | **unit missing** | `refused-or-timeout` |
| A failed name lookup tests the name and resolver, not the server. | unit 3; lab | practised |  |
| A `200` from the bare IP may come from another virtual host, so it does not prove the named site works. | lab | **unit missing** | `bare-ip-request` |
| During an address move, resolvers can disagree because one still caches the old record for its TTL. | quiz 3; lab | **unit missing** | `dns-cache-during-move` |
| An empty DNS answer means no record of the requested type, which differs from NXDOMAIN. | nothing | leave in the lesson |  |
| Missing ping replies do not show that a website is down; an HTTP response can still arrive. | lab | **question missing** | unit 4 |
| A `500` proves some HTTP responder answered, not which one; next check the endpoint and the gateway and application logs. | quiz 4; lab | **unit missing** | `what-a-status-proves` |
| A `404` is an HTTP answer: neither a network outage nor proof that the resource is absent. | lab | **unit missing** | `what-a-status-proves` |
| A handoff note gives the command, the result, what stays open and one next check. | lab | better in the lab |  |
| **O2. Compare private and public addresses and explain what NAT changes** | unit 1 | **partly practised** | |
| Addresses in 10/8, 172.16/12 and 192.168/16 are private; other addresses need more evidence before you call them public. | quiz 1; lab | **unit missing** | `reach-a-private-address` |
| An outside client cannot use your private address without an authorized route or a published entry point. | nothing | **unit missing** | `reach-a-private-address` |
| With NAT, a website sees the router’s public address for every private device behind it. | unit 1; quiz 1; prediction; lab | practised |  |
| Compare IPv4 with IPv4: a local IPv4 and an external IPv6 result cannot show NAT. | prediction; lab | **question missing** | unit 1 |
| Find your own address with `hostname -I` or `ipconfig getifaddr`. | lab | better in the lab |  |
| **O3. Use ping, curl and nslookup to gather evidence before changing configuration** | unit 3, 4 | **partly practised** | |
| In `nslookup` output the first address is the resolver; the answer stands under `Name` and must match the expected address. | lab | **unit missing** | `read-nslookup-output` |
| `nslookup` tests a name, `ping` the echo path, `curl` an HTTP request; a ping reply is no proof of a working site. | unit 4; lab | practised |  |
| `curl -I` shows a redirect’s status and the `Location` header with the next URL. | quiz 5; lab | **unit missing** | `check-the-exact-url` |
| Without a scheme, curl generally assumes HTTP, so write `https://` to test HTTPS. | lab | **unit missing** | `check-the-exact-url` |
| Limit probes with `ping -c` and `--max-time`, and use `-sS` so errors stay visible. | lab | better in the lab |  |
| **O4. Trace a request through a Kubernetes Service and choose the next check** | no unit | **no unit question** | |
| Pod, Service, node and load balancer addresses each identify a different thing. | nothing | leave in the lesson |  |
| Callers use the Service’s port; the target port is where the Service forwards on the Pod. | quiz 7; lab | **unit missing** | `service-port-mapping` |
| If the front port answers but the app does not, compare the forwarding target with the port the app listens on. | lab | **unit missing** | `service-port-mapping` |
| A Service name such as `web.shop.svc.cluster.local` names Service then namespace and resolves to the stable cluster IP. | lab | **unit missing** | `trace-a-service-request` |
| A `500` through a Service means the name and an HTTP path worked: confirm the mapping, then find the backend in the logs. | lab | **unit missing** | `trace-a-service-request` |
| **Serves no stated outcome** | | | |
| A LAN connects nearby devices; the Internet connects many networks. | nothing | leave in the lesson |  |
| IPv6 has 128 bits, and some ranges are reserved for documentation. | nothing | leave in the lesson |  |
| Default ports are 80 for HTTP, 443 for HTTPS, 22 for SSH and 53 for DNS. | quiz 6 | leave in the lesson |  |
| ICMP `ttl` and DNS TTL are different things; a proxy may print its own status first. | lab | leave in the lesson |  |
| A failed curl can still leave an empty output file, so check success before reading it. | lab | better in the lab |  |

## Module 0.8: Servers and SSH

Pack `ztt-module-0.8`: 4 units, 7 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose whether a command runs locally or remotely with hostname, whoami and pwd** | unit 1 | **partly practised** | |
| After an SSH login, every command you type runs on the remote machine, so its files change there. | unit 1; prediction; lab | practised |  |
| The prompt is only a clue; `hostname`, `whoami` and `pwd` print the real host, user and directory. | unit 1; lab | practised |  |
| Through `localhost` the host name stays the same; `SSH_CONNECTION` has four values inside a session and is empty outside. | quiz 1, 4; lab | **unit missing** | `am-i-in-a-session` |
| A local listing says nothing about a file made in the remote session; check status and list it there. | prediction; lab | **unit missing** | `verify-where-it-ran` |
| `USER` is a variable that can be overridden, while `whoami` prints the effective user. | prediction | leave in the lesson |  |
| **O2. Make a basic SSH connection with user@host, an optional port and a deliberate disconnect** | unit 2 | **partly practised** | |
| `exit` ends the session; then compare host and `SSH_CONNECTION` with your earlier notes to confirm you are back. | quiz 4; prediction; lab | **unit missing** | `am-i-in-a-session` |
| Build the command as options, then `account@host`; the account belongs to the server, not to your laptop. | quiz 4; lab | **question missing** | unit 2 |
| The client tries port 22 unless `-p` names another port. | unit 2; quiz 4; lab | practised |  |
| `-v` prints connection progress; `-i` alone does not show that a key was offered or accepted. | lab | better in the lab |  |
| `ssh -G` shows the user, host, port and key file without connecting. | lab | better in the lab |  |
| A timeout or refusal stops before login; `Permission denied` means an SSH server answered and authentication failed. | quiz 5; lab | **unit missing** | `read-ssh-failure` |
| `Permission denied (publickey)` lists the methods the server still accepts, so check account and key, not the password. | lab | **unit missing** | `read-ssh-failure` |
| **O3. Compare password and key authentication and their tradeoffs** | unit 3 | **partly practised** | |
| The password prompt does not echo what you type. | nothing | leave in the lesson |  |
| The private key stays with the computer that logs in; only the public key goes to the server’s `authorized_keys`. | unit 3; quiz 2, 3; lab | practised |  |
| A script with no person present needs a key login without prompts; password prompts are off in batch mode. | unit 3; quiz 3; prediction | practised |  |
| Password login sends the password inside the encrypted connection; key login sends a signature, never the private key. | quiz 3; prediction | **question missing** | unit 3 |
| With one key per engineer, the server can refuse one person without changing everybody’s login; a shared password cannot. | prediction | **unit missing** | `one-key-per-person` |
| `sshd` ignores `authorized_keys` that others can write, and `ssh` ignores a private key others can access. | nothing | **unit missing** | `permissions-block-a-key` |
| A lost key passphrase cannot be recovered; you make a new key and list it again. | nothing | leave in the lesson |  |
| **O4. Evaluate access risks before commands that change a server** | unit 4 | **partly practised** | |
| On a first connection, accept the host key only if its fingerprint matches one obtained another way. | lab | **unit missing** | `first-host-key` |
| When a host key changes, stop, keep the old line and compare the fingerprint through the administrator. | unit 4; quiz 7; lab | practised |  |
| A host key lets your client check the server; your own key lets the server check you. | lab | **question missing** | unit 4 |
| If `whoami` prints `root`, permission checks will not stop a mistake, so take more care. | nothing | **unit missing** | `check-before-change` |
| Before a change, name host, user and directory in one sentence, and read first; `rm` hits the machine you are on. | lab | **unit missing** | `check-before-change` |
| **Serves no stated outcome** | | | |
| A server is any computer that provides services to clients, often without a screen and managed over SSH. | prediction | leave in the lesson |  |
| SSH is an encrypted, authenticated protocol; `ssh` is the client and `sshd` the server program. | nothing | leave in the lesson |  |
| `ssh-keygen` asks before replacing a private key but overwrites the `.pub` file, so choose an unused name. | lab | leave in the lesson |  |
| For the same task on many servers, use an automation tool instead of logging in to each. | quiz 6 | leave in the lesson |  |

## Module 0.9: Software and Packages

Pack `ztt-module-0.9`: 5 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Install software from the terminal with your platform’s package manager** | unit 1, 2 | **partly practised** | |
| A command works by name only if its file fits the machine, may be executed and lies in a `PATH` directory. | prediction; lab | leave in the lesson |  |
| Installing with APT as an ordinary user stops with an error; it needs `sudo`. | unit 1; lab | practised |  |
| The `sudo` password prompt normally shows nothing while you type. | lab | leave in the lesson |  |
| `--error-on=any` with `&&` stops the chain when the refresh had an error. | lab | better in the lab |  |
| `Unable to locate package` can mean a wrong name, a missing source or old catalog data; test each before changing anything. | lab | **unit missing** | `package-not-found` |
| An error from `tree` about a missing folder is a file problem, not a package problem. | lab | better in the lab |  |
| **O2. Compare package managers and choose the right one for a system** | unit 1 | **partly practised** | |
| Homebrew formula installs run without `sudo`; adding it runs Homebrew’s code as root. | unit 1; quiz 2; lab | practised |  |
| `apt` belongs to Debian and Ubuntu, `dnf` to Fedora and Red Hat, `brew` to macOS. | quiz 2 | leave in the lesson |  |
| Managers share one workflow with other verbs: `brew update` refreshes information, `brew upgrade` changes installed tools. | quiz 2; lab | **unit missing** | `map-the-workflow` |
| Setup notes name the system, manager, command, expected version and a verification command. | lab | leave in the lesson |  |
| **O3. Evaluate security and stability effects of updating or removing packages** | unit 3, 4 | **partly practised** | |
| A valid repository signature proves where a package came from, not that its code is safe. | nothing | **unit missing** | `trust-the-source` |
| Install commands from a blog can run code as root, so use the official source and inspect the package first. | quiz 1; prediction; lab | **unit missing** | `trust-the-source` |
| `apt update` only refreshes information; the later upgrade works from what it downloaded. | unit 3; lab | practised |  |
| `apt upgrade` never removes an installed package; `apt full-upgrade` can. | unit 3 | practised |  |
| On a shared server, review the list, test where you can, apply updates promptly, then verify version and software. | quiz 4 | **unit missing** | `update-a-shared-server` |
| `remove` leaves changed configuration, `purge` deletes it, and `autoremove` clears unneeded dependencies. | unit 4; quiz 3; lab | practised |  |
| The `autoremove` list can include software you still use, so read it before confirming. | quiz 3; lab | **question missing** | unit 4 |
| Deleting a program’s files by hand leaves APT’s record wrong; remove the package with its manager. | nothing | **question missing** | unit 4 |
| **O4. Diagnose dependencies and installed software from package metadata** | unit 2, 5 | **partly practised** | |
| Extra packages in a plan are usually dependencies or recommendations: read them, then confirm or refuse. | unit 2; quiz 5; lab | practised |  |
| `Depends` is required, `Recommends` is normally installed too, and `Suggests` is not needed for the install. | quiz 5; lab | **question missing** | unit 2 |
| Preview with `apt-get install -s`, because `apt` can install without asking for confirmation. | quiz 5; lab | **question missing** | unit 2 |
| Two programs that need different versions of one shared library can clash when both are installed. | prediction | **unit missing** | `version-conflict` |
| A separate environment gives each application its own copies, but isolates only what is inside it. | prediction | **unit missing** | `version-conflict` |
| `command -v` shows what the shell runs, `--version` what it reports, `apt-cache policy` installed and candidate versions. | unit 5; quiz 6; lab | practised |  |
| With two copies of a tool on `PATH`, the earlier directory wins, so an upgrade may change the other copy. | lab | **unit missing** | `two-copies-one-name` |
| Search by keyword, then read `apt show` or `brew info` before installing. | prediction; lab | better in the lab |  |
| List installed packages through `head`, and expect the `apt` script warning in a pipe. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| A compiler turns source code into a binary; an interpreter runs a script’s text. | nothing | leave in the lesson |  |
| Homebrew has formulae, casks, bottles, taps and a Cellar. | nothing | leave in the lesson |  |
| Choose a `kubectl` version from its own guide so that it fits your cluster. | quiz 1 | leave in the lesson |  |

## Module 0.10: What is the Cloud?

Pack `ztt-module-0.10`: 4 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Explain public cloud as rented capacity and how private and hybrid clouds differ** | unit 1 | **partly practised** | |
| Who may use the infrastructure decides whether a cloud is public, private or community. | unit 1 | practised |  |
| A hybrid cloud binds separate infrastructures together, and a private cloud may also sit off premises. | nothing | **question missing** | unit 1 |
| NIST lists five characteristics, including self-service, pooling, elasticity and measured service. | nothing | leave in the lesson |  |
| With IaaS you manage the operating system, with PaaS only your application, with SaaS you just use the software. | nothing | **unit missing** | `who-runs-each-layer` |
| A cloud is run through programmable interfaces, so creating and deleting resources can be automated. | quiz 1 | leave in the lesson |  |
| **O2. Compare cloud with on-premises and weigh the tradeoffs for a workload** | unit 2 | **partly practised** | |
| On a virtual machine you still patch the system and software; the provider maintains only the hardware. | nothing | **unit missing** | `who-runs-each-layer` |
| A managed database handles some operations; settings, access, retention and cost limits stay yours. | quiz 4 | **unit missing** | `who-runs-each-layer` |
| Renting suits short, bursty or uncertain demand, because you need not buy for a guessed peak. | unit 2; quiz 1, 2 | practised |  |
| The provider protects its infrastructure; access, backups, data protection and cost control stay with your team. | unit 2; quiz 1 | practised |  |
| Owned infrastructure can fit better for steady demand, dedicated resources or strong control. | quiz 6 | **unit missing** | `when-owning-fits` |
| Stopping a virtual machine does not stop charges for its disks and reserved addresses. | prediction; lab | **unit missing** | `idle-still-costs` |
| Test resources keep charging until someone deletes them, so set the cleanup rule, owner and budget alert first. | quiz 2; lab | **unit missing** | `idle-still-costs` |
| Usage cost is rate times machines times hours, so many machines for a short job can be cheap. | nothing | leave in the lesson |  |
| A choice is sticky when moving would change code, data, runbooks or skills, and it needs slower review. | nothing | **unit missing** | `sticky-choices` |
| Choose a provider by the workload’s needs, not by brand or popularity. | quiz 3, 6; lab | leave in the lesson |  |
| Object storage bills stored data, requests and transfer separately. | lab | better in the lab |  |
| Scale up for a busy period and scale back when measured utilization falls. | prediction | leave in the lesson |  |
| **O3. Map compute, storage, networking and database services to computer parts** | unit 3 | **partly practised** | |
| Compute runs code, object storage keeps files apart from any server, and a database holds structured records. | unit 3; quiz 4; prediction | practised |  |
| If servers are healthy and reachable inside but not from the internet, check network rules and routes. | quiz 4; prediction | **unit missing** | `symptom-to-category` |
| Correct password but “permission denied”, or access left after someone leaves, points to identity first. | prediction | **unit missing** | `symptom-to-category` |
| Logs, metrics and traces are three kinds of evidence about a running system. | prediction | leave in the lesson |  |
| Walk an outage from what users see towards the layer that holds the evidence. | prediction | leave in the lesson |  |
| Provider product names and free offers sit in a dated snapshot. | lab | leave in the lesson |  |
| **O4. Diagnose why Kubernetes helps when an app runs across many servers** | unit 4 | **partly practised** | |
| A provider can run the Kubernetes control plane; workloads, permissions and capacity stay your decisions. | nothing | **unit missing** | `who-runs-each-layer` |
| Kubernetes keeps a declared number of copies running, so nobody has to notice a failure and move work by hand. | quiz 5 | **question missing** | unit 4 |
| A replacement copy starts only on a suitable machine with room; desired state creates no capacity. | unit 4; quiz 5; prediction | practised |  |
| Under Kubernetes there are still nodes and cloud resources, and deleting a storage claim may or may not delete the disk. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Free offers are credits, time-limited offers or always-free allowances, each with its own end and conditions. | lab | better in the lab |  |
| Create a new notes directory and file without overwriting an existing one. | lab | better in the lab |  |

## Module 0.11: Your First Server -- Putting It All Together

Pack `ztt-module-0.11`: 4 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Deploy a page on local Docker or an authorized VM and identify the nginx process** | unit 2 | **partly practised** | |
| Publishing a port without a host address opens it on all host addresses; `127.0.0.1:` keeps it local. | lab | **unit missing** | `publish-to-loopback` |
| Check the Docker context, endpoint and Server version before creating anything. | lab | better in the lab |  |
| An image is the package and a container an instance of it; `create` prepares it without starting. | lab | leave in the lesson |  |
| Use `docker port`, `docker top` or `systemctl status` to show the mapping and the nginx process. | lab | better in the lab |  |
| Create, start, copy the page in, request it and compare the saved body with the source file. | lab | better in the lab |  |
| Install nginx with APT, check the service and list listening sockets with `ss`. | lab | better in the lab |  |
| Connect with the right key and check the host fingerprint with the owner. | lab | leave in the lesson |  |
| If the host port is taken, choose another and use it in the mapping and the URL. | lab | leave in the lesson |  |
| **O2. Trace a request from the URL through port and nginx to the file and back** | unit 1, 2 | **partly practised** | |
| The port in the URL picks the host side of the Docker mapping; the container port is the inner side. | quiz 1; lab | **question missing** | unit 1 |
| The URL path added to the document root decides which file nginx sends. | unit 1; lab | practised |  |
| A request passes address and port, port mapping, nginx and the file, then returns as status and body. | lab | **question missing** | unit 1 |
| Without a port, HTTP uses 80 and HTTPS uses 443. | nothing | leave in the lesson |  |
| The container image serves `/usr/share/nginx/html/`, the Ubuntu package `/var/www/html/`; copy to the one in use. | unit 2; quiz 2; lab | practised |  |
| **O3. Diagnose a failed request, change one thing and test the same URL** | unit 2, 3, 4 | **partly practised** | |
| A working SSH login does not show that HTTP works, because they use different ports. | lab | **unit missing** | `ssh-is-not-http` |
| An HTTP `404` means something answered, so check the path and document root; without a connection there is no status. | unit 3; prediction; lab | practised |  |
| On connection refused, compare the URL and published port, then check that the process listens; the culprit stays unknown. | prediction; lab | **question missing** | unit 3 |
| A `200` is no proof of success: compare the body with the file you edited. | quiz 5; lab | **question missing** | unit 3 |
| A listener on `127.0.0.1:80` accepts only requests from the VM itself, whatever the firewall permits. | unit 4; quiz 3; lab | practised |  |
| If the listener is reachable and only the outside request times out, check the public address and the provider rule. | quiz 3; lab | **question missing** | unit 4 |
| If fresh `curl` shows the new page and the browser the old one, compare URLs and refresh before editing the server. | quiz 5 | **unit missing** | `browser-shows-old` |
| Stopping a container interrupts the listener but keeps its copied files, so start the same container again. | prediction; lab | **unit missing** | `stop-start-remove` |
| Change one thing, then test the same URL again. | lab | better in the lab |  |
| **O4. Choose a local demo or a remote server by access, skills and cleanup** | no unit | **no unit question** | |
| A demo only for your own screen can stay on loopback; a check from another network needs the remote server. | quiz 4 | **unit missing** | `local-or-remote` |
| Your `127.0.0.1` URL is useless to a teammate, because it points to the teammate’s own machine. | quiz 4 | **unit missing** | `local-or-remote` |
| Closing SSH ends only the session; the VM, disks and addresses remain until teardown is confirmed. | lab | **unit missing** | `leaving-is-not-cleanup` |
