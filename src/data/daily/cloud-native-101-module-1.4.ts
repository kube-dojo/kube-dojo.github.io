/**
 * Daily Dojo pack for Cloud Native 101 Module 1.4 (The Cloud Native Ecosystem), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Cloud Native 101 1.4 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/cloud-native-101/module-1.4-cloud-native-ecosystem/';
const LAB_ID = 'Hands-On Exercise: review a first stack';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-review-a-first-stack`;

const SECTION_MATURITY = {
  anchor: 'find-the-category-then-check-maturity',
  title: 'Find the category, then check maturity',
};
const SECTION_DELIVER = {
  anchor: 'prepare-and-deliver-changes',
  title: 'Prepare and deliver changes',
};
const SECTION_CONNECT = {
  anchor: 'connect-services-and-see-what-they-do',
  title: 'Connect services and see what they do',
};
const SECTION_GUARD = {
  anchor: 'guard-the-workload-and-plan-recovery',
  title: 'Guard the workload and plan recovery',
};
const SECTION_STACK = {
  anchor: 'worked-example-a-first-stack-for-checkout',
  title: 'Worked example: a first stack for checkout',
};

const CNCF_LIFECYCLE = {
  title: 'CNCF: Project lifecycle and process',
  url: 'https://contribute.cncf.io/projects/lifecycle/',
};
const CNCF_LANDSCAPE = {
  title: 'CNCF Landscape repository',
  url: 'https://github.com/cncf/landscape',
};
const CNCF_PROJECTS = {
  title: 'CNCF: Projects',
  url: 'https://www.cncf.io/projects/',
};
const CNCF_FAQ = {
  title: 'CNCF: Frequently asked questions',
  url: 'https://www.cncf.io/about/faq/',
};
const ARGO_AUTO_SYNC = {
  title: 'Argo CD documentation: Automated sync policy',
  url: 'https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/',
};
const PROMETHEUS_OVERVIEW = {
  title: 'Prometheus documentation: Overview',
  url: 'https://prometheus.io/docs/introduction/overview/',
};
const OTEL_METRICS = {
  title: 'OpenTelemetry documentation: Metrics',
  url: 'https://opentelemetry.io/docs/concepts/signals/metrics/',
};
const OTEL_LOGS = {
  title: 'OpenTelemetry documentation: Logs',
  url: 'https://opentelemetry.io/docs/concepts/signals/logs/',
};
const OTEL_TRACES = {
  title: 'OpenTelemetry documentation: Traces',
  url: 'https://opentelemetry.io/docs/concepts/signals/traces/',
};
const TRIVY_IMAGE = {
  title: 'Trivy documentation: Container image',
  url: 'https://raw.githubusercontent.com/aquasecurity/trivy/main/docs/guide/target/container_image.md',
};
const ADMISSION = {
  title: 'Kubernetes documentation: Admission control',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
};
const PERSISTENT_VOLUMES = {
  title: 'Kubernetes documentation: Persistent Volumes',
  url: 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/',
};
const NETWORKING = {
  title: 'Kubernetes documentation: Services, Load Balancing, and Networking',
  url: 'https://kubernetes.io/docs/concepts/services-networking/',
};
const NETWORK_POLICIES = {
  title: 'Kubernetes documentation: Network Policies',
  url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cn101-1-4-r1-map-vs-maturity',
    number: 1,
    title: 'The Map Shows Purpose, Not Maturity',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need a tool that collects metrics, so you open the CNCF Landscape and start from that capability: the map organizes projects and products by purpose. A place on the map is not a maturity label. For a project CNCF hosts, maturity is a lifecycle status, and you read it on the project’s own CNCF entry. Sandbox means early or experimental work. Incubating means a project gaining adoption and working on stability and maturity. Graduated means a mature project with evidence from adopters running it in production. Archived marks an inactive or low-activity project that CNCF no longer supports or recommends. The CNCF project directory lists graduated and incubating projects, so check the Sandbox and Archived lists too before you conclude that a project has no listed status.',
    workedExample: {
      title: 'Two candidates for collecting metrics',
      language: 'text',
      code:
        'Landscape map        candidate-a and candidate-b, both shown for metrics\n' +
        'candidate-a entry    Graduated\n' +
        'candidate-b          not in the project directory\n' +
        '                     -> check the Sandbox and Archived lists next',
      takeaway:
        'The map found both candidates by purpose, but only their CNCF entries and lists show their maturity, and a missing directory entry is not yet an answer.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-map-vs-maturity-q1',
        prompt:
          'You find two metrics candidates next to each other on the CNCF Landscape map. Where do you find out how mature each one is?',
        options: [
          {
            id: 'a',
            label: 'On the map itself, from where each one is placed.',
            correct: false,
            explanation:
              'This treats a Landscape entry as a maturity label. The map groups projects and products by capability; maturity is the status on each project’s CNCF entry.',
          },
          {
            id: 'b',
            label: 'On each project’s own CNCF entry, from its status.',
            correct: true,
            explanation:
              'CNCF assigns a lifecycle status to the projects it hosts, and a project’s own CNCF entry shows which status it currently holds.',
          },
          {
            id: 'c',
            label: 'In the CNCF project directory; if absent, it has no status.',
            correct: false,
            explanation:
              'The directory lists graduated and incubating projects. Sandbox and archived projects are on separate lists, so absence from the directory is not yet an answer.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MATURITY.anchor,
    parentSectionTitle: SECTION_MATURITY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CNCF_LANDSCAPE, CNCF_LIFECYCLE, CNCF_PROJECTS],
  },
  {
    id: 'cn101-1-4-r1-git-desired-state',
    number: 2,
    title: 'Git Holds the Desired State',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Someone changes a workload directly in the cluster, and you want to predict what happens to that change. In a GitOps workflow, Git holds the desired deployment configuration. Argo CD compares that configuration with the live cluster and reports the differences. A sync applies the desired configuration to the cluster. With automatic sync enabled, Argo CD can apply a configuration change that lands in Git without anyone starting a sync. A change made only in the cluster is different: by default it does not trigger an automatic sync. When self-healing is enabled, Argo CD can also sync those live-only changes, which applies the Git configuration over them. So before you blame a tool for a vanished edit, check whether self-healing is on.',
    workedExample: {
      title: 'One live edit, two settings',
      language: 'text',
      code:
        'Git (desired)                         replicas: 3\n' +
        'Live edit in the cluster              replicas: 5\n' +
        'Automatic sync on, self-healing off   difference reported, no automatic sync\n' +
        'Automatic sync on, self-healing on    Argo CD can sync it back to 3',
      takeaway:
        'The same live edit is only reported under one setting and synced back to the Git configuration under the other, so the self-healing setting decides what Argo CD does with it on its own.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-git-desired-state-q1',
        prompt:
          'Argo CD manages a workload with automatic sync enabled and its other sync settings at their defaults. You change the replica count directly in the cluster. What does Argo CD do with your change?',
        options: [
          {
            id: 'a',
            label: 'It reports the difference from Git, without a sync.',
            correct: true,
            explanation:
              'Argo CD compares Git with the live cluster and reports differences. A live-only change does not trigger an automatic sync by default, so nothing applies Git over it on its own.',
          },
          {
            id: 'b',
            label: 'It syncs the Git configuration back at once.',
            correct: false,
            explanation:
              'That needs self-healing, which the default settings leave off. By default, a change made only in the cluster does not trigger an automatic sync.',
          },
          {
            id: 'c',
            label: 'It saves your change to Git as the new desired state.',
            correct: false,
            explanation:
              'The flow runs the other way: Git holds the desired configuration, and a sync applies that configuration to the cluster.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DELIVER.anchor,
    parentSectionTitle: SECTION_DELIVER.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ARGO_AUTO_SYNC],
  },
  {
    id: 'cn101-1-4-r1-pick-the-signal',
    number: 3,
    title: 'Pick the Signal for the Question',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Checkout is slow, and you have three kinds of telemetry. Each answers a different question, so start from the question. A metric records numerical measurements over time, so a request-duration metric shows when durations rose across requests. Prometheus is a project that collects and stores metrics as time series. A log records an event, such as an error message, so it tells you what error the API reported. A distributed trace records the path of a request and the time spent in its operations, so it tells you which service spent the most time on that one request. A trace explains one request well, but it does not show when durations rose across requests.',
    workedExample: {
      title: 'Three questions about slow checkout',
      language: 'text',
      code:
        'When did requests start taking longer?        request-duration metric\n' +
        'What error did the API report?                API error log\n' +
        'Which service was slowest in one request?     distributed trace',
      takeaway:
        'Each question has the one signal that records its answer: a metric shows change across requests, a log shows an event, and a trace shows one request’s path.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-pick-the-signal-q1',
        prompt:
          'Checkout traces point to a slow payment call in one request. Your lead asks when slow checkout first became common. What do you open?',
        options: [
          {
            id: 'a',
            label: 'The trace of that request, with its timings.',
            correct: false,
            explanation:
              'A trace shows the path and timing of one request. It explains where that request spent its time, not when durations rose across requests.',
          },
          {
            id: 'b',
            label: 'The API error log, with its recorded events.',
            correct: false,
            explanation:
              'A log records an event, such as an error message, so it answers what error the API reported. A rise in durations over time is a measurement, which a metric records.',
          },
          {
            id: 'c',
            label: 'A request-duration metric across the period.',
            correct: true,
            explanation:
              'A metric records numerical measurements over time, so request duration shows when durations rose across requests.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CONNECT.anchor,
    parentSectionTitle: SECTION_CONNECT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PROMETHEUS_OVERVIEW, OTEL_METRICS, OTEL_LOGS, OTEL_TRACES],
  },
  {
    id: 'cn101-1-4-r1-security-stage',
    number: 4,
    title: 'Three Controls at Three Points',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A security control acts at one point in a workload’s life, so match the problem to that point. An image scanner such as Trivy checks the built image for known vulnerabilities: a known vulnerable package in a built image is a job for the scanner. Kubernetes admission controls can inspect an API request and reject it before the change is stored: a rule that forbids a workload setting belongs at admission. Runtime detection such as Falco looks for suspicious behavior once a workload is running. Check the scanner result for package vulnerabilities and the admission rules for prohibited workload settings; one does not stand in for the other.',
    workedExample: {
      title: 'Where each control looks',
      language: 'text',
      code:
        'CI builds the image        image scanner: known vulnerable packages?\n' +
        'Workload is submitted      admission: prohibited setting? reject before storing\n' +
        'Workload is running        runtime detection: suspicious behavior?',
      takeaway:
        'Each control sees a different moment: the built image, the API request, or the running workload.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-security-stage-q1',
        prompt:
          'Your security team wants to reject workloads that are submitted with a prohibited setting. Where does that rule act?',
        options: [
          {
            id: 'a',
            label: 'In the image scan that runs in CI.',
            correct: false,
            explanation:
              'This treats an image scan as an admission decision. The scanner checks the built image for known vulnerabilities, not the settings in a workload request.',
          },
          {
            id: 'b',
            label: 'In admission, before the change is stored.',
            correct: true,
            explanation:
              'Admission controls can inspect the API request and reject it before Kubernetes stores the change, which is where a prohibited setting is caught.',
          },
          {
            id: 'c',
            label: 'In runtime detection, while the workload runs.',
            correct: false,
            explanation:
              'Runtime detection looks for suspicious behavior once a workload is running. Rejecting a submission happens earlier, at admission.',
          },
        ],
      },
      {
        id: 'cn101-1-4-r1-security-stage-q2',
        prompt:
          'A package your team ships in its workloads turns out to have a known vulnerability. Which control do you start with to catch it?',
        options: [
          {
            id: 'a',
            label: 'An image scanner checking the built image.',
            correct: true,
            explanation:
              'An image scanner checks the built image for known vulnerabilities, so it is where you start for a known vulnerable package.',
          },
          {
            id: 'b',
            label: 'Admission checking each workload request.',
            correct: false,
            explanation:
              'Admission inspects API requests, for example for prohibited workload settings. Known vulnerable packages in a built image are what the image scanner checks.',
          },
          {
            id: 'c',
            label: 'Runtime detection watching running workloads.',
            correct: false,
            explanation:
              'Runtime detection looks for suspicious behavior in a running workload. For a known vulnerable package in a built image, start with the image scanner.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_GUARD.anchor,
    parentSectionTitle: SECTION_GUARD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [TRIVY_IMAGE, ADMISSION],
  },
  {
    id: 'cn101-1-4-r1-backup-vs-restore',
    number: 5,
    title: 'A Successful Backup Is Not a Restore',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your backup job reports success every night, and someone asks whether recovery is ready. A Kubernetes PersistentVolume provides storage to workloads through a claim, and a backup tool such as Velero can protect Kubernetes resources and supported persistent volume data. A successful backup job is where the recovery check starts, not where it ends. Write a restore check for the data your application needs. Then run a separate restore drill and check an expected record before you mark recovery ready. If you cannot read that record after the restore, recovery is not ready, whatever the backup job reported.',
    workedExample: {
      title: 'From backup report to recovery evidence',
      language: 'text',
      code:
        'Backup job       completed successfully\n' +
        'Restore drill    restore the backup into the test environment\n' +
        'Restore check    read test order 1042, which the backup should contain',
      takeaway:
        'The backup report starts the check; reading the expected record after a restore is what shows that the data comes back.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-backup-vs-restore-q1',
        prompt:
          'Your nightly backup job has reported success for a month. Your lead asks whether recovery is ready to sign off. What do you need first?',
        options: [
          {
            id: 'a',
            label: 'The backup reports, since a month of success is enough.',
            correct: false,
            explanation:
              'A successful job shows the backup ran. Before marking recovery ready, run a separate restore drill and check an expected record.',
          },
          {
            id: 'b',
            label: 'Proof that the backup also covers Kubernetes resources.',
            correct: false,
            explanation:
              'A tool such as Velero can protect resources as well as supported volume data, but that is still the backup side. A restore drill that reads an expected record shows the data comes back.',
          },
          {
            id: 'c',
            label: 'A restore drill in which you read an expected record.',
            correct: true,
            explanation:
              'Recovery is ready when a separate restore drill brings the data back and you can read a record you expect to be there.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_GUARD.anchor,
    parentSectionTitle: SECTION_GUARD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PERSISTENT_VOLUMES],
  },
  {
    id: 'cn101-1-4-r1-policy-on-new-provider',
    number: 6,
    title: 'Reused Rules Need New Evidence',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Kubernetes NetworkPolicy restricts allowed connections to or from selected Pods when the network plugin supports enforcement. The network plugin, which implements the Container Network Interface (CNI), is what connects Pods to the network. So a policy is only as good as the plugin that enforces it. Before relying on one, check that the plugin enforces NetworkPolicy, then test it in a test cluster: one connection that should be allowed and one that should be denied. The same habit helps when you judge portability: list the APIs, configuration files and operating steps that would change if you switched providers.',
    workedExample: {
      title: 'Only the worker may reach the checkout API',
      language: 'text',
      code:
        'Plugin enforces NetworkPolicy?     confirmed\n' +
        'worker -> checkout API             expected: allowed\n' +
        'other Pod -> checkout API          expected: denied',
      takeaway:
        'One allowed and one denied connection show whether the policy is enforced in this cluster, which the policy file alone cannot show.',
    },
    checks: [
      {
        id: 'cn101-1-4-r1-policy-on-new-provider-q1',
        prompt:
          'Your team is moving its workloads to another provider and wants to reuse its NetworkPolicy rules as they are. What evidence do you want before relying on them there?',
        options: [
          {
            id: 'a',
            label: 'Their test results on the old provider’s cluster.',
            correct: false,
            explanation:
              'Enforcement comes from the network plugin. The old results show what the old plugin did, so confirm that the new plugin enforces NetworkPolicy and test there.',
          },
          {
            id: 'b',
            label: 'One allowed and one denied connection in the new test cluster.',
            correct: true,
            explanation:
              'After confirming that the new plugin enforces NetworkPolicy, an allowed and a denied connection show that the rules work where you will rely on them.',
          },
          {
            id: 'c',
            label: 'A service mesh test, since policies cannot limit Pods.',
            correct: false,
            explanation:
              'A NetworkPolicy does restrict connections to or from selected Pods when the plugin supports enforcement. A mesh applies traffic rules or encryption, which is a separate decision.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STACK.anchor,
    parentSectionTitle: SECTION_STACK.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NETWORKING, NETWORK_POLICIES, CNCF_FAQ],
  },
];

export const CLOUD_NATIVE_101_MODULE_1_4_PACK: DailyPack = {
  id: 'cloud-native-101-module-1.4',
  title: 'The Cloud Native Ecosystem',
  subtitle: 'Check maturity, match each problem to the right capability, and prove a stack before you rely on it.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.4: The Cloud Native Ecosystem',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
