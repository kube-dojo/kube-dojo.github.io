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
> **Time to Complete**: 80–100 minutes
>
> **Prerequisites**: [Module 0.5: Editing Files](../module-0.5-editing-files/), [Module 0.6: Git Basics — Track Your Work](../module-0.6-git-basics/), and [Module 0.7: What is Networking?](../module-0.7-what-is-networking/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** whether a command is running locally or on a remote server by checking `hostname`, `whoami`, and `pwd`.
- **Implement** a basic SSH connection using the correct `username@host` syntax, optional port selection, and a deliberate disconnect.
- **Compare** password and SSH key authentication, including their operational tradeoffs.
- **Evaluate** server access risks before running commands that change files, logs, configuration, or service state.

## Why This Module Matters

Hypothetical scenario: you are helping a teammate investigate a service that works on a laptop but fails on the Linux machine where the rest of the team runs it. The teammate sends you a host name, a user account, and a note that says, "SSH in and check the logs." If the words local, remote, server, shell, key, and prompt blur together, the situation becomes stressful before the real troubleshooting even begins.

SSH lets you log in to a remote machine and run commands on it. This module shows how to check the host, the user and the directory a command uses, with `hostname`, `whoami` and `pwd`, before you change anything.

## Servers Are Computers With a Job

A server is a computer that provides data, resources, or services to other computers, its clients, such as web pages or shared files. Any general-purpose computer connected to a network, including a laptop, can do that job.

```text
Many servers:
  - Run unattended, without a monitor or input device
  - Have no graphical user interface (GUI)
  - Are configured and managed remotely, for example over SSH
  - Host web pages, or maintain and share a database over a network
```

A web server hosts web pages for computers with a web browser. The browser is the client: it sends a request to the server, which sends a response back.

Pause and predict: if a production web server has no physical monitor, keyboard, or display cable attached, how can an operations engineer check whether its disk is full or a background service has stopped?

<details>
<summary>Check your prediction</summary>

Over the network. Many servers run without a monitor or input device and are configured and managed remotely, for example with SSH. SSH gives you an interactive shell on the server over an encrypted connection.

</details>

## Local and Remote Are About Where Work Runs

In this module, local means the computer your terminal runs on. Remote means a machine you reach with `ssh`, which the OpenSSH manual describes as a program for logging into a remote machine and for executing commands on a remote machine.

One special name always points back to your own computer: `localhost`. It resolves to a loopback address, such as `127.0.0.1`, and loopback traffic never leaves the machine. An SSH login to `localhost` that connects directly to your own loopback address, with no jump host or proxy in between, and requests an interactive shell gives you a shell on the same computer when an SSH server listens on loopback at the port you use, you prove who you are, and the server lets your account start that shell. That makes `localhost` a practice target that needs no second machine.

```text
Local:  Your kitchen. You're standing in it.
Remote: A kitchen in another city. You call them on the phone to give orders.
```

Before any SSH login, `ls` runs on your own computer. After an SSH login, the commands you type, `ls` included, run on the remote machine: `ssh` logs you in to that machine and gives you a normal shell there.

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

It runs on `10.0.0.5`: after you authenticate, `ssh` gives you a shell on that machine, and `touch` creates `practice.txt` there if it does not exist. Do not assume that it worked. Right after `touch`, `echo $?` prints the exit status of the command that just finished: `0` means success, and any other value means an error. Then list the remote directory with `ls`.

</details>

Quick check: classify each operation as local or remote before you open the answers.

1. Editing a photo stored on your laptop with an application on your laptop.
2. Using SSH to read the logs of a web server in London.
3. Running `pwd` right after opening a terminal, before any SSH command.
4. Typing `ls` after `ssh admin@10.0.0.5` has logged you in.
5. Your browser asking Wikipedia for a page.

<details>
<summary>Check your classifications</summary>

1. Local: the application and the photo are both on your laptop.
2. Remote: `ssh` runs the log command on the web server.
3. Local: no `ssh` command has run yet.
4. Remote: after `ssh` logs you in, `ls` runs on `10.0.0.5`.
5. Remote: the browser is the client, and the Wikipedia server receives the request and sends the page back.

</details>

## SSH Opens a Secure Shell on Another Machine

SSH stands for Secure Shell. It is both a protocol and a family of tools for secure remote login and command execution: one computer opens an authenticated, encrypted terminal session on another. In everyday terms, SSH is a secure phone line to a remote kitchen: you dial the remote address, prove who you are, receive a shell, and then your typed commands are carried out on the other side.

The SSH transport layer provides encryption, server authentication, and integrity protection for the session.

SSH has two sides. The SSH client is the program you run from your terminal, named `ssh`. The SSH server listens for connections on the remote machine; in OpenSSH, the server program is `sshd`. A connection attempt fails with `ECONNREFUSED` ("Connection refused") when no one listens on the remote address, and with `ETIMEDOUT` ("Connection timed out") when it times out.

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

Environment variables make the change easier to see. An environment variable is a named value that a process passes on to the processes it starts. `USER` holds the name of the logged-in user and `HOME` the user's login directory. When you log in with SSH, OpenSSH sets `USER` to the name of the user logging in and `HOME` to that user's home directory. Run these commands before you connect and again after you log in, then compare the values:

```bash
echo $USER
echo $HOME
```

Pause and predict: after `ssh chef@192.168.1.100`, what does `echo $USER` print, and why might you still run `whoami`?

<details>
<summary>Check your prediction</summary>

OpenSSH sets `USER` to the name of the user logging in, and `chef@` names that user, so `echo $USER` prints `chef` if nothing has overridden `USER` since. `USER` is still an environment variable: variables set by an `environment=` option on an authorized key override default environment values, and shell initialization scripts may include commands that add variables to the shell's environment. `whoami` instead prints the user name associated with the current effective user ID.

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

OpenSSH reads the password with echo turned off: the characters you type are not echoed back to the terminal.

A password prompt needs a person at the keyboard. For scripts and other batch jobs where no user is present, OpenSSH's `BatchMode` setting turns password prompts off.

With public-key authentication, you keep a private key on your computer, and the server lists the matching public key as allowed for your account. Possession of the private key is the proof: the client sends a signature created with the private key, and the server checks that signature with the public key. The login request carries the public key and the signature, not the private key. The server may still require another authentication step.

```text
When you connect:
Client: keeps the private key and signs authentication data.
Server: checks that the public key is authorized and verifies the signature.
The server may require another authentication step or reject the login.
```

A public key file is not sensitive and can be readable by anyone, so you can share it with systems that should accept your login. A private key file must be readable only by you; OpenSSH ignores a private key file that other users can access.

OpenSSH's `ssh-keygen` generates key pairs. You do not need to create a key to read this module; the exercise creates a throwaway key in a temporary directory. In the command below, `-t ed25519` selects the type of key to create; the `ssh-keygen` manual lists `ed25519` among the possible values. When you create one for real use, give `-f` a file name that is not in use yet, so that no existing key is replaced; if the file exists, `ssh-keygen` asks before overwriting it:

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
| What proves who you are? | The account password, which the server validates | A signature created with your private key |
| What travels to the server? | The password itself, inside the encrypted connection | The public key and the signature; the private key stays on your computer |
| Can a script log in without a person? | Not at a password prompt: `BatchMode` turns password prompts off | Yes, once the server accepts the public key and requires no further step, and if the private key needs no passphrase at login: `ssh` does not ask for the account password |

Pause and predict: five engineers administer one server. In one design they share an account password; in the other, each has a key pair and the server lists five public keys. For each design, what reaches the server at login, and which one can a script use with `BatchMode yes`? In the key design, how could the server refuse one engineer's key?

<details>
<summary>Check your prediction</summary>

With the shared password, each login sends the password itself to the server, inside the encrypted connection. `BatchMode yes` disables password prompts and host key confirmation requests (the question, explained below, of whether to trust a server's key), so a script using it cannot log in at a password prompt. With key pairs, each login sends the engineer's public key and a signature created with their private key, which stays on their computer. A script using `BatchMode yes` can log in once the server accepts the public key and requires no further step, if the private key needs no passphrase at login and no host key confirmation is needed.

Each engineer's public key is its own line in `authorized_keys`, which holds one key per line. If the server's `sshd` has a `RevokedKeys` file, keys listed in it are refused for public key authentication, so that engineer's key can be listed there.

</details>

Host trust is separate from user authentication: it is your client checking the server. Each SSH server has a host key, a key pair that identifies that server. A fingerprint is a hash of a public key; RFC 4251 notes that such fingerprints can easily be verified by telephone or another external communication channel. OpenSSH records the host keys of the servers you have accepted in `~/.ssh/known_hosts` and checks them on every later connection. If a host's key ever changes, `ssh` warns about it and disables password authentication to prevent server spoofing or man-in-the-middle attacks. By default, OpenSSH also checks `~/.ssh/known_hosts2` and the system-wide `/etc/ssh/ssh_known_hosts` and `/etc/ssh/ssh_known_hosts2`; this module calls all four the known-hosts files.
In one man-in-the-middle case that RFC 4251 describes, an attacker places a device between the client and the server, and the device tries to mimic the legitimate server and offers its public key to the client.

When OpenSSH treats a server's host key as new, its default setting shows the fingerprint of the server's public host key and asks whether to continue; when it detects that a host key has changed, the default setting refuses to connect. The following prompt is synthetic. Its fixed words follow the format strings in OpenSSH 10.2's `sshconnect.c`; the key type and the fingerprint change from server to server:

```text
The authenticity of host 'localhost (127.0.0.1)' can't be established.
ED25519 key fingerprint is: SHA256:AbCdEf123456...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

In that prompt, `SHA256:` names the fingerprint's hash algorithm. The client's `FingerprintHash` option sets the algorithm used to display key fingerprints, and the `ssh_config` manual gives sha256 as its default.

Before you answer, verify that the fingerprint in the message matches one you obtained by a means whose security does not rely on this connection, such as a telephone call with the server's administrator, a secured web page or the server's own console output. This module calls that an out-of-band check. In the command below, `-l` shows the fingerprint of a public key file and `-f` names that file. On the server's console, print the fingerprint of its Ed25519 public host key:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

The output shows the key size, the `SHA256:` fingerprint, a comment, and the key type, such as `256 SHA256:AbCdEf123456... root@server (ED25519)` (synthetic). Compare it with the fingerprint the prompt displays for the same key type. Amazon's EC2 guide states the rule for this comparison: if the fingerprints don't match, someone might be attempting a man-in-the-middle attack; if they match, you can confidently connect.

Each line of a `known_hosts` file holds one key. The `sshd` manual describes the format: the fields are separated by spaces, and they are an optional marker (described below), the host names, the key type, the base64-encoded key and an optional comment. For an ordinary line, the key type and the key are taken directly from the server's public host key, for example from its public host key file. A line with no marker therefore has the form `<host names> <key type> <base64-encoded key>`, with an optional comment after them.

The host name on the line is the name you gave `ssh`; for a server on a non-default port, write that name in the bracketed form with the port, as in `[localhost]:2222`. Your SSH client's configuration can instead make `ssh` look up and save the key under a different name, such as an alias; the line then holds that name. If you are not sure which name your client uses, ask the administrator.

A marker, if present, is `@cert-authority` or `@revoked`. A `@cert-authority` line holds the key of a certification authority (CA). A server can present a host certificate, its public key and identity information signed by a CA, and the client can accept that certificate when a matching `@cert-authority` line holds the key of the CA that signed it. A `@revoked` line holds a key that must never be accepted.

`ssh-keygen -R` followed by a host name removes that name's ordinary host-key lines, those without a marker, from a `known_hosts` file and keeps its `@cert-authority` and `@revoked` lines. Give it the name `ssh` looks up, not text copied from the file: `'[localhost]:2222'` for the lab server's key saved under the name you gave `ssh`, or the alias for a key saved under an alias. That also works when the file stores names in hashed form, which hides them. Removing a line does not verify a replacement key, so this module does not use `-R` when a host key changes; follow the steps in [If the Host Key Changes](#if-the-host-key-changes) below.

### If the Host Key Changes

When the host key a server presents differs from the one recorded for it, `ssh` prints a warning and, with its default setting, refuses to connect; Incident C in the exercise shows a full example. The warning names two possibilities and does not choose between them: someone could be eavesdropping (a man-in-the-middle attack), or the host key has just been changed. It also says "Please contact your system administrator." and, in a line that starts "Add correct host key in", names the file in which to add the correct key. Removing the old line does not verify the new key, so do not remove it and connect again. Follow these steps instead:

1. Stop connecting, and keep the old line for now.
2. Get the expected fingerprint by an out-of-band check, as for a first connection, and compare it with the fingerprint in the warning. Compare only `SHA256:` fingerprints, the default form; if the warning or the expected fingerprint uses another form, ask the administrator. If the two fingerprints do not match, someone might be attempting a man-in-the-middle attack: do not connect, and contact the administrator.
3. If they match, ask the administrator for the server's public host key, save it to a file and confirm with `ssh-keygen -lf`, which shows SHA256 fingerprints by default, that its fingerprint is the one you verified.
4. The warning's "Offending ... key in" line names the file and line number of the old key. If that is your own known-hosts file, such as `~/.ssh/known_hosts`, replace that line with the verified key, as a line with no marker, in the form shown above. If it names a system-wide file such as `/etc/ssh/ssh_known_hosts`, which the administrator prepares, or no file, contact the administrator instead.
5. Before you connect again, confirm the three conditions below.

**If you cannot confirm all three conditions, contact the administrator before you connect.**

The conditions assume your SSH client's default host-key settings: its configuration does not change where or how it finds and checks host keys. For example, `StrictHostKeyChecking no` lets connections to a host with a changed key proceed, with some restrictions; `VerifyHostKeyDNS yes` makes the client trust keys that match a secure fingerprint from DNS; and `KnownHostsCommand` adds keys from a command. If your client's configuration changes any of this, including which known-hosts files it reads, or you cannot tell, contact the administrator before you connect.

- **A new connection.** The next connection must make its own handshake, in which the client checks the server's host key. A session that shares an already open connection, through the client's connection-sharing option `ControlMaster`, tries to reuse that connection instead of starting a new one.
- **Only the verified key.** That handshake must be able to accept the server only with the key you recorded. Other lines still count: any other ordinary line whose host names match this host, and a `@cert-authority` line when the server presents a host certificate signed by that CA, even a line for the host name without its port. A line's host names can be a comma-separated list, can use `*` and `?` as wildcards, or can be hashed so that you cannot read them. If the four known-hosts files hold any `@cert-authority` line, any wildcard or hashed entry, or another line that names this host, or you cannot tell, contact the administrator.
- **Revocations still apply.** The client must still refuse every key it treats as revoked, such as a key on a `@revoked` line or in the file named by its `RevokedHostKeys` option. That option is a client setting, separate from the server's `RevokedKeys` file, which refuses keys for public key authentication. A client whose `StrictHostKeyChecking` option is `no` only warns about a `@revoked` key and can continue, so if you cannot confirm that your client refuses revoked keys, contact the administrator.

## The Lifecycle of a Remote Session

Thinking of SSH as a lifecycle prevents two common mistakes: treating connection as the whole job and forgetting to disconnect. A session has a beginning, a working middle, and an ending. The questions change as the session moves on: at the beginning, can I reach the host and am I authenticated as the right user; in the middle, am I acting in the right directory; and at the end, have I returned to local control?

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

`BLANK 1` is the output of your remote commands: SSH sends it back to the client over the session channel. `BLANK 2` is the shell's `exit` command. `Ctrl + D` usually works too: it is typically the end-of-file character, and an interactive shell exits on end-of-file unless its `ignoreeof` option is set. The session terminates when the shell on the remote machine exits and all X11 and TCP connections have been closed.

</details>

During the working middle of a session, every ordinary command keeps its spelling but changes its target. On the remote machine, `ls` lists files, `pwd` prints the working directory and `nano` edits a file. `cat /etc/os-release` writes that machine's `/etc/os-release` file, which contains operating system identification data, to the standard output.

```bash
ls
pwd
nano notes.txt
cat /etc/os-release
```

This is also why destructive commands deserve a context check. If you are logged in to a server and run `rm -rf /home/yourname/projects`, the server's directory is removed, not your laptop's. That statement is simple, but it is the line between careful operation and accidental damage.

After login, `hostname`, `whoami`, and `pwd` report the host, the user and the directory, as described earlier, and `date` writes the server's date and time.

Connection failures are part of the lifecycle too, and each message helps identify which stage failed:

| Message | Stage that failed | Checks in a vendor troubleshooting guide |
|---------|-------------------|-------------|
| `Connection timed out` | Connecting: the attempt timed out before a connection was set up | Amazon EC2, for port 22: security group rules, the subnet's route table and network ACL, and the instance's CPU load |
| `Connection refused` | Connecting: the attempt was refused, for example because nothing listens on that port | Microsoft Azure: whether the SSH service is running and which port it listens on, and whether network security group rules permit SSH traffic |
| `Permission denied` | An SSH server answered and authentication failed | Amazon EC2: the username for the image and, for a key login, the private key file |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | The server's host key differs from the one recorded in `known_hosts` | Amazon EC2: whether the host key was expected to change, and the host fingerprint before you connect |

Each check in the last column comes from the named vendor's guide for its own cloud servers. The Linux manual page for `connect()` gives one cause of `Connection refused`: no one listening on the remote address. A firewall can also answer a connection attempt: a Linux `iptables` firewall rule with `REJECT --reject-with tcp-reset` sends a TCP RST packet back.

Exercise scenario: you are told to connect as `ubuntu` but you try `admin` three times and get `Permission denied`. Cloud images come with their own default user names, such as `ubuntu` for Ubuntu and `admin` for Debian images on AWS. For `Permission denied`, Amazon's EC2 troubleshooting guide says to verify that you are connecting with the appropriate username for the image and the proper private key file.

## Where to Practice

You need an SSH server that you are allowed to use. The KubeDojo lab linked at the top of this page provides one: its setup starts a dedicated lab SSH server on port `2222` of the lab machine, and its steps walk you through recording your context, creating and authorizing a key, the first connection, and a clean disconnect.

In the lab, `hostname` prints the same name inside and outside the session, because `localhost` is the same machine. Use `SSH_CONNECTION` instead. Inside an SSH session, it holds four space-separated values: client IP address, client port number, server IP address, and server port number. This transcript is synthetic:

```text
$ echo "SSH_CONNECTION is: $SSH_CONNECTION"
SSH_CONNECTION is:
$ ssh -p 2222 localhost
$ echo "SSH_CONNECTION is: $SSH_CONNECTION"
SSH_CONNECTION is: 127.0.0.1 54321 127.0.0.1 2222
```

The following cloud-server transcript is synthetic: `192.0.2.24` is an address reserved for documentation, not a connection target.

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

## Reading Privileges and Output Carefully

Output can hint at privilege. If `whoami` prints `root`, the shell runs as the superuser, the user with ID 0, which traditionally bypasses all kernel permission checks, so caution should increase. If it prints a regular account, whose user ID is not 0, the shell is not running as the superuser, and `sudo` can run a command as the superuser or another user when the security policy permits. On Linux, the privileges traditionally associated with the superuser are divided into capabilities, which can be independently enabled and disabled per thread. Neither result is good or bad; it tells you which account the shell runs as.

Read SSH's authentication messages literally. `Permission denied (publickey)` lists, in parentheses, the authentication methods the server will still accept, here only `publickey`, so typing a password will not help. `Permission denied, please try again.` is printed before the password prompt repeats.

Treat copied commands as drafts, not as truth. Before pressing Enter, read the username, host, port, key path, and current shell context as separate pieces of information.

That habit matters most for commands that change access. On the server, an account's authorized keys file, by default `~/.ssh/authorized_keys`, lists the account's public keys, one key per line; empty lines and lines starting with `#` are ignored.

## Choosing Between SSH and Automation

`ssh` logs in to one remote machine and executes commands there. An automation tool such as Ansible takes a different shape: an Ansible ad hoc command automates a single task on one or more managed nodes.

| Need | Starting Point | What the sources say |
|------|----------------|----------------------|
| Learn what a remote shell feels like | The KubeDojo lab | Its setup starts a dedicated lab SSH server on port `2222` of the lab machine |
| Inspect one server interactively | `ssh` to that server | `ssh` logs into the machine and gives the user a normal shell as an interactive session |
| Run the same task on many servers | An automation tool such as Ansible | Ad hoc commands are quick and easy, but they are not reusable |

When in doubt, start with observation rather than mutation. Connect, verify context, read files, inspect service state, and write down what you see. Only after the target and problem are clear should you edit files, restart services, or delete data.

Before you run a command, describe in one sentence where it acts, such as "I am opening a remote shell on host `x` as user `y`". If that sentence does not come out clearly, pause until the target is clear.

## Did You Know?

- **SSH's architecture is standardized in RFC 4251.** The RFC describes SSH as a protocol for secure remote login and other secure network services over an insecure network, which is exactly the beginner mental model you need before server work becomes routine.
- **Port 22 is SSH's registered port.** IANA assigned TCP port 22 to SSH, and OpenSSH's client and server both use it by default. An administrator can configure another port.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Sharing your private key | The private and public key files have almost the same name | Share only the `.pub` file; keep the private key file readable only by you |
| Forgetting you are on a remote server | The terminal window looks the same after login | Run `hostname`, `whoami`, and `pwd` after connecting and before changing anything |
| Pasting a password somewhere visible | The password prompt shows nothing as you type, so it looks frozen | Type the password at the SSH prompt and press Enter |
| Using the wrong remote username | Cloud images come with their own default user names | Read the lab or provider instructions and put that user before the `@` sign |
| Accepting or removing a host key to silence a warning | The warning looks like a nuisance instead of an identity check | Verify the fingerprint through an independent channel first; for a changed key, follow [If the Host Key Changes](#if-the-host-key-changes) |
| Overwriting an existing key | Pressing Enter at the file-name prompt without reading it | Pass `-f` with a new file name |
| Leaving sessions open after the task | The window keeps working after the task ends | Type `exit` or press `Ctrl + D`, then confirm you are back at the local prompt |

## Quiz

<details>
<summary>Question 1: You SSH into a server, run <code>hostname</code>, and it shows your laptop name. What do you check before running any more commands?</summary>

Check whether you are in an SSH session at all. Run `echo "$SSH_CONNECTION"`: in an SSH session, `ssh` sets it to four values that identify the client and server ends of the connection. `hostname` shows the system's host name, while `ssh` identifies hosts by the host keys it stores in `~/.ssh/known_hosts`.

</details>

<details>
<summary>Question 2: Your teammate asks you to send your private key so they can log in quickly. What should you do instead?</summary>

Keep your private key to yourself: private key files contain sensitive data and should not be accessible by others. The teammate can generate their own key pair with `ssh-keygen` and, as the ssh manual describes, copy their own public key to `~/.ssh/authorized_keys` in their own home directory on the remote machine. `~/.ssh/authorized_keys` lists the public keys that can be used for logging in as that account.

</details>

<details>
<summary>Question 3: A deployment server must connect to a database server without a human typing a password. Which part of the key pair belongs on the database server?</summary>

The public key belongs on the database server, usually in the target account's `authorized_keys` file. The private key stays on the deployment server and must be protected as a secret. During authentication, the deployment server sends a signature created with the private key, and the database server checks it with the public key without ever receiving the private key.

</details>

<details>
<summary>Question 4: A runbook gives you the account <code>deploy</code>, the host <code>198.51.100.7</code>, SSH port <code>2022</code>, and the key file <code>~/.ssh/deploy_ed25519</code>. What command do you type, and how do you confirm afterwards that you are back on your own computer?</summary>

`ssh -p 2022 -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7`. The options come before the destination, in the order the ssh manual uses, and without `-p` the client would try port 22. After `exit`, compare `hostname` and `echo "$SSH_CONNECTION"` with the values you recorded before connecting.

</details>

<details>
<summary>Question 5: Your SSH command returns "Connection refused" immediately, but the host name is correct. What do you investigate first?</summary>

Investigate connection establishment. `connect()` reports "Connection refused" when it finds no one listening on the remote address, and Microsoft's guide for refused SSH connections to Azure Linux VMs checks whether the SSH service is running and which port it listens on, and, on Azure, whether network security group rules permit SSH traffic. "Permission denied" is a different stage: an SSH server answered and authentication failed.

</details>

<details>
<summary>Question 6: You need to run the same package update on many servers. Why might manual SSH be the wrong primary method?</summary>

With manual SSH you log in to each server and type the commands on each one. An automation tool such as Ansible can run the same task on many servers: an Ansible ad hoc command automates a single task on one or more managed nodes.

</details>

<details>
<summary>Question 7: While connecting to a production host, SSH warns that the host key changed. What is the careful response?</summary>

Stop: the warning names two possibilities, a man-in-the-middle attack or a changed host key, and does not say which. Follow [If the Host Key Changes](#if-the-host-key-changes): verify the fingerprint out of band and, if it matches, confirm the administrator's copy of the public host key with `ssh-keygen -lf` and put it in place of the old line, as a line with no marker. Before you connect again, confirm that the connection is new, that only the recorded key can be accepted and that revocations still apply. If you cannot confirm all three, contact the administrator before you connect; removing the old line and connecting again does not verify the new key.

</details>

## Hands-On Exercise

The exercise has three parts. Part 1 needs a Bash terminal with the OpenSSH client and works in a temporary directory that it removes at the end. Part 2 needs an SSH server; the linked KubeDojo lab provides one on port `2222`. The Diagnostic Challenge then practices diagnosis with three synthetic transcripts.

### Part 1: Practice Without a Server

Create a temporary workspace and record your local context. `mktemp -d` creates a temporary directory and prints its name. In `workdir="$(mktemp -d)"`, command substitution replaces `$(mktemp -d)` with that output, and the assignment stores it in the variable `workdir`.

```bash
workdir="$(mktemp -d)"
cd "$workdir"
hostname
whoami
pwd
echo "SSH_CONNECTION is: $SSH_CONNECTION"
```

Generate a throwaway key pair inside the workspace. `-N ""` sets an empty passphrase, which means this throwaway key has no passphrase, `-C practice` sets the key's comment, and `-f` names the key file, here inside the workspace. Then list the two files and print the public key's fingerprint.

```bash
ssh-keygen -t ed25519 -N "" -C practice -f "$workdir/practice_key"
ls -l "$workdir"
ssh-keygen -lf "$workdir/practice_key.pub"
```

Ask `ssh` how it would read a connection command without connecting. `-G` makes `ssh` print its configuration and exit, and `-F none` means no configuration file is read. `grep -E` then selects the lines that match its pattern, here the four settings `user`, `hostname`, `port` and `identityfile`.

```bash
ssh -F none -G -p 2200 -i "$workdir/practice_key" ops@203.0.113.10 | grep -E '^(user|hostname|port|identityfile) '
```

Return to your home directory and remove the workspace.

```bash
cd ~
rm -r "$workdir"
```

- [ ] Record the output of `hostname`, `whoami`, `pwd`, and the `SSH_CONNECTION` line before any SSH command.
- [ ] Name the file whose contents a server's authorized keys file could list, and the file that must stay private.
- [ ] Read the `ssh -G` output and name the four facts it confirms before any connection: user, host, port, and key file.
- [ ] Remove the workspace.

### Part 2: A Live Session

In the linked KubeDojo lab, the SSH server listens on port `2222` and the lab's steps create a dedicated key for it; follow them, then work through this list. On another authorized server, use the host, port, and account that its owner gives you.

- [ ] Before connecting, record `hostname`, `whoami`, `pwd`, and `echo "$SSH_CONNECTION"`.
- [ ] On the server, print its host key fingerprint as shown earlier. Connect, and accept the first-time host key only if the fingerprints match.
- [ ] Inside the session, run `hostname`, `whoami`, `pwd`, `ls`, `echo "Hello from SSH!"`, and `echo "$SSH_CONNECTION"`.
- [ ] Disconnect with `exit`, then run `hostname` and `echo "$SSH_CONNECTION"` again and compare with your notes.
- [ ] Write one sentence explaining why the host name stayed the same for `localhost` and which value changed.

### Diagnostic Challenge: SSH Failure Layers and Context Evidence

This challenge practices the first and last outcomes of this module, diagnosing where commands run and evaluating access risks, through three tasks: telling connection failures from authentication failures, tracking which shell received each command, and responding to a host-key warning. The three transcripts are synthetic examples, not recordings of real incidents.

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
- **Observed stage:** Connecting: the attempt timed out before a connection was set up.
- **Evidence and hypotheses:** `connect()` reports `ETIMEDOUT`, a timeout while attempting the connection, and its manual notes that the server may be too busy to accept new connections. For this message, Amazon's EC2 troubleshooting guide checks security group rules, the subnet's route table, network ACLs, firewalls, and the instance's CPU load.
- **Checks to start with:** The firewall or network access rules for TCP port 22 from your network, the route from your network, and the server's load, which Amazon's EC2 troubleshooting guide checks for this message.

**Session 2 (`198.51.100.25` - `Connection refused`):**
- **Observed stage:** Connecting: the attempt to port 22 was refused.
- **Evidence and hypotheses:** `connect()` reports "Connection refused" when it finds no one listening on the remote address. A firewall can also answer a connection attempt: an `iptables` rule with `REJECT --reject-with tcp-reset` sends a TCP RST packet back.
- **Checks to start with:** Whether the SSH service runs on that host and listens on port 22, which Microsoft's troubleshooting guide checks for refused SSH connections to Azure Linux VMs; on Azure, the same guide also checks that network security group rules permit SSH traffic.

**Session 3 (`198.51.100.26` - `Permission denied (publickey).`):**
- **Observed stage:** An SSH server answered, and authentication failed.
- **Evidence and hypotheses:** The server listed `publickey` as the only method that can continue. `-i` selects an identity file, but the transcript does not show whether that key was offered or accepted, and it says nothing about the server's `authorized_keys` contents.
- **Checks to start with:** Run the same command with `-v`, which prints debugging messages that help with authentication problems, and verify that you are connecting with the appropriate username and the proper private key file, as Amazon's EC2 troubleshooting guide advises for this message.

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
The `git pull` output reports a fast-forward that changed `app.js` on the production host. The engineer then ran the intended local test against a production path. The transcript proves neither the flag's creation nor an outage.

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
`known_hosts` holds the stored key that `ssh` compares with the presented one, and the forum's `ssh-keygen -R` command removes that stored key. RFC 4251 notes that a connection whose host key is not checked becomes vulnerable to active man-in-the-middle attacks.

**Benign causes and attack scenarios:**
The warning names both and does not choose between them: someone could be eavesdropping (a man-in-the-middle attack), or a host key has just been changed. RFC 4251 encourages users to understand the importance of verifying the association between the server's host key and its host name before any session is initiated.

**Required verification procedure:**
1. Stop connection attempts; do not remove line 42 from `~/.ssh/known_hosts` yet.
2. Obtain the expected host key fingerprint from the administrator by a means whose security does not rely on this connection.
3. Compare it with the fingerprint in the warning (`SHA256:uR9v8Kx3Jb5Pq1Lm9N0w2Z4y7Xa6Ce8Gh0Ik2Mo4Qs8`).
4. If the fingerprints match, follow the rest of [If the Host Key Changes](#if-the-host-key-changes): confirm the administrator's copy of the public host key with `ssh-keygen -lf`, replace line 42 of `~/.ssh/known_hosts` with it, as a line with no marker for `prod-api.example.com`, and confirm the three conditions before you connect again. If you cannot confirm all three, contact your system administrator before you connect. If the fingerprints do not match, someone might be attempting a man-in-the-middle attack; do not connect, and contact your system administrator, as the warning says.

</details>

<details>
<summary>Success criteria</summary>

Your Part 1 notes show your local context, the two key files and which one stays private, the four facts from `ssh -G`, and a removed workspace. Your Part 2 notes show before, inside, and after context checks and a clean disconnect. For Incident A, you distinguish connection failures from authentication failure and propose justified checks. For Incident B, you identify the reported command target and the missing evidence. For Incident C, you require out-of-band host key verification before changing `known_hosts`. Success means keeping observations and hypotheses separate before choosing an action.

</details>

<details>
<summary>Solution guidance</summary>

**Part 1.** `pwd` prints the new workspace path, and outside an SSH session the `SSH_CONNECTION` line normally ends right after the colon. `ls -l` shows `practice_key`, readable only by you (`-rw-------`), and `practice_key.pub`. The fingerprint line ends with `practice (ED25519)`. `practice_key.pub` holds the public key line that a server's authorized keys file may list; `practice_key` is the private key, which should be readable by you but not accessible by others. `ssh -G` prints `user ops`, `hostname 203.0.113.10`, `port 2200`, and an `identityfile` line with your workspace path.

**Part 2.** Inside the session, `SSH_CONNECTION` shows four values: the client address and port, then the server address and port, with server port `2222` in the lab. `hostname` prints the same name inside and outside the session because `localhost` is the same machine. The remote command you would build for another server follows the same shape as Question 4: options first, then `user@host`.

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
- [Amazon EC2: Troubleshoot issues connecting to your Linux instance](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/TroubleshootingInstancesConnecting.html)
- [Amazon EC2: General connection prerequisites](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html)
- [Microsoft: Troubleshoot SSH connections to an Azure Linux VM](https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/linux/troubleshoot-ssh-connection)
- [Ansible: Introduction to ad hoc commands](https://docs.ansible.com/projects/ansible/latest/command_guide/intro_adhoc.html)
- [KubeDojo lab: Servers and SSH](https://github.com/kube-dojo/kubedojo-labs/tree/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.8-servers-ssh)

## Next Module

**Next Module**: [Module 0.9: Software and Packages](../module-0.9-software-and-packages/) - Learn how software gets installed on your computer, what package managers are, and how to install tools from the terminal.
