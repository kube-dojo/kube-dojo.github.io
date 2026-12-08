/**
 * Daily Dojo pack for Philosophy & Design Module 1.3 (Plan Study Scope by Goal), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Every idea, example, correct option and explanation rests on
 * SUPPORTED claims of the accepted module 1.3 claim set whose recorded sources are official; the
 * unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/philosophy-design/module-1.3-what-we-dont-cover/';
const LAB_ID = 'Audit Your Study Materials';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-audit-your-study-materials`;

const SCOPE_SECTION = { anchor: 'plan-scope-by-goal', title: 'Plan Scope by Goal' };
const SNAPSHOT_SECTION = { anchor: 'exam-snapshot', title: 'Exam snapshot' };
const BOOKMARK_SECTION = {
  anchor: 'turn-a-bookmark-into-a-practice-block',
  title: 'Turn a bookmark into a practice block',
};
const LOST_BLOCK_SECTION = { anchor: 'when-work-takes-a-study-block', title: 'When work takes a study block' };

const CKA_OUTLINE = {
  title: 'Linux Foundation: Certified Kubernetes Administrator (CKA)',
  url: 'https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/',
};
const CKAD_OUTLINE = {
  title: 'Linux Foundation: Certified Kubernetes Application Developer (CKAD)',
  url: 'https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/',
};
const CKS_OUTLINE = {
  title: 'Linux Foundation: Certified Kubernetes Security Specialist (CKS)',
  url: 'https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/',
};
const HELM_INSTALL = {
  title: 'Helm documentation: helm install',
  url: 'https://helm.sh/docs/helm/helm_install/',
};
const HELM_CHART_GUIDE = {
  title: 'Helm documentation: Getting Started (chart template guide)',
  url: 'https://helm.sh/docs/chart_template_guide/getting_started/',
};
const KUBEADM_HA = {
  title: 'Kubernetes documentation: Creating Highly Available Clusters with kubeadm',
  url: 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/',
};
const CNI_PROJECT = {
  title: 'Container Network Interface (CNI) project',
  url: 'https://github.com/containernetworking/cni',
};
const DEBUG_SERVICE = {
  title: 'Kubernetes documentation: Debug Services',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'philosophy-1-3-r1-task-not-title',
    number: 1,
    title: 'Read the Task, Not the Title',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You find a course whose title names a tool your exam objective also names, and you wonder whether it deserves one of your practice blocks. The shared tool name does not settle that. A resource earns a practice block when you know what it asks you to do, which objective that task serves, and what result you could check. A course on writing a new Helm chart, a package for Helm to install, uses the same tool as a lab that deploys an existing package, yet it asks you to do different work. So if you have read only the title, the mapping is still uncertain, and the task needs inspecting before you reserve time.',
    workedExample: {
      title: 'A course that shares the tool name',
      language: 'text',
      code:
        'Objective:       Use the Helm package manager to deploy existing packages\n' +
        'Bookmark:        a course with Helm in its title (only its title read)\n' +
        'Inspected task:  write a new chart from scratch\n' +
        'Fit:             same tool, different work from the objective',
      takeaway:
        'The matching tool name did not show the work; inspecting the task showed a course that asks for something other than deploying an existing package.',
    },
    checks: [
      {
        id: 'philosophy-1-3-r1-task-not-title-q1',
        prompt:
          'Your exam objective reads "Use the Helm package manager to deploy existing packages." A bookmarked course has Helm in its title, and you have read only its title. How should the course enter your study plan?',
        options: [
          {
            id: 'a',
            label: 'Reserve a practice block for it, since its title names the tool your objective names.',
            correct: false,
            explanation:
              'A matching tool name is not coverage. A course can use the tool your objective names while asking for different work, such as writing a new chart instead of deploying an existing package.',
          },
          {
            id: 'b',
            label: 'Mark its fit uncertain, since a title does not show what task it sets.',
            correct: true,
            explanation:
              'With only the title read, you do not yet know what the course asks you to do or which objective that serves. Inspecting its task decides whether it earns a practice block.',
          },
          {
            id: 'c',
            label: 'Move it to a separate learning goal, since a title does not show its depth.',
            correct: false,
            explanation:
              'This classifies the course before its task is known. Its exercises might deploy an existing package and ask for a result you can verify, so the fit stays uncertain until the task is inspected.',
          },
        ],
      },
    ],
    parentAnchor: SCOPE_SECTION.anchor,
    parentSectionTitle: SCOPE_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CKA_OUTLINE, CKAD_OUTLINE, CKS_OUTLINE, HELM_CHART_GUIDE, HELM_INSTALL],
  },
  {
    id: 'philosophy-1-3-r1-verb-sets-the-check',
    number: 2,
    title: 'The Action Word Sets the Check',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are matching practice to exam objectives, and two objectives in one outline can ask for very different work. The action word in each one tells you which. The CKA outline asks you to understand extension interfaces such as the Container Network Interface (CNI), which networking plugins use: a task that explains where a CNI plugin fits serves that purpose, while writing a new plugin is a different activity. The same outline asks you to implement and configure a highly available control plane, one built to keep serving when a control-plane machine fails. An implementation calls for a check that tells a working result from a failed one: whether the cluster API stays usable while one control-plane instance is unavailable. A successful response from a healthy single control plane only checks the starting condition.',
    workedExample: {
      title: 'Picking the check for an implement objective',
      language: 'text',
      code:
        'Objective (CKA):  Implement and configure a highly available control plane\n' +
        'Action word:      implement -> a check that tells working from failed\n' +
        'Weak check:       a healthy single control plane answers a request\n' +
        'Useful check:     the cluster API stays usable while one\n' +
        '                  control-plane instance is unavailable',
      takeaway:
        'The weak check passes before a failure is tested, so it shows only the starting condition; the useful check states a failure and tests availability through it.',
    },
    checks: [
      {
        id: 'philosophy-1-3-r1-verb-sets-the-check-q1',
        prompt:
          'Your exam objective reads "Implement and configure a highly available control plane." You are choosing the result your practice block should check. Which result fits that objective?',
        options: [
          {
            id: 'a',
            label: 'An explanation of what the control plane does inside a cluster.',
            correct: false,
            explanation:
              'An explanation suits an objective that asks you to understand something. This objective asks you to implement, so the block needs a check that tells a working result from a failed one.',
          },
          {
            id: 'b',
            label: 'A successful response from a healthy cluster with one control plane.',
            correct: false,
            explanation:
              'A healthy single control plane answering a request shows only the starting condition. No failure is tested, so the response does not show whether the control plane stays available.',
          },
          {
            id: 'c',
            label: 'A usable cluster API while one control-plane instance is unavailable.',
            correct: true,
            explanation:
              'Availability is checked under a stated failure. If the cluster API stays usable while one control-plane instance is unavailable, the check tells a working result from a failed one.',
          },
        ],
      },
    ],
    parentAnchor: SNAPSHOT_SECTION.anchor,
    parentSectionTitle: SNAPSHOT_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CKA_OUTLINE, CKAD_OUTLINE, CKS_OUTLINE, CNI_PROJECT, KUBEADM_HA],
  },
  {
    id: 'philosophy-1-3-r1-existing-package-evidence',
    number: 3,
    title: 'The Result That Shows the Block Worked',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a half-hour block for the objective "Use the Helm package manager to deploy existing packages", and a lab that deploys an existing package and asks you to change a supplied setting. That lab is exam scope. Its evidence is the change in application behavior you expect from the new setting, and how you would check it. Explaining how the setting reaches the workload is supporting context when it helps you diagnose the lab: if the application still behaves as before, it tells you where to inspect the value. Writing a new chart from scratch is a separate learning goal, to revisit when your team needs a chart.',
    workedExample: {
      title: 'Planning the check for a Helm lab',
      language: 'text',
      code:
        'Objective:   Use the Helm package manager to deploy existing packages\n' +
        'Lab task:    deploy an existing package, change a supplied setting\n' +
        'Expected:    the application behaves differently after the change\n' +
        'If it still behaves as before:\n' +
        '             inspect where the setting reaches the workload',
      takeaway:
        'The block is judged by the behavior change you expected, so an application that still behaves as before sends you to the setting’s path instead of counting as a finished block.',
    },
    checks: [
      {
        id: 'philosophy-1-3-r1-existing-package-evidence-q1',
        prompt:
          'Your practice block serves the objective "Use the Helm package manager to deploy existing packages." In it, you deploy an existing package and then change a supplied setting. Which result shows the block reached its goal?',
        options: [
          {
            id: 'a',
            label: 'The application behaves differently, in the way you expected from the setting change.',
            correct: true,
            explanation:
              'Deploying the existing package and changing a supplied setting is the exam-scope task, and the change in application behavior you expected is the result that checks it.',
          },
          {
            id: 'b',
            label: 'The application behaves as it did before, which shows the setting change was safe.',
            correct: false,
            explanation:
              'Unchanged behavior means the change you expected has not shown up. That calls for inspecting where the setting reaches the workload, so the check has not passed yet.',
          },
          {
            id: 'c',
            label: 'Your explanation shows how the supplied setting travels to the workload.',
            correct: false,
            explanation:
              'Explaining the setting’s path is supporting context that helps you diagnose the lab. It does not show that the deployment and the setting change produced the behavior you expected.',
          },
        ],
      },
    ],
    parentAnchor: BOOKMARK_SECTION.anchor,
    parentSectionTitle: BOOKMARK_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CKAD_OUTLINE, HELM_INSTALL, HELM_CHART_GUIDE],
  },
  {
    id: 'philosophy-1-3-r1-work-takes-a-block',
    number: 4,
    title: 'When Work Takes Your Study Block',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your Tuesday evening is set aside for Service troubleshooting practice, and a teammate needs it to write an incident runbook, a written incident procedure, due Wednesday. Work can take a study block; the exam practice then moves instead of disappearing. Tuesday goes to the runbook, and the Service exercise moves into Thursday together with the troubleshooting evidence you expected from it, such as which symptom you would reproduce and which check would tell a bad selection from a bad port. An optional provider architecture talk planned for Thursday goes to a separate list, to revisit when the team expects to change its provider design. If Thursday is lost as well, the exam practice becomes an open gap until the next available block.',
    workedExample: {
      title: 'Revising two evenings',
      language: 'text',
      code:
        'Before:  Tue  Service troubleshooting practice\n' +
        '         Thu  optional provider architecture talk\n' +
        'Change:  incident runbook due Wednesday, written on Tuesday\n' +
        'After:   Tue  incident runbook with a teammate\n' +
        '         Thu  Service troubleshooting, with its expected evidence\n' +
        'Separate list: provider talk, revisit when the provider design changes',
      takeaway:
        'The exam practice kept its expected evidence and moved to the next block, while the optional talk left the calendar with a condition for coming back.',
    },
    checks: [
      {
        id: 'philosophy-1-3-r1-work-takes-a-block-q1',
        prompt:
          'Your Tuesday evening was reserved for Service troubleshooting practice and your Thursday evening for an optional provider architecture talk. A teammate needs Tuesday for an incident runbook due Wednesday, so Tuesday now goes to the runbook. What should happen to Thursday and to the talk?',
        options: [
          {
            id: 'a',
            label: 'Thursday keeps the talk, and the Service practice waits for a later free evening.',
            correct: false,
            explanation:
              'Thursday is still free, so leaving the talk there lets an optional talk displace the exam practice you planned. The talk is the activity that can wait.',
          },
          {
            id: 'b',
            label: 'Thursday takes the Service practice, and the talk moves to a separate list to revisit.',
            correct: true,
            explanation:
              'The Service exercise moves into Thursday with the evidence you expected from it. The talk goes to a separate list with a condition for returning, such as the team planning a change to its provider design.',
          },
          {
            id: 'c',
            label: 'Thursday is split between the Service practice and the talk, half the evening each.',
            correct: false,
            explanation:
              'Splitting the evening shrinks the exercise you moved in order to fit an optional talk. The Service exercise takes the Thursday block, and the talk waits on a separate list.',
          },
        ],
      },
    ],
    parentAnchor: LOST_BLOCK_SECTION.anchor,
    parentSectionTitle: LOST_BLOCK_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DEBUG_SERVICE],
  },
];

export const PHILOSOPHY_STUDY_SCOPE_PACK: DailyPack = {
  id: 'philosophy-study-scope',
  title: 'Study Scope: Matching Practice to Objectives',
  subtitle: 'Check what a resource asks you to do, plan the result that shows it worked, and keep exam practice when work takes a block.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.3: Plan Study Scope by Goal',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
