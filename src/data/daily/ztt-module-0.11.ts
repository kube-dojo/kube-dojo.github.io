/**
 * Daily Dojo pack for Zero to Terminal Module 0.11 (Your First Server), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.11 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.11-your-first-server/';
const LAB_ID = 'Make it yours';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-make-it-yours`;

const SECTION_WEB_SERVER = {
  anchor: 'what-a-web-server-does',
  title: 'What a web server does',
};
const SECTION_CHOOSE = {
  anchor: 'choose-where-to-run-nginx',
  title: 'Choose where to run nginx',
};
const SECTION_SYMPTOMS = {
  anchor: 'common-mistakes-read-the-symptom-first',
  title: 'Common Mistakes: Read the symptom first',
};

const RFC_9110 = { title: 'RFC 9110: HTTP Semantics', url: 'https://www.rfc-editor.org/rfc/rfc9110.html' };
const DOCKER_PORT_PUBLISHING = {
  title: 'Docker documentation: Port publishing and mapping',
  url: 'https://docs.docker.com/engine/network/port-publishing/',
};
const NGINX_BEGINNERS = { title: 'nginx: Beginner’s Guide', url: 'https://nginx.org/en/docs/beginners_guide.html' };
const NGINX_IMAGE = { title: 'Docker Hub: official nginx image', url: 'https://hub.docker.com/_/nginx' };
const CURL_ERRORS = {
  title: 'libcurl error codes',
  url: 'https://curl.se/libcurl/c/libcurl-errors.html',
};
const CONNECT_MAN = { title: 'connect(2) manual page', url: 'https://man7.org/linux/man-pages/man2/connect.2.html' };
const EC2_GET_STARTED = {
  title: 'Amazon EC2: Launch and connect to an instance',
  url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/EC2_GetStarted.html',
};
const IANA_SPECIAL = {
  title: 'IANA IPv4 Special-Purpose Address Registry',
  url: 'https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-11-r2-follow-the-request',
    number: 1,
    title: 'The URL Picks the Host Port',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You start nginx in a container, open the URL from your notes, and the browser cannot connect. A web server is a program that accepts requests and sends responses; here it is nginx, listening on a port. Follow one request to http://127.0.0.1:8080/index.html. The browser connects to 127.0.0.1, the same machine, on port 8080. Docker forwards that host port to port 80 inside the container, where nginx listens. nginx adds the path /index.html to its document root, the base directory for served files, and sends back an HTTP status and the HTML. The port in the URL selects the host side of the mapping, so a URL with the wrong host port does not reach this nginx.',
    workedExample: {
      title: 'Read the mapping before the URL',
      language: 'text',
      code:
        'Published mapping:  127.0.0.1:9090 -> container port 80\n' +
        'Browser URL:        http://127.0.0.1:8080/index.html   (fails)\n' +
        'Fixed URL:          http://127.0.0.1:9090/index.html   (page loads)',
      takeaway:
        'The host side of the mapping is 9090, so only a URL with port 9090 reaches nginx on container port 80.',
    },
    checks: [
      {
        id: 'ztt-0-11-r2-follow-the-request-q1',
        prompt:
          'A browser on your machine requests http://127.0.0.1:8080/menu.html, and Docker forwards host port 8080 to nginx on port 80 in the container. Which part of the request decides which file nginx sends back?',
        options: [
          {
            id: 'a',
            label: 'The port 8080, which Docker forwards to nginx’s port 80.',
            correct: false,
            explanation:
              'The host port and the mapping get the request to nginx on port 80; they do not pick a file. nginx picks the file from the URL path and its document root.',
          },
          {
            id: 'b',
            label: 'The path /menu.html, which nginx adds to its document root.',
            correct: true,
            explanation:
              'For a static page, nginx adds the URL path to its configured document root, the base directory for served files, and sends that file back with an HTTP status.',
          },
          {
            id: 'c',
            label: 'The address 127.0.0.1, which names this same machine.',
            correct: false,
            explanation:
              '127.0.0.1 tells the browser to connect to the same machine. The address and the port get the request to nginx; the path decides which file it serves.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_WEB_SERVER.anchor,
    parentSectionTitle: SECTION_WEB_SERVER.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC_9110, DOCKER_PORT_PUBLISHING, NGINX_BEGINNERS],
  },
  {
    id: 'ztt-0-11-r2-document-root',
    number: 2,
    title: 'Copy the File Where nginx Serves From',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You copy your new page onto the server, request it, and the old default page is still there. nginx serves files from its document root, and it reads that directory from its configuration. The two paths in this lesson use different defaults. The official nginx container image serves its default site from /usr/share/nginx/html/. The Ubuntu package site serves from /var/www/html/. Copy your page into the wrong one and nginx keeps serving the old page, so a request can succeed and still show the wrong content. Compare the response body with the file you edited before you count the request as a success.',
    workedExample: {
      title: 'The right file in the wrong place',
      language: 'text',
      code:
        'Environment:  official nginx container image\n' +
        'You copied:   index.html -> /var/www/html/\n' +
        'Request:      HTTP 200, but the old default page\n' +
        'Served from:  /usr/share/nginx/html/',
      takeaway:
        'The request worked, but nginx served its own document root, which the copy never touched.',
    },
    checks: [
      {
        id: 'ztt-0-11-r2-document-root-q1',
        prompt:
          'On an Ubuntu server running the nginx package’s default site, you copied index.html into /usr/share/nginx/html. The request succeeds, but the old default page appears. What should you do?',
        options: [
          {
            id: 'a',
            label: 'Copy it to /var/www/html/, the package site’s document root.',
            correct: true,
            explanation:
              'The Ubuntu package site serves from /var/www/html/ by default; /usr/share/nginx/html/ is the official container image’s default. Copy there, then compare the served body with your file.',
          },
          {
            id: 'b',
            label: 'Check the firewall, because the new page is not getting through.',
            correct: false,
            explanation:
              'A page did come back, so the request got an answer. Old content means the server sent a different file from the one you edited.',
          },
          {
            id: 'c',
            label: 'Refresh the browser until it shows the copy you made.',
            correct: false,
            explanation:
              'A refresh asks the server again, and it still serves its own document root. The copy went to a directory this site does not serve.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CHOOSE.anchor,
    parentSectionTitle: SECTION_CHOOSE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NGINX_BEGINNERS, NGINX_IMAGE, RFC_9110],
  },
  {
    id: 'ztt-0-11-r2-read-the-404',
    number: 3,
    title: 'A 404 Means Something Answered',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your page does not appear, and you are tempted to change the firewall, the server and the files all at once. Read the symptom first, because different failures point to different places. If curl reports a connection error such as curl: (7), no HTTP status came back; the error does not say which device rejected or missed the connection, so start with the URL, the published port and whether the intended process is listening. An HTTP status means a responder answered. A 404 therefore sends you to the URL path and the document root, not to the firewall. An HTTP 200 is not automatically success either: compare the body with the file you edited.',
    workedExample: {
      title: 'Three results, three places to look',
      language: 'text',
      code:
        'curl: (7) connection refused  -> URL, published port, listening process\n' +
        'HTTP 404                      -> URL path and document root\n' +
        'HTTP 200, unexpected HTML     -> compare the body with your file',
      takeaway:
        'Whether a status came back, and which one, tells you whether to look at the connection or at what the server served.',
    },
    checks: [
      {
        id: 'ztt-0-11-r2-read-the-404-q1',
        prompt:
          'A teammate requests your page with curl, gets HTTP 404, and wants to change the firewall. What does the 404, on its own, tell you?',
        options: [
          {
            id: 'a',
            label: 'The connection was blocked somewhere, so a firewall rule is the fix.',
            correct: false,
            explanation:
              'A client that cannot connect to any responder has no HTTP status to read. A 404 is a status, so the request got an answer; check the path before editing firewall rules.',
          },
          {
            id: 'b',
            label: 'nginx has stopped, so it must be started again first.',
            correct: false,
            explanation:
              'A client that reaches no responder gets a connection error such as curl: (7), not a status. A 404 shows that some responder answered; check the path and document root first.',
          },
          {
            id: 'c',
            label: 'A responder answered, so the path and document root come next.',
            correct: true,
            explanation:
              'A 404 is an HTTP status, so a responder answered. Check the requested path and the document root before touching firewall rules or the server.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SYMPTOMS.anchor,
    parentSectionTitle: SECTION_SYMPTOMS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC_9110, CURL_ERRORS],
  },
  {
    id: 'ztt-0-11-r2-loopback-listener',
    number: 4,
    title: 'Inside Works, Outside Times Out',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Your page loads when you test it inside the cloud VM, but a request from your own computer times out. The two requests travel different paths, even when they ask for the same file. In the VM’s socket list, 127.0.0.1:80 means that socket accepts only IPv4 loopback connections, so a request from outside has no listener it can reach. A public test needs an authorized public endpoint, a listener and access rules that permit your traffic. Permitting port 80 in the provider’s firewall does not change the listener.',
    workedExample: {
      title: 'Two requests, two paths',
      language: 'text',
      code:
        'Inside the VM:   curl http://127.0.0.1/  -> your page\n' +
        'From outside:    the VM’s public IP       -> timeout\n' +
        'Socket list:     127.0.0.1:80             -> loopback only',
      takeaway:
        'The inside request proves nginx serves the page on loopback; it says nothing about the external path, which has no listener to reach.',
    },
    checks: [
      {
        id: 'ztt-0-11-r2-loopback-listener-q1',
        prompt:
          'On a new VM, nginx’s only listening socket for port 80 is 127.0.0.1:80. A teammate plans to permit TCP 80 in the provider firewall so your laptop can load the page through the VM’s public IP. What will the request from your laptop still lack after that change?',
        options: [
          {
            id: 'a',
            label: 'Nothing: permitting port 80 is all that test needs.',
            correct: false,
            explanation:
              'A rule alone does not change the listener. A public test needs an authorized public endpoint, a listener and access rules that permit your traffic, and the listener is the part still missing here.',
          },
          {
            id: 'b',
            label: 'A public address, as 127.0.0.1 is the VM’s public IP.',
            correct: false,
            explanation:
              '127.0.0.1 is the loopback address, which is on the VM itself; your laptop reaches the VM through its public IP. The question is which connections that socket accepts.',
          },
          {
            id: 'c',
            label: 'A listener it can reach: that socket takes loopback only.',
            correct: true,
            explanation:
              '127.0.0.1:80 means the socket accepts only IPv4 loopback connections, so a request from outside has no listener it can reach, whatever the firewall rule permits.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SYMPTOMS.anchor,
    parentSectionTitle: SECTION_SYMPTOMS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONNECT_MAN, EC2_GET_STARTED, IANA_SPECIAL],
  },
];

export const ZTT_MODULE_0_11_PACK: DailyPack = {
  id: 'ztt-module-0.11',
  title: 'Your First Server',
  subtitle: 'Trace a request to nginx and back, and read each failure for where to look next.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.11: Your First Server -- Putting It All Together',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
