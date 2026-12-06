import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.11-your-first-server/';
const LAB_ID = 'Make it yours';
const LAB_URL = MODULE_PATH + '#hands-on-exercise-make-it-yours';

const HTTP = { title: 'RFC 9110 HTTP semantics', url: 'https://rfc-editor.org/rfc/rfc9110.txt' };
const NGINX = { title: 'nginx guide to serving static content', url: 'https://nginx.org/en/docs/beginners_guide.html' };
const CURL = { title: 'curl command-line manual', url: 'https://curl.se/docs/manpage.html' };
const CURL_ERRORS = { title: 'curl error codes', url: 'https://curl.se/libcurl/c/libcurl-errors.html' };
const CMP = { title: 'POSIX cmp reference', url: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cmp.html' };
const RESPONSE_EXAMPLE = {
  title: 'MDN example of curl output with response headers',
  url: 'https://developer.mozilla.org/en-US/docs/Web/WebDriver/Reference/Classic/Commands/NewSession#starting_a_new_session',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-11-trace-static-file',
    number: 1,
    title: 'Trace a URL to a Static File',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A web request names a destination and a path. The destination gets the request to a server. The path tells nginx which content to look for. In the lesson’s simple static site, nginx appends the requested path to the configured document root. The root is a directory on the server. Your browser sends a URL path such as /index.html and never needs the full file path on disk.',
    workedExample: {
      title: 'Follow a request through a static site',
      language: 'text',
      code: 'Illustrative nginx site\nConfigured root: /srv/demo\nRequested path:  /index.html\nFile to serve:   /srv/demo/index.html',
      takeaway:
        'Use the root configured for the site you are testing. The same URL path on another site can map to a different file.',
    },
    checks: [
      {
        id: 'ztt-0-11-trace-static-file-q1',
        prompt: 'The site root is /srv/demo. Which file does the example configuration look for when you request /about.html?',
        options: [
          { id: 'a', label: '/srv/demo/about.html', correct: true, explanation: 'Combine the configured root with the requested path.' },
          { id: 'b', label: '/about.html', correct: false, explanation: 'The URL path is interpreted under the site’s configured root.' },
        ],
      },
    ],
    parentAnchor: 'what-a-web-server-does',
    parentSectionTitle: 'What a web server does',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NGINX, HTTP],
  },
  {
    id: 'ztt-0-11-read-the-symptom',
    number: 2,
    title: 'Tell a 404 from a Connection Failure',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A connection failure and a 404 give you different evidence. A 404 is an HTTP response. In this static nginx example it can mean that the requested file is missing, so compare the URL path with the configured document root. A direct connection failure gives you no HTTP response to interpret. Start with the address, the port and whether a process is listening.',
    workedExample: {
      title: 'Compare two observations for the demo',
      language: 'text',
      code: 'Illustrative observations\nMissing file:      HTTP/1.1 404 Not Found\nListener stopped:  curl reports a connection failure',
      takeaway:
        'Record the exact URL and which result you saw. That tells the next person whether to check the file or the connection first.',
    },
    checks: [
      {
        id: 'ztt-0-11-read-the-symptom-q1',
        prompt: 'You reached the demo and received HTTP 404. Which check addresses that symptom first?',
        options: [
          { id: 'a', label: 'Compare the requested path with the configured document root.', correct: true, explanation: 'A responder returned a status, so check the path and the file that should serve it.' },
          { id: 'b', label: 'Treat the result as a refused connection.', correct: false, explanation: 'A refused connection gives no HTTP status. Here you received 404.' },
        ],
      },
    ],
    parentAnchor: 'common-mistakes-read-the-symptom-first',
    parentSectionTitle: 'Common Mistakes: Read the symptom first',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [HTTP, NGINX, CURL_ERRORS],
  },
  {
    id: 'ztt-0-11-compare-served-html',
    number: 3,
    title: 'Verify the Page Behind a 200',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The lab succeeds when the response has the expected status and contains the file you made. A 200 gives you the status. Saving the response body and comparing it with your source file gives you the second piece of evidence. If the bytes differ, check which URL you requested and which file nginx selects. Keep the two observations together in your lab notes.',
    workedExample: {
      title: 'Save the body and compare the two files',
      language: 'bash',
      code: "curl --noproxy 127.0.0.1 --max-time 5 -sS -o served.html -w '%{http_code}\\n' http://127.0.0.1:8080/index.html\ncmp index.html served.html",
      takeaway:
        'Run this from the lab directory with your local site running. Expect 200 from curl and no output from cmp when the files match.',
    },
    checks: [
      {
        id: 'ztt-0-11-compare-served-html-q1',
        prompt: 'Your request prints 200, but cmp reports that the files differ. What can you conclude?',
        options: [
          { id: 'a', label: 'The endpoint responded and the saved body differs from the intended file.', correct: true, explanation: 'You verified the status and found a mismatch in the separate body check.' },
          { id: 'b', label: 'The status proves that nginx served your intended file.', correct: false, explanation: 'The status and the identity of the returned file are separate checks in this lab.' },
        ],
      },
    ],
    parentAnchor: 'option-a-create-start-and-verify',
    parentSectionTitle: 'Option A. Create, start and verify',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CURL, HTTP, CMP],
  },
  {
    id: 'ztt-0-11-read-curl-response',
    number: 4,
    title: 'Read an HTTP Response in curl',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Use curl -i when you want to inspect a response and its body together. For the HTTP/1.1 example, read the status line first. Then read the response headers. A blank line separates those lines from the body. The status shows the result reported by the HTTP responder. The body lets you recognize the page you wrote, which gives you another observation to record beside the status.',
    workedExample: {
      title: 'Find the status, header and body',
      language: 'text',
      code: 'Illustrative output from curl -i\nHTTP/1.1 200 OK\nContent-Type: text/html\n\n<h1>My first server</h1>',
      takeaway:
        'The first line reports HTTP 200. Content-Type is a header. The HTML after the empty line is the body you can compare with your page.',
    },
    checks: [
      {
        id: 'ztt-0-11-read-curl-response-q1',
        prompt: 'Which part of this output shows the text returned for the page?',
        options: [
          { id: 'a', label: 'The <h1> line after the blank line.', correct: true, explanation: 'The HTML is in the response body, which follows the header section.' },
          { id: 'b', label: 'The HTTP/1.1 200 OK line.', correct: false, explanation: 'The first line reports the protocol and status. Read the body to check the page text.' },
        ],
      },
    ],
    parentAnchor: 'option-b-test-both-sides-break-one-file-and-restore-it',
    parentSectionTitle: 'Option B. Test both sides, break one file and restore it',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CURL, RESPONSE_EXAMPLE],
  },
];

export const ZTT_MODULE_0_11_PACK: DailyPack = {
  id: 'ztt-module-0.11',
  title: 'Your First Server',
  subtitle: 'Trace a request, diagnose a failed connection, and verify your served HTML.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.11: Your First Server -- Putting It All Together',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
