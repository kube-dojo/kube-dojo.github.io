/**
 * Daily Dojo pack for Zero to Terminal Module 0.7 (What is Networking?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.7 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.7-what-is-networking/';
const LAB_ID = 'Exploring the Network';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-exploring-the-network`;

const SECTION_IP = { anchor: 'ip-addresses-finding-the-right-computer', title: 'IP Addresses: Finding the Right Computer' };
const SECTION_PORTS = {
  anchor: 'ports-choosing-the-right-service-on-that-computer',
  title: 'Ports: Choosing the Right Service on That Computer',
};
const SECTION_DNS = { anchor: 'dns-turning-names-into-addresses', title: 'DNS: Turning Names into Addresses' };
const SECTION_HTTP = { anchor: 'http-responses-and-terminal-evidence', title: 'HTTP Responses and Terminal Evidence' };

const RFC791 = { title: 'RFC 791: Internet Protocol', url: 'https://www.rfc-editor.org/rfc/rfc791.html' };
const RFC1918 = { title: 'RFC 1918: Address Allocation for Private Internets', url: 'https://www.rfc-editor.org/rfc/rfc1918' };
const RFC3022 = { title: 'RFC 3022: Traditional IP Network Address Translator', url: 'https://www.rfc-editor.org/rfc/rfc3022' };
const RFC6335 = { title: 'RFC 6335: Service Name and Port Number Procedures', url: 'https://www.rfc-editor.org/rfc/rfc6335' };
const RFC3986 = { title: 'RFC 3986: URI Generic Syntax', url: 'https://www.rfc-editor.org/rfc/rfc3986.txt' };
const RFC9293 = { title: 'RFC 9293: Transmission Control Protocol', url: 'https://www.rfc-editor.org/rfc/rfc9293' };
const RFC792 = { title: 'RFC 792: Internet Control Message Protocol', url: 'https://www.rfc-editor.org/rfc/rfc792.html' };
const RFC9110 = { title: 'RFC 9110: HTTP Semantics', url: 'https://www.rfc-editor.org/rfc/rfc9110.txt' };
const RFC1034 = { title: 'RFC 1034: Domain Names, Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' };
const RFC9499 = { title: 'RFC 9499: DNS Terminology', url: 'https://www.rfc-editor.org/rfc/rfc9499.html' };
const CONNECT_MAN = { title: 'connect(2) manual page', url: 'https://man7.org/linux/man-pages/man2/connect.2.html' };
const PING_MAN = { title: 'ping(8) manual page', url: 'https://man7.org/linux/man-pages/man8/ping.8.html' };
const CURL_MANUAL = { title: 'curl manual', url: 'https://curl.se/docs/manpage.html' };
const CURL_ERRORS = { title: 'libcurl error codes', url: 'https://curl.se/libcurl/c/libcurl-errors.html' };
const NSLOOKUP_MAN = {
  title: 'Debian manual: nslookup(1)',
  url: 'https://manpages.debian.org/bookworm/bind9-dnsutils/nslookup.1.en.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-7-r2-nat-public-address',
    number: 1,
    title: 'The Address a Website Sees',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'At home your laptop usually has an address such as 192.168.1.42. An IP address identifies a source or destination for packets, but not every address is meant for the whole internet: RFC 1918 reserves private ranges, 192.168.0.0/16, 10.0.0.0/8 and 172.16.0.0/12, that are not routed across the public internet, and another home can use the very same address. Your laptop still reaches websites because of Network Address Translation, NAT: the router rewrites the source address of outgoing traffic, so devices with private IPv4 addresses share the router’s external address. The website sees that external address. Compare like with like, though: a request over IPv6 may show an IPv6 address instead.',
    workedExample: {
      title: 'Ask a website which address it sees',
      language: 'text',
      code:
        '$ hostname -I\n' +
        '192.168.1.42          your laptop: a private address\n' +
        '$ curl -sS https://api64.ipify.org\n' +
        '203.0.113.55          what the website saw: the router’s public address',
      takeaway:
        'The two answers differ because the router replaced the laptop’s private address with its own public one on the way out.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-nat-public-address-q1',
        prompt:
          'Your laptop (192.168.1.42) and your phone (192.168.1.43) use the same home router, which translates outgoing IPv4 traffic. Which address does a website see for each device’s IPv4 request?',
        options: [
          {
            id: 'a',
            label: 'The router’s public address, for both devices.',
            correct: true,
            explanation:
              'The router rewrites the source address of outgoing traffic, so both devices share its external address, and the site reports the address it observes for each request.',
          },
          {
            id: 'b',
            label: '192.168.1.42 for one and 192.168.1.43 for the other.',
            correct: false,
            explanation:
              'Both addresses are in a private range, which is not routed on the public internet. The router replaces them with its external address on the way out.',
          },
          {
            id: 'c',
            label: 'No address, since private addresses cannot reach websites.',
            correct: false,
            explanation:
              'A private address is not routed publicly by itself, but NAT lets devices with private addresses share the router’s external address and reach websites.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_IP.anchor,
    parentSectionTitle: SECTION_IP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC791, RFC1918, RFC3022],
  },
  {
    id: 'ztt-0-7-r2-wrong-port',
    number: 2,
    title: 'Right Address, Wrong Port',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your app cannot reach its database, and the log names an address and a port. Read both before you change anything. An IP address gets traffic to a computer, but a computer runs many programs at once, so the connection also needs a port: a number that tells the receiver which service should get it. That is why you name both together, as address:port: "10.0.5.50:5432" is something a teammate can test, while "10.0.5.50" alone is incomplete. A TCP connection can be accepted, refused or time out. A refusal can mean that no program is listening on that port, or that a device actively rejected the attempt, so it does not tell you which device answered. A machine can also answer on one port while the service you need on another port is unavailable, for example when a device permits the address but rejects that service port. When the port in the attempt differs from the port the service uses, check the port first.',
    workedExample: {
      title: 'Read the log line',
      language: 'text',
      code:
        'Configured:  10.0.5.50:5432   (the database)\n' +
        'Log:         Connection refused to 10.0.5.50 on port 80',
      takeaway:
        'The address matches the configuration, but the attempt used port 80, the usual HTTP port, instead of 5432, so the configured port is the first thing to check.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-wrong-port-q1',
        prompt:
          'On the app server, a browser loads a page from 10.0.9.20:8080, but the app’s connection to its database at 10.0.9.20 on port 5432 is refused. What does this tell you?',
        options: [
          {
            id: 'a',
            label: 'The address is wrong, since the connection was refused.',
            correct: false,
            explanation:
              'The same address served a page on port 8080, so traffic reaches it. An address and a port are separate parts of a destination, and the refusal belongs to port 5432.',
          },
          {
            id: 'b',
            label: 'The machine is reachable; the problem is at port 5432.',
            correct: true,
            explanation:
              'The port selects the service. A refusal on 5432 can mean that no program listens there or that a device rejects connections to that port, so look at port 5432 before touching the address.',
          },
          {
            id: 'c',
            label: 'The database is healthy, since the machine answered.',
            correct: false,
            explanation:
              'A machine can answer on one port while the service you need on another port is unavailable. The page on 8080 says nothing about the database, and port 5432 refused the connection.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PORTS.anchor,
    parentSectionTitle: SECTION_PORTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC791, RFC6335, RFC3986, CONNECT_MAN, RFC9110, RFC792, RFC9293],
  },
  {
    id: 'ztt-0-7-r2-name-failure',
    number: 3,
    title: 'A Name Failure Is Not a Server Failure',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your browser says it cannot find api.example.com, and a teammate suggests restarting the server. First ask whether your computer ever got an address. Before it can connect to a name, it needs an address, and the Domain Name System, DNS, answers "which IP address should I use for this name?" That gives two different kinds of failure. A name failure means the lookup did not produce an address: curl reports "Could not resolve host", or a resolver answers NXDOMAIN: that resolver reports that the name does not exist. Then your computer has no address to connect to, so you have tested the name and the resolver’s answer, not the application server. An address failure comes later, when you have an address and cannot reach the service there. Telling the two apart decides whether you check DNS records or the server.',
    workedExample: {
      title: 'The request that never left',
      language: 'text',
      code:
        'curl -I https://api.example.com/   ->  Could not resolve host\n' +
        'Connection to the server           ->  never attempted\n' +
        'Server up or down?                 ->  not tested',
      takeaway:
        'curl stopped at the name: there was no address to connect to, so this result says nothing about whether the server is up or down.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-name-failure-q1',
        prompt:
          'A DNS lookup for shop.example returns NXDOMAIN, and a teammate wants to restart the shop’s web server. What does the lookup result show?',
        options: [
          {
            id: 'a',
            label: 'The shop’s web server is down, so the restart is the right fix.',
            correct: false,
            explanation:
              'The only answer came from the resolver, and it was about the name. Without an address the web server was never contacted, so its state is untested; check the name and its DNS records.',
          },
          {
            id: 'b',
            label: 'The web server answered that the page it was asked for is missing.',
            correct: false,
            explanation:
              'A page-not-found answer is an HTTP response, which needs a connection to the web server. Here the resolver, a DNS server, answered the lookup, and no address came back to connect to.',
          },
          {
            id: 'c',
            label: 'The resolver reports no such name; the server is untested.',
            correct: true,
            explanation:
              'NXDOMAIN is the resolver’s answer that the queried name does not exist. With no address there was nothing to connect to, so the lookup tested the name, not the web server. Check the name and its DNS records.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DNS.anchor,
    parentSectionTitle: SECTION_DNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC1034, RFC9499, CURL_ERRORS, RFC9110],
  },
  {
    id: 'ztt-0-7-r2-ping-is-not-http',
    number: 4,
    title: 'A Ping Reply Is Not a Working Website',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Users say the website is broken, but ping to its machine gets replies. Before you close the ticket, ask what each check actually tested. nslookup asks a DNS server for a name’s address. ping sends ICMP echo requests and reports the echo replies, which tests only that echo path. curl makes a real HTTP or HTTPS request, and curl -I shows the status code and headers of the response. So a ping reply proves that one kind of probe was answered; it does not prove that a web server is listening or that the application works. A machine can reply to ping and still have no web server on port 80. For a website, the evidence you need is an HTTP response.',
    workedExample: {
      title: 'Two checks, two answers',
      language: 'text',
      code:
        '$ ping -c 4 example.com\n' +
        '64 bytes from 192.0.2.10: icmp_seq=0 ttl=118 time=11.4 ms   (4 replies)\n' +
        '$ curl -I https://example.com/\n' +
        'HTTP/1.1 500 Internal Server Error',
      takeaway:
        'The machine answered every echo probe, yet the web request got a 500, an unexpected server condition, which only curl could reveal.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-ping-is-not-http-q1',
        prompt:
          'A shop’s name resolves to the expected address and ping gets replies, but customers see errors. Which check gives you evidence from an actual web request?',
        options: [
          {
            id: 'a',
            label: 'ping again with more probes, to be sure it is up.',
            correct: false,
            explanation:
              'More echo replies only repeat what you know: the echo path works. A ping reply does not show that a web server answers or that the application works.',
          },
          {
            id: 'b',
            label: 'curl -I on the shop’s URL, to read the HTTP status.',
            correct: true,
            explanation:
              'curl makes a real HTTP request, and -I shows the status code and headers of the response. That is HTTP evidence; the responder may be the web server or something in front of it.',
          },
          {
            id: 'c',
            label: 'nslookup from another resolver, to recheck the address.',
            correct: false,
            explanation:
              'The name already resolves to the expected address. Another DNS lookup tests the name again, not the website; the HTTP response is the next evidence.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_HTTP.anchor,
    parentSectionTitle: SECTION_HTTP.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NSLOOKUP_MAN, PING_MAN, CURL_MANUAL, RFC792, RFC9110],
  },
];

export const ZTT_MODULE_0_7_PACK: DailyPack = {
  id: 'ztt-module-0.7',
  title: 'What Is Networking?',
  subtitle: 'Separate names, addresses, ports and HTTP responses, and pick the check that answers your question.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.7: What is Networking?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
