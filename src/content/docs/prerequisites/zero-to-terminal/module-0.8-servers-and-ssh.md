---
title: "Module 0.8: Servers and SSH"
slug: prerequisites/zero-to-terminal/module-0.8-servers-and-ssh
revision_pending: false
sidebar:
  order: 9
lab:
  id: "prereq-0.8-servers-ssh"
  url: "https://killercoda.com/kubedojo/scenario/prereq-0.8-servers-ssh"
  duration: "25 min"
  difficulty: "beginner"
  environment: "ubuntu"
---
> **Complexity**: `[MEDIUM]` - Long-form: concepts plus a hands-on connection
>
> **Time to Complete**: 80–100 minutes (read + Killercoda lab)
>
> **Prerequisites**: [Module 0.5 - Editing Files](../module-0.5-editing-files/), [Module 0.6 - Git Basics](../module-0.6-git-basics/), and [Module 0.7 - What is Networking?](../module-0.7-what-is-networking/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** whether a command is running locally or on a remote server by checking `hostname`, `whoami`, and `pwd`.
- **Implement** a basic SSH connection using the correct `username@host` syntax, optional port selection, and a deliberate disconnect.
- **Compare** password and SSH key authentication, including their operational tradeoffs.
- **Evaluate** server access risks before running commands that change files, logs, configuration, or service state.

## Why This Module Matters

Hypothetical scenario: you are helping a teammate investigate a service that works on a laptop but fails on the Linux machine where the rest of the team runs it. The teammate sends you a host name, a user account, and a note that says, "SSH in and check the logs." If the words local, remote, server, shell, key, and prompt blur together, the situation becomes stressful before the real troubleshooting even begins.

Servers are ordinary computers doing a particular job for other computers, but the way you operate them changes the moment they are not sitting in front of you. You rely on a terminal session, the identity of the machine, the identity of the user, and the confidence that each command is running where you think it is running.

Later modules apply this context-checking habit to Kubernetes.

## Servers Are Computers With a Job

A server is a computer that provides data, resources, or services to other computers, its clients, such as web pages or shared files. Any general-purpose computer connected to a network, including a laptop, can do that job.

```text
Your laptop:
  - Has a screen, keyboard, trackpad
  - Designed for ONE person to sit in front of
  - Runs a graphical interface (windows, icons, mouse)
  - You browse the web, write documents, watch videos

A server:
  - May serve users or other computers
  - May be administered through a terminal
  - It can host websites or run databases
```

When your browser opens a web page, it sends a request over the network to a server and receives a response.

Pause and predict: if a production web server has no physical monitor, keyboard, or display cable attached, how can an operations engineer check whether its disk is full or a background service has stopped?

<details>
<summary>Check your prediction</summary>

Without a screen and keyboard of its own, the server is operated over the network instead. This learning path uses SSH for that: it gives you an interactive shell on the server over an encrypted connection, so you can run the terminal commands you already know there.

</details>

## Local and Remote Are About Where Work Runs

Local means the command runs on the computer in front of you. Remote means it runs on another computer that you reach over a network connection.

One special name always points back to your own computer: `localhost`. It resolves to a loopback address, such as `127.0.0.1`, and loopback traffic never leaves the machine. An SSH connection to `localhost` therefore opens a new login session on the same computer, which makes it a practice target that needs no second machine.

```text
Local:  Your kitchen. You're standing in it.
Remote: A kitchen in another city. You call them on the phone to give orders.
```

When you open a terminal and type `ls`, your local shell lists its current directory. After an SSH login, `ls` asks the remote shell to list its current directory.

Check context before acting. A shell prompt can be customized to show almost anything, so treat it as a clue. `hostname`, `whoami`, and `pwd` print the actual values instead.

```bash
hostname
whoami
pwd
```

They report the system's host name, the user name of your effective user ID, and the absolute path of your current directory. Compare them with what you expect. Later in this module you will see how SSH checks the server's identity itself, with its host key.

Pause and predict: you open a terminal, immediately run `hostname`, and see your laptop's name. Then you run `ssh admin@10.0.0.5`, authenticate successfully, run `hostname` again, and see a different server name. Which machine receives a `touch practice.txt` command now, and where would that file be?

<details>
<summary>Check your prediction</summary>

The command runs in the current directory of the remote shell on `10.0.0.5`. Your terminal window is local, but the shell receiving the command is remote. Do not assume that it worked. Right after `touch`, `echo $?` prints the exit status of the command that just finished: `0` means success, and any other value means an error. Then list the remote directory with `ls`.

</details>

Quick check: classify each operation as local or remote before you open the answers.

1. Editing a photo stored on your laptop with an application on your laptop.
2. Using SSH to read the logs of a web server in London.
3. Running `pwd` right after opening a terminal, before any SSH command.
4. Typing `ls` after `ssh admin@10.0.0.5` has logged you in.
5. Your browser asking Wikipedia for a page.

<details>
<summary>Check your classifications</summary>

1. Local: the application and the file are on the machine in front of you.
2. Remote: the log command runs on that server.
3. Local: no remote session exists yet.
4. Remote: the shell receiving `ls` runs on `10.0.0.5`.
5. Remote from the browser's point of view: a server sends the page back.

</details>

## SSH Opens a Secure Shell on Another Machine

SSH stands for Secure Shell. It is both a protocol and a family of tools for secure remote login and command execution: one computer opens an authenticated, encrypted terminal session on another. In everyday terms, SSH is a secure phone line to a remote kitchen: you dial the remote address, prove who you are, receive a shell, and then your typed commands are carried out on the other side.

The secure part matters because server administration can cross networks you do not control. The SSH transport layer provides encryption, server authentication, and integrity protection for the session.

SSH has two sides. The SSH client is the program you run from your terminal, named `ssh`. The SSH server listens for connections on the remote machine; in OpenSSH, the server program is `sshd`. If nothing listens on the port your client tries, or the connection attempt times out, the client cannot open a session.

The basic SSH command keeps the important parts visible:

```bash
ssh username@ip-address
```

In that shape, `ssh` is the client program, `username` is the account you want on the remote server, `@` separates the account from the host, and `ip-address` is the host's numeric address. A private-network example might look like this:

```bash
ssh chef@192.168.1.100
```

The host can also be a DNS name instead of a numeric address.

```bash
ssh chef@kitchen.example.com
```

Naming each step of a connection makes failures easier to diagnose. First the client contacts the remote host, and the server proves its own identity with its host key. Then the server asks you to authenticate. After you are accepted, the server starts a shell for your remote user, and your terminal becomes the input and output window for that remote shell.

Your prompt might change from a local-looking prompt to a remote-looking prompt. Both prompts below are illustrative.

```text
yourname@your-laptop ~ $
chef@remote-server ~ $
```

Environment variables make the change easier to see. An environment variable is a named value that a process passes on to the processes it starts. `USER` holds the name of the logged-in user and `HOME` the user's home directory. When you log in with SSH, OpenSSH sets `USER` to the name of the user logging in and `HOME` to that user's home directory. Run these commands before you connect and again after you log in, then compare the values:

```bash
echo $USER
echo $HOME
```

Pause and predict: after `ssh chef@192.168.1.100`, what does `echo $USER` print, and why might you still run `whoami`?

<details>
<summary>Check your prediction</summary>

It prints `chef`, because OpenSSH sets `USER` to the name of the user logging in. Shell startup scripts and commands can still add or change environment variables, so `whoami`, which reports the user of the effective user ID, is the direct check of the account.

</details>

The SSH client connects to port 22 unless you tell it otherwise, and an administrator can configure the server to listen on another port. You select the port with `-p` and a particular private key file with `-i`. Verbose mode, `-v`, prints debugging messages about the client's progress, which helps when you diagnose connection, authentication, and configuration problems.

| Option | What It Does | Example |
|--------|-------------|---------|
| `-p` | Connect to another port (the default is 22) | `ssh -p 2222 chef@server.example.com` |
| `-i` | Read the private key for public key authentication from a specific file | `ssh -i ~/.ssh/mykey chef@server.example.com` |
| `-v` | Verbose mode: print debugging messages about the connection's progress | `ssh -v chef@server.example.com` |

The synopsis in the ssh manual lists the options first, then the destination, then an optional command that runs on the remote host instead of a login shell. Keep to that order. Combine options when the server uses a non-default port and you must use a specific key:

```bash
ssh -p 2222 -i ~/.ssh/work_key admin@10.0.0.5
```

## Passwords, SSH Keys, and Host Trust

Authentication is the step where the server decides whether you may log in as the requested remote user. With password authentication, the `ssh` client asks you for that account's password. This prompt is illustrative:

```text
$ ssh chef@kitchen.example.com
chef@kitchen.example.com's password:
```

OpenSSH reads the password with echo turned off, so nothing appears as you type and the prompt can look frozen. Type it at the prompt and press Enter. Never paste it into a chat window, a command line, or a visible note.

A password prompt needs a person at the keyboard. For scripts and other batch jobs where no user is present, OpenSSH's `BatchMode` setting turns password prompts off.

With public-key authentication, you keep a private key on your computer, and the server lists the matching public key as allowed for your account. Possession of the private key is the proof: the client sends a signature created with the private key, and the server checks that signature with the public key. The login request carries the public key and the signature, not the private key. The server may still require another authentication step.

```text
When you connect:
Client: keeps the private key and signs authentication data.
Server: checks that the public key is authorized and verifies the signature.
The server may require another authentication step or reject the login.
```

A public key file is not sensitive and can be readable by anyone, so you can share it with systems that should accept your login. A private key file must be readable only by you; OpenSSH ignores a private key file that other users can access.

OpenSSH's `ssh-keygen` generates key pairs. You do not need to create a key to read this module; the exercise creates a throwaway key in a temporary directory. When you create one for real use, give `-f` a file name that is not in use yet, so that no existing key is replaced; if the file exists, `ssh-keygen` asks before overwriting it:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/practice_ed25519
```

`ssh-keygen` stores the private key in the file you name and the public key in a file with the same name and `.pub` appended. Without `-i`, the SSH client tries default key files such as `~/.ssh/id_ed25519`.

```text
~/.ssh/practice_ed25519      private key, kept on your computer
~/.ssh/practice_ed25519.pub  public key, copied to systems that should trust you
```

`ssh-keygen` also asks for a passphrase. If you give one, it encrypts the private key file with it; an empty passphrase means the key has none. You can change the passphrase later with `ssh-keygen -p`, but there is no way to recover a lost one: you must generate a new key and copy its public key to your servers again.

On the server, OpenSSH reads an account's authorized public keys from `~/.ssh/authorized_keys` by default, one key per line. The server's configuration and the file's permissions also matter: if other users can write to the file, the `~/.ssh` directory, or the home directory, `sshd` refuses to use it unless its `StrictModes` check has been turned off. A matching key alone does not guarantee a login.

```text
remote user home
└── .ssh
    └── authorized_keys   may list public keys authorized for this account
```

The two methods compare like this:

| Question | Password | SSH key pair |
|----------|----------|--------------|
| What proves who you are? | The account password, typed at each login | A signature created with your private key |
| What travels to the server? | The password itself, inside the encrypted connection | The public key and the signature; the private key stays on your computer |
| Can a script log in without a person? | Not at a password prompt: `BatchMode` turns password prompts off | Yes, once the server accepts the public key and requires no further step, and if the private key needs no passphrase at login: `ssh` does not ask for the account password |
| How is one person's access removed? | Change the password and give the new one to everyone who still needs access | Delete that key's line from `authorized_keys`, or list the key in the server's revoked keys file |
| What must you protect? | The password | The private key file, ideally encrypted with a passphrase |

Host trust is separate from user authentication: it is your client checking the server. Each SSH server has a host key, a key pair that identifies that server. A fingerprint is a short hash of a public key that is easier to compare than the whole key. OpenSSH records the host keys of the servers you have accepted in `~/.ssh/known_hosts` and checks them on every later connection. If a host's key ever changes, `ssh` warns about it and disables password authentication to prevent server spoofing or man-in-the-middle attacks.

The first time you connect to a server, OpenSSH with its default settings shows the fingerprint of the server's public host key and asks whether to continue. The following prompt is synthetic, in the wording current OpenSSH versions use:

```text
The authenticity of host 'localhost (127.0.0.1)' can't be established.
ED25519 key fingerprint is: SHA256:AbCdEf123456...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

Before you answer, compare that fingerprint with one you obtained through a trusted, independent channel: the server's own console, the responsible administrator, or an authenticated runbook. This module calls that an out-of-band check. On the server's console, print the fingerprint of its Ed25519 public host key:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

The output shows the key size, the `SHA256:` fingerprint, a comment, and the key type, such as `256 SHA256:AbCdEf123456... root@server (ED25519)` (synthetic). Compare it with the presented fingerprint of the same key type. For `localhost`, the server is your own computer, so your own terminal is that console. If the file is missing or the values differ, stop and ask the administrator.

If a server's host key really changed, for example after a planned rebuild, and you have verified the new fingerprint independently, `ssh-keygen -R hostname` removes the old keys for that host from `known_hosts`; for a server on another port, name it as `'[hostname]:port'`, such as `'[localhost]:2222'`. With default settings, your next connection then shows the new fingerprint and asks again. Never remove a key only to make the warning go away.

Pause and predict: which access design would you choose for team administration, and why: one administrative account password shared by five engineers, or five separate SSH key pairs with five public keys installed on the server?

<details>
<summary>Check your prediction</summary>

Separate key pairs let an administrator authorize and remove each engineer's key independently, because `authorized_keys` holds one key per line. With one shared password, plan to change it, and hand the new one to everyone else, whenever one person's access ends.

</details>

## The Lifecycle of a Remote Session

Thinking of SSH as a lifecycle prevents two common mistakes: treating connection as the whole job and forgetting to disconnect. A session has a beginning, a working middle, and an ending. Each phase has a different question: can I reach the host, am I authenticated as the right user, am I acting in the right directory, and have I returned to local control?

```text
Your computer                                Remote server
     |                                             |
     |  --- ssh chef@server.example.com -------->  |
     |  <--- host key: "this is my identity" ----  |
     |  --- signature or password -------------->  |
     |  <--- "Welcome! Here is a shell" ---------  |
     |                                             |
     |  --- ls, pwd, nano, ... ----------------->  |  commands run HERE
     |  <--- [ BLANK 1: predict what comes back ]  |
     |                                             |
     |  --- [ BLANK 2: how to disconnect? ] ---->  |
     |  (back at your local prompt)                |
```

Pause and predict: what does the remote server send back at `BLANK 1`, and what command or key do you send at `BLANK 2` to end the session?

<details>
<summary>Check your prediction</summary>

`BLANK 1` is the output of your remote commands, which your local terminal displays. `BLANK 2` is the shell's `exit` command. `Ctrl + D` usually works too: it is typically the end-of-file character, and an interactive shell exits on end-of-file unless its `ignoreeof` option is set. The SSH session ends when the remote shell exits and any forwarded connections have closed, so check that your prompt is local again.

</details>

During the working middle of a session, every ordinary command keeps its spelling but changes its target. `ls` lists remote files, `pwd` prints the remote directory, `nano` edits a remote file, and `cat /etc/os-release` reads the remote operating system's identification data. The visible terminal window did not move, but the shell did.

```bash
ls
pwd
nano notes.txt
cat /etc/os-release
```

This is also why destructive commands deserve a context check. If you are logged in to a server and run `rm -rf /home/yourname/projects`, the server's directory is removed, not your laptop's. That statement is simple, but it is the line between careful operation and accidental damage.

The safe habit is to make context checks boring and automatic: after login, run `hostname`, `whoami`, and `pwd`, read the output, and only then continue. Adding `date` shows the server's date, time, and time zone, which helps when you compare what you see with log timestamps. Compare it with a trusted clock before you conclude that the server's clock is right.

Connection failures are part of the lifecycle too, and each message points at a different stage:

| Message | Stage that failed | First check |
|---------|-------------------|-------------|
| `Connection timed out` | Connecting: the attempt timed out before a connection was set up | Confirm the address, the network path, and firewall rules with the host's owner |
| `Connection refused` | Connecting: the attempt was refused, for example because nothing listens on that port | Confirm the intended host and port, and whether the SSH server runs there |
| `Permission denied` | An SSH server answered and authentication failed | Confirm the username, key file, password, and account access |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | The server's host key differs from the one recorded in `known_hosts` | Stop and verify the new fingerprint independently |

A host answers a connection attempt to a port where nothing listens with a reset, and a firewall rule can send back the same kind of reset, so the message alone does not tell you which device answered.

Exercise scenario: you are told to connect as `ubuntu` but you try `admin` three times and get `Permission denied`. The network may be fine. The server may be fine. The mistake may simply be the account name: cloud images come with their own default user names, such as `ubuntu` for Ubuntu and `admin` for Debian images on AWS, so use the username that the image provider or administrator gives you.

## Where to Practice

You need an SSH server that you are allowed to use. The KubeDojo lab linked at the top of this page provides one: its setup starts a dedicated lab SSH server on port `2222` of the lab machine, and its steps walk you through recording your context, creating and authorizing a key, the first connection, and a clean disconnect. An SSH server whose owner has authorized you also works. Do not install or start an SSH server on a shared or everyday machine just for this lesson.

Connecting to `localhost` exercises the whole flow (client, server, host key, authentication, shell, and disconnect) without a second machine, but it does not test a network path between two computers. Because both ends are the same computer, `hostname` prints the same name inside and outside the session. Use `SSH_CONNECTION` instead. Inside an SSH session, it holds four space-separated values: client IP address, client port number, server IP address, and server port number. In a shell you did not open through SSH, it is normally empty. This transcript is synthetic:

```text
$ echo "SSH_CONNECTION is: $SSH_CONNECTION"
SSH_CONNECTION is:
$ ssh -p 2222 localhost
$ echo "SSH_CONNECTION is: $SSH_CONNECTION"
SSH_CONNECTION is: 127.0.0.1 54321 127.0.0.1 2222
```

With an authorized cloud server, the lifecycle is still connect, authenticate, verify context, work, and disconnect. The following transcript is synthetic: `192.0.2.24` is an address reserved for documentation, not a connection target. Substitute only a host and account your lab owner has explicitly authorized.

```text
# Connect to a server in the cloud
ssh ubuntu@192.0.2.24

# You'd see:
ubuntu@training-server:~$

# Ordinary shell commands now run there:
ls          # Shows files on the server
pwd         # Shows your path on the server
cat /etc/os-release    # Shows the server's operating system

# Disconnect when done
exit
```

## Reading Paths, Privileges, and Output Carefully

Paths deserve the same care as prompts. The path `/home/admin/app` on your laptop and `/home/admin/app` on a server can have identical spelling and entirely different contents. You need the host context and the current session context before the path becomes meaningful.

Output can also hint at privilege. If `whoami` prints `root`, the shell runs as the superuser, the user with ID 0, which traditionally bypasses all kernel permission checks, so caution should increase. If it prints a regular account such as `ubuntu`, some commands need `sudo`, which runs a command as the superuser or another user when the security policy permits, and some files are unavailable to you. Neither result is good or bad; it tells you what kind of power the current shell has.

Read SSH's authentication messages literally. `Permission denied (publickey)` lists, in parentheses, the authentication methods the server will still accept, here only `publickey`, so typing a password will not help. `Permission denied, please try again.` is printed before the password prompt repeats. If authentication never starts, investigate the connection first.

Treat copied commands as drafts, not as truth. A runbook may contain the right pattern but the wrong host for your situation, or a teammate may paste a command from a staging environment while you are investigating production. Before pressing Enter, read the username, host, port, key path, and current shell context as separate pieces of information.

That habit matters most for commands that change access. `~/.ssh/authorized_keys` lists the public keys that can be used to log in as the account it belongs to. Append a key to it on your laptop by mistake, and you authorize that key for your local account, which matters if an SSH server runs there, while the server you meant still refuses the key.

## Choosing Between SSH and Automation

Use SSH when you need an interactive shell or a single command on one specific machine, such as inspecting one server or diagnosing a narrow problem. When the same change must reach many servers, prefer automation tools or rebuilt server images, and later in this curriculum Kubernetes controllers: you review the change once instead of typing it into each host by hand.

| Need | Better Starting Point | Tradeoff |
|------|-----------------------|----------|
| Learn what a remote shell feels like | The KubeDojo lab or another authorized `localhost` server | Safe and concrete, but not a production setup |
| Inspect one server interactively | SSH with context checks before any change | Fast and direct, but easy to leave undocumented |
| Give several people access | One key pair per person | Access is granted and removed per key, but someone must own the list |
| Change many servers the same way | Automation tools or rebuilt server images | More setup, but the change can be reviewed before it runs |

When in doubt, start with observation rather than mutation. Connect, verify context, read files, inspect service state, and write down what you see. Only after the target and problem are clear should you edit files, restart services, or delete data.

The same habit carries into Kubernetes. Before you run a command, describe in one sentence where it acts: "I am opening a remote shell on host `x` as user `y`", or later, "I am asking the Kubernetes API for the pods in namespace `z`". If that sentence does not come out clearly, pause until the target is clear.

## Did You Know?

- **SSH's architecture is standardized in RFC 4251.** The RFC describes SSH as a protocol for secure remote login and other secure network services over an insecure network, which is exactly the beginner mental model you need before server work becomes routine.
- **Port 22 is SSH's registered port.** IANA assigned TCP port 22 to SSH, and OpenSSH's client and server both use it by default. An administrator can configure another port.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Sharing your private key | The private and public key files have almost the same name | Share only the `.pub` file; the private key file never leaves your computer |
| Forgetting you are on a remote server | The terminal window looks the same after login | Run `hostname`, `whoami`, and `pwd` after connecting and before changing anything |
| Pasting a password somewhere visible | The password prompt shows nothing as you type, so it looks frozen | Type the password at the SSH prompt and press Enter |
| Using the wrong remote username | Cloud images come with their own default user names | Read the lab or provider instructions and put that user before the `@` sign |
| Accepting or removing a host key to silence a warning | The warning looks like a nuisance instead of an identity check | Verify the fingerprint through an independent channel first |
| Overwriting an existing key | Pressing Enter at the file-name prompt without reading it | Pass `-f` with a new file name |
| Leaving sessions open after the task | The window keeps working after the task ends | Type `exit` or press `Ctrl + D`, then confirm you are back at the local prompt |
| Scripting logins with passwords | A password prompt is easy to answer by hand | Use key authentication for unattended jobs, with a key authorized only where it is needed |

## Quiz

<details>
<summary>Question 1: You SSH into a server, run <code>hostname</code>, and it shows your laptop name. What do you check before running any more commands?</summary>

Check whether the SSH connection succeeded or you are back in your local shell. A failed connection, an exited session, a connection to `localhost`, or two machines sharing a host name could explain the result. Read the connection output and run `echo "$SSH_CONNECTION"`, `whoami`, and `pwd`; rely on the host key check, not the name, for the server's identity.

</details>

<details>
<summary>Question 2: Your teammate asks you to send your private key so they can log in quickly. What should you do instead?</summary>

Refuse to share the private key and ask the teammate to generate their own key pair. They can send you their public key, which can then be added to the appropriate account on the server if they are authorized. Separate keys can be removed independently. Sharing a private key makes it a shared credential.

</details>

<details>
<summary>Question 3: A deployment server must connect to a database server without a human typing a password. Which part of the key pair belongs on the database server?</summary>

The public key belongs on the database server, usually in the target account's `authorized_keys` file. The private key stays on the deployment server and must be protected as a secret. During authentication, the deployment server sends a signature created with the private key, and the database server checks it with the public key without ever receiving the private key. Placing the private key on the database server would spread the sensitive material to the wrong side of the trust boundary.

</details>

<details>
<summary>Question 4: A runbook gives you the account <code>deploy</code>, the host <code>198.51.100.7</code>, SSH port <code>2022</code>, and the key file <code>~/.ssh/deploy_ed25519</code>. What command do you type, and how do you confirm afterwards that you are back on your own computer?</summary>

`ssh -p 2022 -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7`. The options come before the destination, in the order the ssh manual uses, and without `-p` the client would try port 22. After `exit`, your local prompt returns; `hostname` should show your own computer, and `echo "$SSH_CONNECTION"` should be empty again unless your local shell itself came through SSH.

</details>

<details>
<summary>Question 5: Your SSH command returns "Connection refused" immediately, but the host name is correct. What do you investigate first?</summary>

Investigate connection establishment: confirm the intended port and whether the SSH server is listening there, then check firewall rules that reject connections, with the host's owner. "Connection refused" can mean that nothing listens on that port, but a firewall rule can send back the same kind of reset, so it does not prove which device answered. It differs from SSH's "Permission denied," which means an SSH server answered and authentication failed.

</details>

<details>
<summary>Question 6: You need to run the same package update on many servers. Why might manual SSH be the wrong primary method?</summary>

Typing the same commands into many servers gives every server a separate chance for typos, missed steps, and undocumented differences. Automation tools or rebuilt server images let you review the change once and apply it the same way everywhere. SSH may still help you diagnose one failed host, but it should not be the normal way to fan out routine changes.

</details>

<details>
<summary>Question 7: While connecting to a production host, SSH warns that the host key changed. What is the careful response?</summary>

Stop and verify the host identity through a trusted, independent channel before accepting the changed key. A changed host key can be harmless if the server was rebuilt, but it can also mean that you are not talking to the machine you expect. Ask for the expected fingerprint from the runbook, the cloud console, or the responsible administrator. Only after the fingerprints match should you remove the old record with `ssh-keygen -R` and reconnect.

</details>

## Hands-On Exercise

The exercise has three parts. Part 1 runs in a Bash terminal that has the OpenSSH client, and it changes nothing outside a temporary directory. Part 2 needs an SSH server you are allowed to use; the linked KubeDojo lab provides one on port `2222`. The Diagnostic Challenge then practices diagnosis with three synthetic transcripts.

### Part 1: Practice Without a Server

Create a temporary workspace and record your local context. `mktemp -d` creates a new, empty directory with a unique name and prints its path, and `workdir="$(mktemp -d)"` saves that path in the variable `workdir`.

```bash
workdir="$(mktemp -d)"
cd "$workdir"
hostname
whoami
pwd
echo "SSH_CONNECTION is: $SSH_CONNECTION"
```

Generate a throwaway key pair inside the workspace. `-N ""` sets an empty passphrase, which is acceptable only for this practice key, `-C practice` sets the key's comment, and `-f` names the file, so your own `~/.ssh` directory is never touched. Then list the two files and print the public key's fingerprint.

```bash
ssh-keygen -t ed25519 -N "" -C practice -f "$workdir/practice_key"
ls -l "$workdir"
ssh-keygen -lf "$workdir/practice_key.pub"
```

Ask `ssh` how it would read a connection command without connecting. `-G` prints the configuration `ssh` would use and exits, and `-F none` reads no configuration files, so only the command line and OpenSSH's built-in defaults count. `grep -E` keeps only the lines that start with the four settings named in the pattern.

```bash
ssh -F none -G -p 2200 -i "$workdir/practice_key" ops@203.0.113.10 | grep -E '^(user|hostname|port|identityfile) '
```

Return to your home directory and remove the workspace.

```bash
cd ~
rm -r "$workdir"
```

- [ ] Record the output of `hostname`, `whoami`, `pwd`, and the `SSH_CONNECTION` line before any SSH command.
- [ ] Name the file you could add to a server's `authorized_keys` and the file that must never leave your computer.
- [ ] Read the `ssh -G` output and name the four facts it confirms before any connection: user, host, port, and key file.
- [ ] Remove the workspace.

### Part 2: A Live Session

In the linked KubeDojo lab, the SSH server listens on port `2222` and the lab's steps create a dedicated key for it; follow them, then work through this list. On another authorized server, use the host, port, and account that its owner gives you.

- [ ] Before connecting, record `hostname`, `whoami`, `pwd`, and `echo "$SSH_CONNECTION"`.
- [ ] On the server's console (for `localhost`, your own terminal), print its host key fingerprint as shown earlier. Connect, and accept the first-time host key only if the fingerprints match.
- [ ] Inside the session, run `hostname`, `whoami`, `pwd`, `ls`, `echo "Hello from SSH!"`, and `echo "$SSH_CONNECTION"`.
- [ ] Disconnect with `exit`, then run `hostname` and `echo "$SSH_CONNECTION"` again and compare with your notes.
- [ ] Write one sentence explaining why the host name stayed the same for `localhost` and which value changed.

### Diagnostic Challenge: SSH Failure Layers and Context Evidence

This challenge practices outcomes 1, 2, and 4: telling connection failures from authentication failures, tracking which shell received each command, and responding to a host-key warning. The three transcripts are synthetic examples, not recordings of real incidents.

Incident A transcript (synthetic, not a real recording):

```text
# Terminal session 1:
$ ssh -p 22 ubuntu@198.51.100.24
ssh: connect to host 198.51.100.24 port 22: Connection timed out

# Terminal session 2:
$ ssh -p 22 ubuntu@198.51.100.25
ssh: connect to host 198.51.100.25 port 22: Connection refused

# Terminal session 3:
$ ssh -i ~/.ssh/id_ed25519 devops@198.51.100.26
devops@198.51.100.26: Permission denied (publickey).
```

A team lead claims that all three servers suffered the same crash. For each session, explain what the message establishes, which causes remain hypotheses, and which authorized check would narrow them. Distinguish connection establishment from authentication without pretending that a message identifies a unique failing device.

<details>
<summary>Hint 1</summary>

Decide whether each message occurs before or during authentication.

</details>

<details>
<summary>Hint 2</summary>

Separate what the message reports from explanations that still need evidence.

</details>

<details>
<summary>Hint 3</summary>

For session 3, consider whether `-i` proves which key the server received; verbose output can help you check.

</details>

<details>
<summary>Diagnosis and layer analysis for Incident A</summary>

**Session 1 (`198.51.100.24` - `Connection timed out`):**
- **Observed stage:** The connection attempt timed out before SSH authentication.
- **Evidence and hypotheses:** No answer arrived in time. Filtering, routing trouble, or a host that is down are hypotheses; the message does not identify which device caused the failure.
- **First check:** With the owner, check the firewall or network access rules for TCP port 22 from your network, the route from your network, and whether the host is running.

**Session 2 (`198.51.100.25` - `Connection refused`):**
- **Observed stage:** The connection to port 22 was refused before SSH authentication.
- **Evidence and hypotheses:** Nothing listening on that port, or a firewall rule that rejects the connection, could explain the refusal. The message alone does not identify the rejecting device.
- **First check:** Confirm the intended host and port with the owner, then check through an authorized management path whether the SSH server listens there and which rules reject connections.

**Session 3 (`198.51.100.26` - `Permission denied (publickey).`):**
- **Observed stage:** An SSH server answered, and authentication failed.
- **Evidence and hypotheses:** The server listed `publickey` as the only method that can continue. `-i` selects an identity file, but the transcript does not show whether that key was offered or accepted, and it says nothing about the server's `authorized_keys` contents.
- **First check:** Run the same command with `-v` and read which keys the client offers, verify the username, and ask the administrator to check the account's authorized keys. Treat debug output as potentially sensitive, and do not append keys or change server files from this error alone.

</details>

Incident B transcript (synthetic, not a real recording):

```text
laptop-user@workstation:~$ ssh deployer@worker-prod-04
deployer@worker-prod-04:~$ whoami
deployer
deployer@worker-prod-04:~$ hostname
worker-prod-04
deployer@worker-prod-04:~$ pwd
/var/www/site
deployer@worker-prod-04:~$ git pull origin main
Updating a1b2c3d..e4f5a6b
Fast-forward
 app.js | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
deployer@worker-prod-04:~$ touch maintenance.flag
deployer@worker-prod-04:~$ exit
logout
Connection to worker-prod-04 closed.
laptop-user@workstation:~$ ls -la maintenance.flag
ls: cannot access 'maintenance.flag': No such file or directory
```

An engineer connected to production to update the site, then meant to test a maintenance flag locally but forgot to disconnect first. After disconnecting, they grew alarmed when `ls -la maintenance.flag` failed on their workstation. What does the transcript establish about the `touch` command's target, and which checks are missing before you can declare success? Cite the session-boundary evidence and evaluate the operational risk.

<details>
<summary>Hint 1</summary>

Track which shell receives each command.

</details>

<details>
<summary>Hint 2</summary>

Separate changes that the output reports from changes that nothing confirmed.

</details>

<details>
<summary>Diagnosis and context analysis for Incident B</summary>

**Did the command fail?**
No error is shown, but the transcript includes no exit-status check and no remote file listing. Success is plausible, not verified: an `echo $?` right after `touch` and a remote `ls -l maintenance.flag` would supply the missing evidence.

**Which machine holds `maintenance.flag`?**
If `touch` succeeded, `/var/www/site/maintenance.flag` exists on the remote server `worker-prod-04`, either newly created or with an updated timestamp. The local listing failed on the workstation and says nothing about the remote path; confirm the remote file through an authorized read-only check before claiming success.

**Transcript evidence for session boundaries:**
- `ssh deployer@worker-prod-04` at the `laptop-user@workstation` prompt started a remote session.
- In the session, `whoami` printed `deployer`, `hostname` printed `worker-prod-04`, and `pwd` printed `/var/www/site`. These report the user, host, and directory; they do not replace host-key verification.
- `touch maintenance.flag` ran while the shell was still on `worker-prod-04`.
- `exit` closed the remote session, as `logout` and `Connection to worker-prod-04 closed.` show, and the prompt returned to `laptop-user@workstation:~$`.
- The final `ls -la maintenance.flag` ran in the local workstation directory.

**Operational risk:**
The `git pull` output reports a fast-forward that changed `app.js` on the production host. The engineer then ran the intended local test against a production path. If `touch` succeeded and the application treats that flag as maintenance mode, its behavior could change. The transcript proves neither the flag's creation nor an outage, and assuming failure from the later local listing could lead to repeated writes before anyone checks the remote state.

</details>

Incident C warning (synthetic, not a real recording):

```text
$ ssh admin@prod-api.example.com
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!
Someone could be eavesdropping on you right now (man-in-the-middle attack)!
It is also possible that a host key has just been changed.
The fingerprint for the ED25519 key sent by the remote host is
SHA256:uR9v8Kx3Jb5Pq1Lm9N0w2Z4y7Xa6Ce8Gh0Ik2Mo4Qs8.
Please contact your system administrator.
Add correct host key in /home/user/.ssh/known_hosts to get rid of this message.
Offending ED25519 key in /home/user/.ssh/known_hosts:42
Host key verification failed.
```

While investigating an alert on an API server, an engineer sees the warning above. A forum post suggests running `ssh-keygen -R prod-api.example.com` at once to remove the old record from `known_hosts` so that the connection can proceed. Why is removing it without out-of-band verification hazardous, which check is raising this alert, and what procedure must the engineer follow before connecting?

<details>
<summary>Hint 1</summary>

Ask what evidence the saved key provides.

</details>

<details>
<summary>Hint 2</summary>

Ask how you could obtain the expected fingerprint without trusting this connection.

</details>

<details>
<summary>Diagnosis and host-trust analysis for Incident C</summary>

**Which check raises the alert:**
The client compares the host key the server presents with the key recorded in `~/.ssh/known_hosts`. In this synthetic example the keys differ, so host key verification fails. The warning does not establish why the key changed.

**Hazard of immediate removal:**
The mismatch may mean interception or a legitimate change. Removing the stored record before verification discards the comparison that produced the warning, and blindly accepting a replacement can expose the session to an impostor.

**Benign causes and attack scenarios:**
A legitimate key change, for example after a rebuild, may explain the mismatch, and so may interception. The warning establishes neither explanation; verify the expected key independently.

**Required verification procedure:**
1. Stop connection attempts; do not remove line 42 from `~/.ssh/known_hosts` yet.
2. Obtain the expected host key fingerprint from the administrator through an authenticated, independent channel.
3. Compare it with the fingerprint in the warning (`SHA256:uR9v8Kx3Jb5Pq1Lm9N0w2Z4y7Xa6Ce8Gh0Ik2Mo4Qs8`).
4. If the fingerprints match and the change is authorized, remove the old record with `ssh-keygen -R prod-api.example.com` and reconnect, checking the fingerprint prompt before typing `yes`. If they do not match, stop and escalate the mismatch.

</details>

<details>
<summary>Success criteria</summary>

Your Part 1 notes show your local context, the two key files and which one stays private, the four facts from `ssh -G`, and a removed workspace. Your Part 2 notes show before, inside, and after context checks and a clean disconnect. For Incident A, you distinguish connection failures from authentication failure and propose justified checks. For Incident B, you identify the reported command target and the missing evidence. For Incident C, you require out-of-band host key verification before changing `known_hosts`. Success means keeping observations and hypotheses separate before choosing an action.

</details>

<details>
<summary>Solution guidance</summary>

**Part 1.** `pwd` prints the new workspace path, and outside an SSH session the `SSH_CONNECTION` line normally ends right after the colon. `ls -l` shows `practice_key`, readable only by you (`-rw-------`), and `practice_key.pub`. The fingerprint line ends with `practice (ED25519)`. `practice_key.pub` is the file a server's `authorized_keys` may list; `practice_key` never leaves your computer. `ssh -G` prints `user ops`, `hostname 203.0.113.10`, `port 2200`, and an `identityfile` line with your workspace path.

**Part 2.** Inside the session, `SSH_CONNECTION` shows four values, such as `127.0.0.1 54321 127.0.0.1 2222` in the lab. After `exit` you are back in your local shell, whose `SSH_CONNECTION` never changed: it is empty unless that shell itself came through SSH. `hostname` stays the same because `localhost` is the same computer. The remote command you would build for another server follows the same shape as Question 4: options first, then `user@host`.

</details>

## Sources

- [OpenSSH Manual Page: ssh](https://man.openbsd.org/ssh)
- [OpenSSH Manual Page: ssh-keygen](https://man.openbsd.org/ssh-keygen)
- [OpenSSH Manual Page: sshd](https://man.openbsd.org/sshd)
- [OpenSSH client configuration: ssh_config](https://man.openbsd.org/ssh_config.5)
- [OpenSSH server configuration: sshd_config](https://man.openbsd.org/sshd_config)
- [RFC 4251: The Secure Shell (SSH) Protocol Architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [RFC 4252: The Secure Shell (SSH) Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253: The Secure Shell (SSH) Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 6761: Special-Use Domain Names (localhost)](https://www.rfc-editor.org/rfc/rfc6761.html)
- [RFC 5737: IPv4 documentation addresses](https://www.rfc-editor.org/rfc/rfc5737.html)
- [IANA Service Name and Transport Protocol Port Number Registry](https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml)
- [Linux manual page: connect(2)](https://man7.org/linux/man-pages/man2/connect.2.html)
- [KubeDojo lab: Servers and SSH](https://github.com/kube-dojo/kubedojo-labs/tree/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.8-servers-ssh)

## Next Module

**Next Module**: [Module 0.9: Software and Packages](../module-0.9-software-and-packages/) - Learn how software gets installed on your computer, what package managers are, and how to install tools from the terminal.
