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
          'Your laptop’s address is 192.168.1.42, and your home router translates outgoing IPv4 traffic. Which address does a website see for your IPv4 request?',
        options: [
          {
            id: 'a',
            label: '192.168.1.42, since that is the address set on your laptop.',
            correct: false,
            explanation:
              'Private addresses are not routed on the public internet. The router rewrote the source address, so the site sees the router’s external address instead.',
          },
          {
            id: 'b',
            label: 'The router’s public address, which replaced 192.168.1.42 on the way out.',
            correct: true,
            explanation:
              'With NAT the router rewrites the source address of outbound traffic, so the external service sees the translated address for that IPv4 request.',
          },
          {
            id: 'c',
            label: 'No address, since a private address cannot reach public websites.',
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
      'An IP address gets traffic to a computer, but a computer runs many programs at once, so the connection also needs a port: a number that tells the receiver which service should get it. That is why you name both together, as address:port. "The database is at 10.0.5.50" is incomplete when the database listens on 5432; "10.0.5.50:5432" is something a teammate can test. A TCP connection can be accepted, refused or time out, and a refusal can mean that no program is listening on that port. A machine can answer on one port and refuse on another, so a refusal on the wrong port says little about the service you meant to reach.',
    workedExample: {
      title: 'Read the log line',
      language: 'text',
      code:
        'Configured:  10.0.5.50:5432   (the database)\n' +
        'Log:         Connection refused to 10.0.5.50 on port 80',
      takeaway:
        'The address matches the database, but the attempt went to port 80, the usual HTTP port, so the configured port is the first thing to check.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-wrong-port-q1',
        prompt:
          'An app should connect to a database at 10.0.5.50:5432, but its log says "Connection refused to 10.0.5.50 on port 80". What is the most likely problem?',
        options: [
          {
            id: 'a',
            label: 'The database machine at 10.0.5.50 has been switched off.',
            correct: false,
            explanation:
              'A refusal means something answered that port, often because nothing listens there. The address is right; the attempt used port 80 instead of 5432.',
          },
          {
            id: 'b',
            label: 'A firewall blocks 10.0.5.50, so that address cannot be reached.',
            correct: false,
            explanation:
              'The log shows the attempt reaching 10.0.5.50 on port 80. An address and a port are separate parts of the destination, and the port is the one that is wrong.',
          },
          {
            id: 'c',
            label: 'The app is set to the wrong port for the database.',
            correct: true,
            explanation:
              'The logged attempt uses the expected address but port 80, the usual HTTP port, while the database is on 5432. Check the connection setting first.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PORTS.anchor,
    parentSectionTitle: SECTION_PORTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RFC791, RFC6335, RFC3986, CONNECT_MAN, RFC792, RFC9293, RFC9110],
  },
  {
    id: 'ztt-0-7-r2-name-failure',
    number: 3,
    title: 'A Name Failure Is Not a Server Failure',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Before your computer can connect to app.example, it needs an address, and the Domain Name System, DNS, answers "which IP address should I use for this name?" That gives two different kinds of failure. A name failure means the lookup did not produce an address: curl reports "Could not resolve host", or a resolver answers NXDOMAIN, meaning the name does not exist. Then no connection was made at all, so you have tested the name, not the server. An address failure comes later, when you have an address and cannot reach the service there. Telling the two apart decides whether you check DNS records or the server.',
    workedExample: {
      title: 'The request that never left',
      language: 'text',
      code:
        'curl -I https://api.example.com/   ->  Could not resolve host\n' +
        'nslookup api.example.com           ->  NXDOMAIN (the name does not exist)\n' +
        'Connection to the server           ->  never attempted',
      takeaway:
        'Both tools stopped at the name: there was no address to connect to, so nothing here says whether the server is up or down.',
    },
    checks: [
      {
        id: 'ztt-0-7-r2-name-failure-q1',
        prompt: 'curl reports "Could not resolve host" for api.example.com. What has failed?',
        options: [
          {
            id: 'a',
            label: 'The server behind api.example.com is down and needs a restart.',
            correct: false,
            explanation:
              'A name error does not show the server is down. No address came back, so no connection to any server was made; check the name and its DNS records.',
          },
          {
            id: 'b',
            label: 'The server answered with an error page for that name.',
            correct: false,
            explanation:
              'An error page is an HTTP response, which needs a connection. Here curl could not turn the name into an address, so nothing answered.',
          },
          {
            id: 'c',
            label: 'Turning the name into an address; no server was reached.',
            correct: true,
            explanation:
              'curl reports this when it fails to resolve the host. The failure is in the name lookup, before any connection to the server.',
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
      'Each terminal check answers a different question. nslookup asks a DNS server for a name’s address. ping sends ICMP echo requests and reports the echo replies, which tests only that echo path. curl makes a real HTTP or HTTPS request, and curl -I shows the status code and headers of the response. So a ping reply proves that one kind of probe was answered; it does not prove that a web server is listening or that the application works. A machine can reply to ping and still have no web server on port 80. For a website, the evidence you need is an HTTP response.',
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
        prompt: 'ping to the web server gets four replies, but users say the site is broken. What does the ping result show?',
        options: [
          {
            id: 'a',
            label: 'That ICMP echo replies came back, not that the website works.',
            correct: true,
            explanation:
              'An echo reply tests the echo path. To learn whether the website works, make an HTTP request with curl -I and read the status.',
          },
          {
            id: 'b',
            label: 'That the website is healthy, so the problem is on the users’ side.',
            correct: false,
            explanation:
              'Treating a ping reply as proof that the application is healthy is the classic mistake. Ping does not test HTTP at all.',
          },
          {
            id: 'c',
            label: 'That the web server is listening on port 443 for HTTPS.',
            correct: false,
            explanation:
              'A machine can reply to network probes while no web server listens on its web port. Only a request to that port tests the service.',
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
