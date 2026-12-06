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
      'A web server is a program that accepts requests and sends responses; here it is nginx, listening on a port. Follow one request to http://127.0.0.1:8080/index.html. The browser connects to 127.0.0.1, the same machine, on port 8080. Docker forwards that host port to port 80 inside the container, where nginx listens. nginx adds the path /index.html to its document root, the base directory for served files, and sends back an HTTP status and the HTML. The port in the URL selects the host side of the mapping, so a URL with the wrong host port does not reach this nginx.',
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
          'A working local container maps 127.0.0.1:9090 to port 80, but the browser still uses port 8080. What should you change first?',
        options: [
          {
            id: 'a',
            label: 'Use port 80 in the URL, the port nginx listens on.',
            correct: false,
            explanation:
              'Port 80 is the port inside the container. The browser reaches it only through the host side of the mapping, here 9090.',
          },
          {
            id: 'b',
            label: 'Use port 9090 in the URL, the host side of the mapping.',
            correct: true,
            explanation:
              'The port in the URL selects the host-side mapping, and Docker forwards 9090 to port 80 in the container. Test that URL before changing anything else.',
          },
          {
            id: 'c',
            label: 'Edit the HTML file, since the page itself may be broken.',
            correct: false,
            explanation:
              'The request is not reaching nginx at all, so the file is not the problem yet. Fix the URL and test it before editing the file.',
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
      'nginx serves files from its document root, and it reads that directory from its configuration. The two paths in this lesson use different defaults. The official nginx container image serves its default site from /usr/share/nginx/html/. The Ubuntu package site serves from /var/www/html/. Copy your page into the wrong one and nginx keeps serving the old page, so a request can succeed and still show the wrong content. Compare the response body with the file you edited before you count the request as a success.',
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
          'You copied index.html into /var/www/html inside the official nginx container. The request succeeds, but the old default page still appears. What should you check?',
        options: [
          {
            id: 'a',
            label: 'The firewall rules, because the new page is not getting through.',
            correct: false,
            explanation:
              'A page did come back, so the connection works. Old content means nginx served a different file from the one you edited.',
          },
          {
            id: 'b',
            label: 'Nothing on the server; refreshing the browser will show the copy.',
            correct: false,
            explanation:
              'A refresh asks nginx again, and nginx still serves its own document root. The copy went to a directory this image does not serve.',
          },
          {
            id: 'c',
            label: 'The image’s document root, /usr/share/nginx/html/, and copy there.',
            correct: true,
            explanation:
              'The official image serves its default site from /usr/share/nginx/html/; /var/www/html/ is the Ubuntu package default. Copy there, then compare the served body again.',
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
      'Read the symptom before you change anything, because different failures point to different places. If curl reports a connection error such as curl: (7), no HTTP status came back, so start with the URL, the published port and whether the intended process is listening. An HTTP status means a responder answered. An HTTP 404 therefore sends you to the URL path and the document root, not to the firewall. An HTTP 200 is not automatically success either: compare the body with the file you edited.',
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
        prompt: 'A curl request to your page returns HTTP 404. Where should you look first?',
        options: [
          {
            id: 'a',
            label: 'The URL path and nginx’s document root.',
            correct: true,
            explanation:
              'A 404 is an HTTP status, so a responder answered. Check the requested path and the document root before touching firewall rules.',
          },
          {
            id: 'b',
            label: 'The firewall rules for the server’s port.',
            correct: false,
            explanation:
              'A blocked connection gives no HTTP status at all. Getting a 404 means the request reached a server that answered.',
          },
          {
            id: 'c',
            label: 'Whether nginx has stopped running.',
            correct: false,
            explanation:
              'A stopped server cannot answer, and curl then reports a connection error such as curl: (7). A 404 is an answer, so a server is running.',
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
      'On a cloud VM, a request made inside the server and one made from your computer travel different paths, even when they ask for the same file. Suppose the inside request to 127.0.0.1 returns your page while the external request times out. In the VM’s socket list, 127.0.0.1:80 means that socket accepts only IPv4 loopback connections, so a request from outside has no listener it can reach. A public test needs an authorized public endpoint, a listener and access rules that permit your traffic. Permitting port 80 in the provider’s firewall does not change the listener.',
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
          'The VM’s socket list shows only 127.0.0.1:80, and a request inside the VM works. Would permitting TCP 80 in the provider firewall make a request to the public IP work?',
        options: [
          {
            id: 'a',
            label: 'Yes; once TCP 80 is permitted, outside requests reach nginx.',
            correct: false,
            explanation:
              'A rule lets traffic through, but this socket accepts only loopback connections. An outside request still has no listener it can reach.',
          },
          {
            id: 'b',
            label: 'No; the listener accepts loopback connections, so the rule cannot help yet.',
            correct: true,
            explanation:
              'A rule alone does not change the listener. Decide with the owner whether nginx should serve an approved external address, then check the access rules.',
          },
          {
            id: 'c',
            label: 'Yes; the inside test already shows the page works from anywhere.',
            correct: false,
            explanation:
              'The inside request used loopback, on the VM itself. It is evidence about a different path from the external request.',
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
