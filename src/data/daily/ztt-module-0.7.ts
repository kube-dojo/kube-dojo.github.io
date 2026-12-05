import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.7-what-is-networking/';
const LAB_ID = 'Exploring the Network';
const LAB_URL = MODULE_PATH + '#hands-on-exercise-exploring-the-network';

const URI = { title: 'RFC 3986 URI syntax', url: 'https://rfc-editor.org/rfc/rfc3986.txt' };
const HTTP = { title: 'RFC 9110 HTTP semantics', url: 'https://rfc-editor.org/rfc/rfc9110.txt' };
const DNS = { title: 'RFC 1034 DNS concepts', url: 'https://rfc-editor.org/rfc/rfc1034.txt' };
const NSLOOKUP = {
  title: 'nslookup manual',
  url: 'https://manpages.debian.org/bookworm/bind9-dnsutils/nslookup.1.en.html',
};
const CURL = { title: 'curl command-line manual', url: 'https://curl.se/docs/manpage.html' };
const PING = { title: 'ping manual', url: 'https://man7.org/linux/man-pages/man8/ping.8.html' };
const SERVICE = {
  title: 'Kubernetes Services and port mapping',
  url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
};
const SERVICE_DNS = {
  title: 'Kubernetes DNS for Services and Pods',
  url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-7-service-endpoint',
    number: 1,
    title: 'Choose the Port for a Service',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'An IP address identifies the network endpoint. A destination port helps the receiver deliver traffic to the intended service. An HTTP URL with no explicit port uses port 80. An HTTPS URL with no explicit port uses 443. A connection check should use the address and port the application actually expects, since the same computer can run several services.',
    workedExample: {
      title: 'Compare two requests to the same address',
      language: 'text',
      code: 'http://192.168.1.42/      uses port 80\nhttp://192.168.1.42:8080/  uses port 8080',
      takeaway:
        'The address and scheme match. The explicit port in the second URL changes where the HTTP client tries to connect. Include that port when you report the endpoint.',
    },
    checks: [
      {
        id: 'ztt-0-7-service-endpoint-q1',
        prompt: 'A dashboard moves to port 8080 and a request still uses http://192.168.1.42/. Which URL checks the new endpoint?',
        options: [
          { id: 'a', label: 'http://192.168.1.42:8080/', correct: true, explanation: 'The explicit port selects 8080 while preserving the address and HTTP scheme.' },
          { id: 'b', label: 'http://192.168.1.42/', correct: false, explanation: 'An HTTP URL with no port still selects the default port 80.' },
        ],
      },
    ],
    parentAnchor: 'ports-choosing-the-right-service-on-that-computer',
    parentSectionTitle: 'Ports: Choosing the Right Service on That Computer',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [URI, HTTP],
  },
  {
    id: 'ztt-0-7-dns-answer',
    number: 2,
    title: 'Read a DNS Answer',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A DNS lookup can tell you which address a resolver returns for a name. Keep the resolver and its answer separate when you write down the result. A resolver can keep a cached address until its time-to-live expires. After an address change, two resolvers may return different answers. Compare the answer with the intended destination, then check the application separately.',
    workedExample: {
      title: 'Find the resolver and the destination',
      language: 'text',
      code: '$ nslookup example.com\nServer:  192.168.1.1\nAddress: 192.168.1.1#53\n\nNon-authoritative answer:\nName:    example.com\nAddress: 192.0.2.10\n\n(Illustrative output.)',
      takeaway:
        'The first address names the resolver asked. The address under the name is the answer to compare with the expected destination.',
    },
    checks: [
      {
        id: 'ztt-0-7-dns-answer-q1',
        prompt: 'After a service changes addresses, your laptop still gets the old answer from its resolver. What is the next useful observation?',
        options: [
          { id: 'a', label: 'Record the resolver, answer and time, then compare them with the expected address.', correct: true, explanation: 'A cached DNS record can outlive an address change. These details let someone compare the observations.' },
          { id: 'b', label: 'Record that the application returned the old web page.', correct: false, explanation: 'The lookup produced an address. An HTTP request is a separate observation of the application.' },
        ],
      },
    ],
    parentAnchor: 'dns-turning-names-into-addresses',
    parentSectionTitle: 'DNS: Turning Names into Addresses',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DNS, NSLOOKUP],
  },
  {
    id: 'ztt-0-7-http-status',
    number: 3,
    title: 'Explain an HTTP Status',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Ping sends ICMP echo requests. Use an HTTP request to check for a web response. With curl -I, a server can answer a HEAD request with status and headers. A 404 says the responder found no current representation or is unwilling to disclose one. The responder could be the intended server or an intermediary, so keep the exact URL and observed status in your note.',
    workedExample: {
      title: 'Read two observations about the same name',
      language: 'text',
      code: '$ ping -c 4 example.com\n4 packets transmitted, 0 received\n\n$ curl -I https://example.com/runbook\nHTTP/1.1 404 Not Found\n\n(Illustrative output.)',
      takeaway:
        'No echo replies arrived, and an HTTP responder returned 404 for the runbook URL. Record both observations and check the requested path and expected endpoint.',
    },
    checks: [
      {
        id: 'ztt-0-7-http-status-q1',
        prompt: 'A teammate says the host is down because ping got no replies. Your curl -I request returned 404. What can you report?',
        options: [
          { id: 'a', label: 'An HTTP responder returned 404 for the tested URL.', correct: true, explanation: 'The status is evidence of an HTTP response for that URL. Check the path and endpoint next.' },
          { id: 'b', label: 'The request could not reach any HTTP responder.', correct: false, explanation: 'The response includes an HTTP status. Ping measured the separate echo path.' },
        ],
      },
    ],
    parentAnchor: 'http-responses-and-terminal-evidence',
    parentSectionTitle: 'HTTP Responses and Terminal Evidence',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PING, CURL, HTTP],
  },
  {
    id: 'ztt-0-7-service-trace',
    number: 4,
    title: 'Trace a Kubernetes Service',
    estimatedMinutes: 5,
    reviewMinutes: 1,
    idea:
      'Cluster DNS can resolve a normal Kubernetes Service name to its cluster IP. A client connects to the Service port. The Service can forward traffic to a different target port on selected Pods. Check the name, cluster IP and port mapping before changing them. If you have an HTTP response, use the request logs to help locate the backend and understand what it returned.',
    workedExample: {
      title: 'Follow a request through a Service',
      language: 'text',
      code: 'Hypothetical cluster\nweb.shop.svc.cluster.local resolves to 10.96.0.10\nClient sends HTTP to 10.96.0.10:80\nService maps port 80 to target port 8080\nClient receives HTTP 500',
      takeaway:
        'Port 80 is the client-facing port and 8080 is the target port. Verify the expected mapping, then use request logs to investigate the HTTP 500.',
    },
    checks: [
      {
        id: 'ztt-0-7-service-trace-q1',
        prompt: 'The client uses the Service DNS name. The Service port is 80 and the target port is 8080. Which port does the client use?',
        options: [
          { id: 'a', label: '80, the Service port.', correct: true, explanation: 'The Service accepts client traffic on port 80 and maps it to target port 8080 on the selected Pods.' },
          { id: 'b', label: '8080, the target port.', correct: false, explanation: 'The target port is where the Service forwards traffic. The client addresses the Service port.' },
        ],
      },
    ],
    parentAnchor: 'trace-a-kubernetes-service-request',
    parentSectionTitle: 'Trace a Kubernetes Service request',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SERVICE_DNS, SERVICE, HTTP],
  },
];

export const ZTT_MODULE_0_7_PACK: DailyPack = {
  id: 'ztt-module-0.7',
  title: 'What is Networking?',
  subtitle: 'Read an endpoint, a DNS answer and an HTTP response, then trace a Kubernetes Service.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.7: What is Networking?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
