/**
 * Daily Dojo pack for Modern DevOps Module 1.1 (Infrastructure as Code), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised lesson
 * outcome, in lesson section order; each unit has one original item and one variant that takes the same
 * decision from the same idea sentences in a different situation (Q9). Every idea, example, correct option
 * and explanation rests on SUPPORTED claims of the accepted Infrastructure as Code claim set; the
 * unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/modern-devops/module-1.1-infrastructure-as-code/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_IDEMPOTENT = {
  anchor: 'declarative-imperative-and-idempotent-thinking',
  title: 'Declarative, Imperative, and Idempotent Thinking',
};
const SECTION_DRIFT = {
  anchor: 'state-previews-and-drift',
  title: 'State, previews, and drift',
};
const SECTION_LAYOUT = {
  anchor: 'repository-layout-environments-and-drift-control',
  title: 'Repository Layout, Environments, and Drift Control',
};
const SECTION_KUBERNETES = {
  anchor: 'kubernetes-as-infrastructure-as-code',
  title: 'Kubernetes as Infrastructure as Code',
};

const ANSIBLE_PLAYBOOKS = {
  title: 'Ansible documentation: Ansible playbooks',
  url: 'https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_intro.html',
};
const TERRAFORM_IAC_INTRO = {
  title: 'Terraform tutorial: What is infrastructure as code with Terraform?',
  url: 'https://developer.hashicorp.com/terraform/tutorials/aws-get-started/infrastructure-as-code',
};
const TERRAFORM_PLAN = {
  title: 'Terraform CLI documentation: terraform plan',
  url: 'https://developer.hashicorp.com/terraform/cli/commands/plan',
};
const TERRAFORM_WORKSPACES = {
  title: 'Terraform CLI documentation: workspaces',
  url: 'https://developer.hashicorp.com/terraform/cli/workspaces',
};
const TERRAFORM_MODULES = {
  title: 'Terraform language documentation: creating modules',
  url: 'https://developer.hashicorp.com/terraform/language/modules/develop',
};
const TERRAFORM_DRIFT = {
  title: 'Terraform tutorial: manage resource drift',
  url: 'https://developer.hashicorp.com/terraform/tutorials/state/resource-drift',
};
const K8S_NAMES = {
  title: 'Kubernetes documentation: object names and IDs',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/names/',
};
const K8S_DECLARATIVE_CONFIG = {
  title: 'Kubernetes documentation: declarative management of Kubernetes objects using configuration files',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/',
};
const K8S_CONTROLLER = {
  title: 'Kubernetes documentation: controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};
const K8S_KUBECTL_APPLY = {
  title: 'Kubernetes documentation: kubectl apply',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/',
};
const K8S_KUBECTL_GET = {
  title: 'Kubernetes documentation: kubectl get',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/',
};
const K8S_ROLLOUT_STATUS = {
  title: 'Kubernetes documentation: kubectl rollout status',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/',
};
const K8S_DEPLOYMENT_API = {
  title: 'Kubernetes API reference: Deployment',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'md-1-1-r1-finish-the-interrupted-worker',
    number: 1,
    title: 'Retry an Interrupted Job',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are retrying a job that stopped after it created a worker named preview in production and before it attached the worker’s configuration. An imperative instruction tells the system which actions to take, while a declarative configuration describes the result you want and leaves the tool to work out the actions. Your target state is one configured worker, so you use an operation that can check the settings on that same worker and apply the missing configuration. The worker’s identity belongs to a target environment: a worker in staging cannot satisfy production’s desired state.',
    workedExample: {
      title: 'A retry that starts from the target state',
      language: 'text',
      code:
        'job steps          1. create worker preview   2. attach its configuration\n' +
        'crash              after step 1, in production\n' +
        'target state       one configured worker named preview in production\n' +
        'retry operation    find that worker, check its settings, attach the missing configuration',
      takeaway:
        'The retry works from the target state, so it finishes the worker that production already has instead of starting the job’s steps again.',
    },
    checks: [
      {
        id: 'md-1-1-r1-finish-the-interrupted-worker-q1',
        prompt:
          'A job runs two steps in production: create a new worker named preview, then attach its configuration. Its first step creates a new worker each time it runs. It crashed after the first step, leaving one production worker named preview and no record of attaching its configuration. Staging also has a worker named preview, which has its configuration. You want production to end with that one worker, configured, and no other worker. Which retry gets you there?',
        options: [
          {
            id: 'a',
            label: 'Run both steps again: create a worker named preview, then attach its configuration',
            correct: false,
            explanation:
              'Your job’s first step creates a new worker each time it runs, so running both steps again adds a second production worker, while your target is one configured worker in total.',
          },
          {
            id: 'b',
            label: 'Find production’s preview worker, check its settings and attach the configuration it lacks',
            correct: true,
            explanation:
              'Your target state is one configured worker, and an operation that checks the settings on that same production worker can apply the configuration it still lacks.',
          },
          {
            id: 'c',
            label: 'Point production at staging’s preview worker, which already has its configuration',
            correct: false,
            explanation:
              'A worker’s identity belongs to its target environment, so a worker in staging cannot satisfy the desired state you set for production, even with its configuration attached.',
          },
        ],
      },
      {
        id: 'md-1-1-r1-finish-the-interrupted-worker-q2',
        variantOf: 'md-1-1-r1-finish-the-interrupted-worker-q1',
        prompt:
          'A job in production creates a new worker named preview, then attaches its three settings one at a time; its create step makes a new worker each time it runs. It crashed after attaching two settings, leaving one production worker. Staging also has a worker named preview, which has its three settings. You want production to end with that one worker, with its three settings, and no other worker. Which retry gets you there?',
        options: [
          {
            id: 'a',
            label: 'Point production at staging’s preview worker, which already has its three settings',
            correct: false,
            explanation:
              'A worker’s identity belongs to its target environment, so a worker in staging cannot satisfy the desired state you set for production, even with its three settings attached.',
          },
          {
            id: 'b',
            label: 'Run the steps again: create a worker named preview, then attach its three settings',
            correct: false,
            explanation:
              'Your job’s create step makes a new worker each time it runs, so running the steps again adds a second production worker, while your target is one configured worker in total.',
          },
          {
            id: 'c',
            label: 'Find production’s preview worker, check its settings and add the setting it lacks',
            correct: true,
            explanation:
              'Your target state is one configured worker, and an operation that checks the settings on that same production worker can apply the setting it still lacks.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_IDEMPOTENT.anchor,
    parentSectionTitle: SECTION_IDEMPOTENT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ANSIBLE_PLAYBOOKS, K8S_NAMES, TERRAFORM_IAC_INTRO, TERRAFORM_PLAN, TERRAFORM_WORKSPACES],
  },
  {
    id: 'md-1-1-r1-keep-a-confirmed-live-value',
    number: 2,
    title: 'Decide Which Value a Difference Keeps',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You find a setting whose value in your committed file differs from the live object, and you need to decide which value the next apply should leave in place. You compare the live state, the recorded apply and the reviewed intent before you choose a repair. Evidence that the live value is an intentional change for this target, such as an incident record or a later approved deployment, means you put the live value into the declaration and review it before the next apply. This matters because applying the file again can overwrite a field the file declares.',
    workedExample: {
      title: 'Three records and an incident note',
      language: 'text',
      code:
        'committed file           timeout: 10\n' +
        'latest reviewed deploy   timeout: 10\n' +
        'live object              timeout: 30\n' +
        'incident record          30 approved for this environment, to stay',
      takeaway:
        'The incident record shows that 30 is intended for this environment, and the next apply can overwrite the live value with what the file declares, so 30 belongs in the declaration before that apply.',
    },
    checks: [
      {
        id: 'md-1-1-r1-keep-a-confirmed-live-value-q1',
        prompt:
          'Your committed file sets a timeout to 10, the latest reviewed deployment used 10, and the live object shows 30. An incident record says 30 was an approved emergency change for this environment and should stay. Which plan resolves the difference for the next apply?',
        options: [
          {
            id: 'a',
            label: 'Apply the file as it is, so the live value goes back to 10',
            correct: false,
            explanation:
              'Your incident record shows that 30 is intended for this environment, so returning the live value to 10 undoes a change your team approved to keep.',
          },
          {
            id: 'b',
            label: 'Leave the file at 10 and keep the live value at 30 by hand',
            correct: false,
            explanation:
              'Applying the file again can overwrite a field it declares, so with your file still at 10, the next apply can put 10 back on the live object.',
          },
          {
            id: 'c',
            label: 'Put 30 into the declaration, review it, and then apply the file',
            correct: true,
            explanation:
              'Your incident record shows that 30 is intended for this environment, and the next apply can overwrite the live value with what your file declares, so your file has to declare 30 first.',
          },
        ],
      },
      {
        id: 'md-1-1-r1-keep-a-confirmed-live-value-q2',
        variantOf: 'md-1-1-r1-keep-a-confirmed-live-value-q1',
        prompt:
          'Your committed file sets a ConfigMap’s theme to dark, and the live ConfigMap shows light. The deployment record shows a later approved deployment that confirms light is intended for future deploys in this environment, and the file for the next apply still declares dark. Which plan resolves the difference for the next apply?',
        options: [
          {
            id: 'a',
            label: 'Leave the file at dark and keep the live ConfigMap at light by hand',
            correct: false,
            explanation:
              'Applying the file again can overwrite a field it declares, so with your file still at dark, the next apply can put dark back on the live ConfigMap.',
          },
          {
            id: 'b',
            label: 'Put light into the declaration, review it, and then apply the file',
            correct: true,
            explanation:
              'Your later approved deployment shows that light is intended for this environment, and the next apply can overwrite the live value with what your file declares, so your file has to declare light first.',
          },
          {
            id: 'c',
            label: 'Apply the file as it is, so the live value goes back to dark',
            correct: false,
            explanation:
              'Your later approved deployment shows that light is intended for this environment, so returning the live value to dark undoes a change your team approved to keep.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DRIFT.anchor,
    parentSectionTitle: SECTION_DRIFT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_CONTROLLER, K8S_DECLARATIVE_CONFIG, K8S_KUBECTL_APPLY, K8S_KUBECTL_GET, TERRAFORM_DRIFT],
  },
  {
    id: 'md-1-1-r1-name-the-environment-difference',
    number: 3,
    title: 'Place an Environment Difference',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run the same web service in staging and in production, and the two environments need some different settings. A module packages a resource definition for reuse, and environment inputs let callers use the same definition with different values. So you make the difference a named input and keep the shared definition in one module, and you keep sizing, network exposure and other risk-bearing settings visible as inputs. Separate environment roots make the target explicit. A value you change by hand on a live object stays outside your repository, and the next apply can overwrite it.',
    workedExample: {
      title: 'One module, two environment roots',
      language: 'text',
      code:
        'modules/web-service/        shared definition with a replicas input\n' +
        'environments/staging/       replicas = 1\n' +
        'environments/production/    replicas = 3',
      takeaway:
        'Each environment root sets its own value for the same input, so the replica difference sits in one named place per environment while both use the one shared definition.',
    },
    checks: [
      {
        id: 'md-1-1-r1-name-the-environment-difference-q1',
        prompt:
          'Your repository has one shared module that defines the web service, and a root for each environment with its own state. Staging needs one replica and production needs three. Where do you set the replica count?',
        options: [
          {
            id: 'a',
            label: 'In a copy of the module’s definition in the production root, set to three',
            correct: false,
            explanation:
              'Copying the definition for a scaling difference is a common mistake: you would keep two definitions, while a named input keeps your one shared definition and shows the difference.',
          },
          {
            id: 'b',
            label: 'In a replicas input that each root passes to the shared module',
            correct: true,
            explanation:
              'Environment inputs let callers use the same definition with different values, so each of your roots passes its own count to the one shared module.',
          },
          {
            id: 'c',
            label: 'On production’s live object, raised from one to three by hand',
            correct: false,
            explanation:
              'A count you raise by hand stays on the live object, outside your repository, and the next apply can overwrite it, while a named input keeps the difference in your files.',
          },
        ],
      },
      {
        id: 'md-1-1-r1-name-the-environment-difference-q2',
        variantOf: 'md-1-1-r1-name-the-environment-difference-q1',
        prompt:
          'Your repository has one shared module that defines the web service, and a root for each environment with its own state. Production’s service needs to accept connections from one extra source, and staging’s should not. Where do you set that difference?',
        options: [
          {
            id: 'a',
            label: 'In an environment input that the production root passes to the shared module',
            correct: true,
            explanation:
              'Environment inputs let callers use the same definition with different values, so your production root passes the extra source to the one shared module.',
          },
          {
            id: 'b',
            label: 'On production’s live object, with the extra source added by hand',
            correct: false,
            explanation:
              'A source you add by hand stays on the live object, outside your repository, and the next apply can overwrite it, while an environment input keeps the difference in your files.',
          },
          {
            id: 'c',
            label: 'In a copy of the module’s definition in the production root, with the extra source',
            correct: false,
            explanation:
              'Copying the definition for one environment’s difference leaves you two definitions, while an environment input keeps your one shared definition and shows the difference.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LAYOUT.anchor,
    parentSectionTitle: SECTION_LAYOUT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_DECLARATIVE_CONFIG, TERRAFORM_DRIFT, TERRAFORM_MODULES, TERRAFORM_PLAN, TERRAFORM_WORKSPACES],
  },
  {
    id: 'md-1-1-r1-read-readiness-from-status',
    number: 4,
    title: 'Check a Deployment Change',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You apply a Deployment file, the API accepts it, and you want to know how many of the replicas you asked for are ready. The Deployment’s spec gives the desired replica count, and its status includes a count of ready replicas. Rollout status can report a rollout that is still in progress. Acceptance of the Deployment and readiness are separate checks, so you use the spec for the desired count and the status for the ready count.',
    workedExample: {
      title: 'Spec and status after one apply',
      language: 'text',
      code:
        'apply result          the API accepted the Deployment\n' +
        'spec.replicas         2\n' +
        'status.readyReplicas  1',
      takeaway:
        'The accepted apply and the spec both show the two replicas you asked for, while the status reports that one of them is ready so far.',
    },
    checks: [
      {
        id: 'md-1-1-r1-read-readiness-from-status-q1',
        prompt:
          'You create a new Deployment from a file that sets two replicas, and the API accepts it. Which read reports how many of its replicas are ready?',
        options: [
          {
            id: 'a',
            label: 'The Deployment’s spec, which gives the replica count you asked for',
            correct: false,
            explanation:
              'The spec gives the desired replica count, which is your request, so it shows two whether or not your replicas are ready.',
          },
          {
            id: 'b',
            label: 'The apply command’s result, which shows the API accepted the change',
            correct: false,
            explanation:
              'Acceptance of the Deployment and readiness are separate checks, so your accepted apply does not report how many replicas are ready.',
          },
          {
            id: 'c',
            label: 'The Deployment’s status, which includes a count of the replicas that are ready',
            correct: true,
            explanation:
              'Status includes a count of ready replicas, so it reports how many of the two replicas your spec asks for are ready.',
          },
        ],
      },
      {
        id: 'md-1-1-r1-read-readiness-from-status-q2',
        variantOf: 'md-1-1-r1-read-readiness-from-status-q1',
        prompt:
          'You change an existing Deployment’s file from one replica to two and apply it, and the API accepts the change. Which read reports whether its second replica is ready yet?',
        options: [
          {
            id: 'a',
            label: 'The Deployment’s status, which includes its count of ready replicas',
            correct: true,
            explanation:
              'Status includes a count of ready replicas, so it reports whether both of the replicas your spec asks for are ready.',
          },
          {
            id: 'b',
            label: 'The Deployment’s spec, which gives the replica count you asked for',
            correct: false,
            explanation:
              'The spec gives the desired replica count, which is your request, so it shows two as soon as the change is accepted, whether or not the second replica is ready.',
          },
          {
            id: 'c',
            label: 'The apply command’s result, which shows the API accepted your change',
            correct: false,
            explanation:
              'Acceptance of the Deployment and readiness are separate checks, so your accepted apply does not report whether the second replica is ready.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_KUBERNETES.anchor,
    parentSectionTitle: SECTION_KUBERNETES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_DEPLOYMENT_API, K8S_ROLLOUT_STATUS],
  },
];

export const MODERN_DEVOPS_MODULE_1_1_PACK: DailyPack = {
  id: 'modern-devops-module-1.1',
  title: 'Infrastructure as Code',
  subtitle: 'Practice reasoning about desired state, environments and live objects.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.1: Infrastructure as Code',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
