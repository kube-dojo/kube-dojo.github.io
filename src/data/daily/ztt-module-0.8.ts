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
        '$ touch practice.txt    # creates the file on 10.0.0.5',
      takeaway:
        'hostname changed after the login, which shows that the shell, and every command typed into it, now runs on 10.0.0.5.',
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
          'A runbook gives you the account deploy, the host 198.51.100.7, SSH port 2022 and the key file ~/.ssh/deploy_ed25519. Which command connects as described?',
        options: [
          {
            id: 'a',
            label: 'ssh -p 2022 -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7',
            correct: true,
            explanation:
              'The options come before the destination, -p picks port 2022, -i picks the key file, and deploy@198.51.100.7 puts the account before the @ and the host after it.',
          },
          {
            id: 'b',
            label: 'ssh -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7',
            correct: false,
            explanation:
              'Without -p the client connects to port 22, not to the 2022 the runbook names, so it is not the server set-up you were given.',
          },
          {
            id: 'c',
            label: 'ssh 198.51.100.7@deploy -p 2022 -i ~/.ssh/deploy_ed25519',
            correct: false,
            explanation:
              'The account goes before the @ and the host after it, and the ssh manual lists the options before the destination, not after it.',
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
      'With a password, ssh asks a person to type the account password, and OpenSSH’s BatchMode setting, meant for scripts, turns those prompts off. A key pair can work without a prompt, once the server accepts the public key and asks for no further step, and if the private key needs no passphrase at login. You keep the private key on your computer; the server lists the matching public key as allowed for your account, by default in ~/.ssh/authorized_keys, one key per line. At login the client sends a signature made with the private key, and the server checks it with the public key. The private key never travels. That is why the public key file can be shared, while the private key file must be readable only by you.',
    workedExample: {
      title: 'A deployment server logs in to a database server',
      language: 'text',
      code:
        'Deployment server:  keeps ~/.ssh/deploy_ed25519 (private key)\n' +
        'Database server:    lists deploy_ed25519.pub in ~/.ssh/authorized_keys\n' +
        'At login:           public key + signature travel; the private key stays put',
      takeaway:
        'Only the public half sits on the database server; the deployment server proves itself with a signature from the private key it keeps.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-which-key-goes-where-q1',
        prompt:
          'A deployment server must log in to a database server without anyone typing a password. Which part of the key pair goes on the database server?',
        options: [
          {
            id: 'a',
            label: 'The private key, so the database server can recognise the caller.',
            correct: false,
            explanation:
              'The private key stays with its owner and must be readable only by them. The database server checks signatures with the public key instead.',
          },
          {
            id: 'b',
            label: 'The account password, saved so the script can answer the prompt.',
            correct: false,
            explanation:
              'Password prompts need a person; BatchMode, the setting for scripts, turns them off. A key pair lets the script log in without a prompt.',
          },
          {
            id: 'c',
            label: 'The public key, listed in the account’s authorized_keys file.',
            correct: true,
            explanation:
              'The server lists allowed public keys in ~/.ssh/authorized_keys and checks the login signature with them. The private key stays on the deployment server.',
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
      'Each SSH server has a host key that identifies it, and your client checks the server too. OpenSSH records the host keys you have accepted in ~/.ssh/known_hosts and checks them on every later connection. If a server’s key has changed, ssh warns you and, with its default setting, refuses to connect. A changed key can mean the key was expected to change, or that a device in the middle of the connection is pretending to be the server and offering its own key. Removing the old line from known_hosts does not verify the new key. So you stop, get the expected fingerprint from the administrator by a channel that does not depend on this connection, such as a phone call, and compare it with the one in the warning.',
    workedExample: {
      title: 'A warning on a production server',
      language: 'text',
      code:
        'ssh admin@db.example.com -> warning: host key has changed, connection refused\n' +
        'You:            stop; do not connect, do not remove the old line\n' +
        'Phone call:     the administrator reads out the expected SHA256 fingerprint\n' +
        'Different:      report it to the administrator, do not connect\n' +
        'Same:           install the verified key the way the administrator says',
      takeaway:
        'The warning alone cannot tell you which case you are in; a fingerprint from a separate channel can, and the administrator decides what happens next.',
    },
    checks: [
      {
        id: 'ztt-0-8-r2-host-key-changed-q1',
        prompt: 'While you connect to a production server, ssh warns that the server’s host key has changed. What is the careful response?',
        options: [
          {
            id: 'a',
            label: 'Remove the old line from known_hosts, then connect again.',
            correct: false,
            explanation:
              'Removing the line silences the check without verifying the new key, which could belong to a device pretending to be the server.',
          },
          {
            id: 'b',
            label: 'Connect anyway, since the host name and address are unchanged.',
            correct: false,
            explanation:
              'A device in the middle of the connection can offer its own key while you use the usual name. With its default setting, ssh refuses to connect for that reason.',
          },
          {
            id: 'c',
            label: 'Stop, and compare fingerprints with the administrator by phone.',
            correct: true,
            explanation:
              'A fingerprint obtained by a channel that does not depend on this connection shows whether the new key is genuine. Until the administrator confirms it, you do not connect.',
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
