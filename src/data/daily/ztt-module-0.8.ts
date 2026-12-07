/**
 * Daily Dojo pack for Zero to Terminal Module 0.8 (Servers and SSH), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Every idea, example, correct option and explanation
 * rests on SUPPORTED claims of the accepted ZTT 0.8 claim set; the unit-to-claim map travels with
 * the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_LOCAL_REMOTE = {
  anchor: 'local-and-remote-are-about-where-work-runs',
  title: 'Local and Remote Are About Where Work Runs',
};
const SECTION_SSH = {
  anchor: 'ssh-opens-a-secure-shell-on-another-machine',
  title: 'SSH Opens a Secure Shell on Another Machine',
};
const SECTION_KEYS = {
  anchor: 'passwords-ssh-keys-and-host-trust',
  title: 'Passwords, SSH Keys, and Host Trust',
};
const SECTION_HOST_KEY = {
  anchor: 'if-the-host-key-changes',
  title: 'If the Host Key Changes',
};

const SSH_MAN = { title: 'OpenSSH manual: ssh(1)', url: 'https://man.openbsd.org/ssh' };
const SSH_CONFIG_MAN = { title: 'OpenSSH manual: ssh_config(5)', url: 'https://man.openbsd.org/ssh_config.5' };
const SSHD_MAN = { title: 'OpenSSH manual: sshd(8)', url: 'https://man.openbsd.org/sshd' };
const SSH_KEYGEN_MAN = { title: 'OpenSSH manual: ssh-keygen(1)', url: 'https://man.openbsd.org/ssh-keygen' };
const SHELL_SPEC = {
  title: 'POSIX Shell Command Language',
  url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html',
};
const HOSTNAME_MAN = { title: 'hostname(1) manual page', url: 'https://man7.org/linux/man-pages/man1/hostname.1.html' };
const RFC_4251 = { title: 'RFC 4251: The Secure Shell (SSH) Protocol Architecture', url: 'https://www.rfc-editor.org/rfc/rfc4251' };
const RFC_4252 = { title: 'RFC 4252: The Secure Shell (SSH) Authentication Protocol', url: 'https://www.rfc-editor.org/rfc/rfc4252' };
const EC2_TROUBLESHOOTING = {
  title: 'Amazon EC2: Troubleshoot connecting to your instance',
  url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/TroubleshootingInstancesConnecting.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-8-r2-where-it-runs',
    number: 1,
    title: 'Where Does This Command Run?',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'After you log in with ssh, your terminal window looks almost the same, but the work has moved. Before any SSH login, a command such as ls runs on your own computer, the local one. After the login, ssh gives you a normal shell on the remote machine, and every command you type, ls included, runs there. The prompt can be customized to show almost anything, so it is only a clue. hostname, whoami and pwd print the real host name, user name and current directory, which is why you run them before you change anything.',
    workedExample: {
      title: 'The same command on two machines',
      language: 'text',
      code:
        '$ hostname\n' +
        'your-laptop\n' +
        '$ ssh admin@10.0.0.5\n' +
        '$ hostname\n' +
        'web-01\n' +
        '$ whoami\n' +
        'admin',
      takeaway:
        'hostname changed after the login, which shows that the shell, and every command typed into it, now runs on 10.0.0.5; whoami confirms the account you use there.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-where-it-runs-q1',
        prompt:
          'You run ssh admin@10.0.0.5 and log in, and the terminal window looks just as it did before. You type touch practice.txt. Where is the file created?',
        options: [
          {
            id: 'a',
            label: 'On your laptop, because the terminal window is on your laptop.',
            correct: false,
            explanation:
              'The window is local, but after the login it is the input and output for a shell on 10.0.0.5. Commands typed there run on the remote machine.',
          },
          {
            id: 'b',
            label: 'On 10.0.0.5, because you are now typing into its shell.',
            correct: true,
            explanation:
              'After you authenticate, ssh gives you a shell on 10.0.0.5, and touch creates practice.txt there. hostname would confirm which machine you are on.',
          },
          {
            id: 'c',
            label: 'Wherever the prompt says, because the prompt names the real machine.',
            correct: false,
            explanation:
              'A prompt can be customized to show almost anything, so it is only a clue. hostname, whoami and pwd print the actual values.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LOCAL_REMOTE.anchor,
    parentSectionTitle: SECTION_LOCAL_REMOTE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SSH_MAN, SHELL_SPEC, HOSTNAME_MAN],
  },
  {
    id: 'ztt-0-8-r2-read-the-ssh-command',
    number: 2,
    title: 'Build the SSH Command From a Runbook',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A runbook usually hands you four pieces: an account, a host, a port and a key file. The basic shape is ssh username@host: ssh is the client program, the account goes before the @ and the host after it, as a numeric address or a DNS name. The client connects to port 22 unless you say otherwise, and an administrator can make a server listen on another port; -p selects the port and -i a specific private key file. The ssh manual lists the options first and the destination after them, so keep to that order.',
    workedExample: {
      title: 'Non-default port and a specific key',
      language: 'bash',
      code: 'ssh -p 2222 -i ~/.ssh/work_key admin@10.0.0.5',
      takeaway:
        'Options come first: -p 2222 picks the port and -i picks the key, and admin@10.0.0.5 names the account and the host.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-read-the-ssh-command-q1',
        prompt:
          'A runbook says the server 198.51.100.7 listens for SSH on port 2022. You run ssh -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7, and your client uses its default settings. Which port does it try?',
        options: [
          {
            id: 'a',
            label: 'Port 22, because the command gives no -p option.',
            correct: true,
            explanation:
              'The client connects to port 22 unless you tell it otherwise, and this command does not: -i only picks the key file, so without -p 2022 the client tries 22.',
          },
          {
            id: 'b',
            label: 'Port 2022, because that is where the server listens.',
            correct: false,
            explanation:
              'The client does not read the runbook. An administrator can make a server listen on another port, and you select that port with -p; this command has none.',
          },
          {
            id: 'c',
            label: 'The port the server announces when it answers.',
            correct: false,
            explanation:
              'The client chooses the port it connects to: 22 unless you tell it otherwise. It reaches the server on that port, so the server cannot name a different one first.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SSH.anchor,
    parentSectionTitle: SECTION_SSH.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SSH_MAN, SSH_CONFIG_MAN],
  },
  {
    id: 'ztt-0-8-r2-which-key-goes-where',
    number: 3,
    title: 'Which Half of the Key Goes Where',
    estimatedMinutes: 5,
    reviewMinutes: 1,
    idea:
      'A script on a deployment server must log in to a database server at night, when nobody is there to type a password. A password prompt needs a person at the keyboard, and OpenSSH’s BatchMode setting, meant for scripts, turns password prompts off. A key pair can work without a prompt, once the server accepts the public key and asks for no further step, and if the private key needs no passphrase at login. BatchMode also turns off the question of whether to trust a server’s host key, the key that identifies the server, so the client must already trust it, and with its default StrictModes check, sshd refuses to use an authorized_keys file if other users can write to it, to the ~/.ssh directory or to the home directory. You keep the private key on the computer that logs in; the server lists the matching public key as allowed for the account, by default in ~/.ssh/authorized_keys, one key per line. At login the client sends a signature made with the private key, and the server checks it with the public key.',
    workedExample: {
      title: 'Your laptop logs in to a web server',
      language: 'text',
      code:
        'Your laptop:   keeps ~/.ssh/id_ed25519 (private key)\n' +
        'Web server:    lists id_ed25519.pub in ~/.ssh/authorized_keys\n' +
        'At login:      public key + signature travel; the private key stays put',
      takeaway:
        'Only the public half sits on the web server; your laptop proves itself with a signature from the private key it keeps.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-which-key-goes-where-q1',
        prompt:
          'A deployment server’s script logs in with BatchMode, and the database server accepts the matching public key once it is listed for the account. The deployment server already trusts the database server’s host key, its private key has no passphrase, the database server uses the default ~/.ssh/authorized_keys file and asks for no further step, and the account’s home directory, ~/.ssh directory and authorized_keys file there pass the server’s default permissions check. Which setup lets the script log in with nobody at a prompt?',
        options: [
          {
            id: 'a',
            label: 'Store the account password so the script can type it at the prompt.',
            correct: false,
            explanation:
              'A password prompt needs a person, and BatchMode, the setting for scripts, turns password prompts off. A key pair lets the script log in without a prompt.',
          },
          {
            id: 'b',
            label: 'Copy the deployment server’s private key to the database server.',
            correct: false,
            explanation:
              'The private key stays with the computer that logs in and must be readable only by its owner. The server checks the login signature with the public key instead.',
          },
          {
            id: 'c',
            label: 'List the deployment server’s public key in the account’s authorized_keys.',
            correct: true,
            explanation:
              'With those conditions in place, the server reads the account’s allowed public keys from ~/.ssh/authorized_keys and checks the login signature with them, while the private key stays on the deployment server.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_KEYS.anchor,
    parentSectionTitle: SECTION_KEYS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SSH_CONFIG_MAN, RFC_4252, SSHD_MAN, SSH_MAN],
  },
  {
    id: 'ztt-0-8-r2-host-key-changed',
    number: 4,
    title: 'When the Server’s Key Changes',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'You connect to a production server you use every day, and ssh suddenly warns that the server’s host key has changed and refuses to connect. Each SSH server has a host key that identifies it, and this is your client checking the server. OpenSSH records the host keys you have accepted in ~/.ssh/known_hosts and checks them on every later connection; when a key has changed, its default setting refuses to connect. A changed key can mean the key was expected to change, or that a device in the middle of the connection is pretending to be the server and offering its own key. Removing the old line from known_hosts does not verify the new key. So you stop, get the expected fingerprint from the administrator by a channel that does not depend on this connection, such as a phone call, and compare it with the one in the warning.',
    workedExample: {
      title: 'What the client remembers',
      language: 'text',
      code:
        'First connection:   you accept the key; it is recorded in ~/.ssh/known_hosts\n' +
        'Later connections:  the key matches the record; ssh connects\n' +
        'Key has changed:    ssh warns and, by default, refuses to connect',
      takeaway:
        'The client compares every later connection with the key it recorded, so a changed key stops the connection until the new key is verified with the administrator.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-host-key-changed-q1',
        prompt:
          'While you connect to a production server, ssh warns that the server’s host key has changed. What is the careful response?',
        options: [
          {
            id: 'a',
            label: 'Stop, and compare fingerprints with the administrator by phone.',
            correct: true,
            explanation:
              'A fingerprint obtained by a channel that does not depend on this connection shows whether the new key is genuine. Until the administrator confirms it, you do not connect.',
          },
          {
            id: 'b',
            label: 'Remove the old line from known_hosts, then connect again.',
            correct: false,
            explanation:
              'Removing the line silences the check without verifying the new key, which could belong to a device pretending to be the server.',
          },
          {
            id: 'c',
            label: 'Connect anyway, since the host name and the address are both unchanged.',
            correct: false,
            explanation:
              'A device in the middle of the connection can offer its own key while you use the usual name. With its default setting, ssh refuses to connect for that reason.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_HOST_KEY.anchor,
    parentSectionTitle: SECTION_HOST_KEY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SSHD_MAN, SSH_MAN, SSH_CONFIG_MAN, EC2_TROUBLESHOOTING, RFC_4251, SSH_KEYGEN_MAN],
  },
];

export const ZTT_MODULE_0_8_PACK: DailyPack = {
  id: 'ztt-module-0.8',
  title: 'Servers and SSH',
  subtitle: 'Know which machine you are typing into, connect as the runbook says, and treat keys with care.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.8: Servers and SSH',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
