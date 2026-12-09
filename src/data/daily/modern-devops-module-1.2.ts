import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/modern-devops/module-1.2-gitops/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;
const ARGO = 'https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide';
const OPEN_GITOPS = 'https://raw.githubusercontent.com/open-gitops/documents/v1.0.0';
const KUBECTL = 'https://kubernetes.io/docs/reference/kubectl/generated';

const ARGO_AUTO_SYNC = { title: 'Argo CD: automated sync policy', url: `${ARGO}/auto_sync.md` };
const ARGO_REPOSITORIES = { title: 'Argo CD: config and source repositories', url: `${ARGO}/best_practices.md` };
const GITOPS_GLOSSARY = { title: 'OpenGitOps: glossary', url: `${OPEN_GITOPS}/GLOSSARY.md` };
const GITOPS_PRINCIPLES = { title: 'OpenGitOps: principles', url: `${OPEN_GITOPS}/PRINCIPLES.md` };
const KUBECTL_APPLY = { title: 'Kubernetes: kubectl apply', url: `${KUBECTL}/kubectl_apply/` };
const KUBECTL_DIFF = { title: 'Kubernetes: kubectl diff', url: `${KUBECTL}/kubectl_diff/` };
const KUBECTL_SCALE = { title: 'Kubernetes: kubectl scale', url: `${KUBECTL}/kubectl_scale/` };
const KUBECTL_DIFF_SOURCE = {
  title: 'Kubernetes source: kubectl diff',
  url: 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go',
};

const units: readonly DailyUnit[] = [
  {
    id: 'md-1-2-r1-separate-commit-access',
    number: 1,
    title: 'Choose Where Manifests Live',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want application developers to publish code and a different group to publish production manifests. If you grant commit access per repository, putting production files in a different directory of the source repository keeps them under the same grant. A manifest repository can have its own set of people with commit access. Your application developers can keep their access to source while you give the production group access to the manifest repository. You still review a proposed production change before it is applied.',
    workedExample: {
      title: 'Two groups publish different changes',
      language: 'text',
      code:
        'Your service developers can commit to the application repository.\n' +
        'Your production group can commit to the manifest repository.\n' +
        'You review a production change from 2 replicas to 3.\n' +
        'The production group publishes the reviewed manifest change in its repository.',
      takeaway:
        'You keep code publication and production configuration publication under different grants. The review still decides whether the change is right for production.',
    },
    checks: [
      {
        id: 'md-1-2-r1-separate-commit-access-q1',
        prompt:
          'Two teams publish source for different services. A production team publishes the manifests for both. You grant commit access per repository and want each team to publish its own changes without taking on the other teams’ write access. Which layout meets that goal?',
        options: [
          {
            id: 'a',
            label: 'One source repository per service and a repository for manifests.',
            correct: true,
            explanation:
              'You can grant each service team access to its source and grant the production team access to the manifest repository as a separate decision.',
          },
          {
            id: 'b',
            label: 'One repository for both services’ source and manifests.',
            correct: false,
            explanation:
              'You would give the teams access to the same repository to publish their changes. That grant covers the service source and manifests together.',
          },
          {
            id: 'c',
            label: 'One repository per service with its source and manifests.',
            correct: false,
            explanation:
              'You separate the two service teams with that layout, but each source grant still reaches the production files for that service.',
          },
        ],
      },
      {
        id: 'md-1-2-r1-separate-commit-access-q2',
        variantOf: 'md-1-2-r1-separate-commit-access-q1',
        prompt:
          'Your team wants production commit access to differ from application-source commit access. Both kinds of files now live in your source repository, where access is granted per repository. Which proposal lets you choose who can publish production files while preserving developers’ source access?',
        options: [
          {
            id: 'a',
            label: 'Move the production files to another folder in the source repository.',
            correct: false,
            explanation:
              'You separate the files by location, but the same repository grant covers both locations. The source writers can still publish the manifests.',
          },
          {
            id: 'b',
            label: 'Move the production files to a repository of their own.',
            correct: true,
            explanation:
              'You can set commit access separately for the manifest repository. The grant that lets developers publish source can stay scoped to the source repository.',
          },
          {
            id: 'c',
            label: 'Keep the production files in place and use a separate delivery job.',
            correct: false,
            explanation:
              'You can separate the job that applies a change from the build. That choice leaves the manifests in the repository where developers still have commit access.',
          },
        ],
      },
    ],
    parentAnchor: 'repository-separation-and-promotion',
    parentSectionTitle: 'Repository Separation and Promotion',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ARGO_REPOSITORIES],
  },
  {
    id: 'md-1-2-r1-hand-off-a-revision',
    number: 2,
    title: 'Hand Off a Deployment Change',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are moving a deployment stage to an Argo CD application with automated sync. Your pipeline can publish a commit to the Git repository containing the manifests. Argo CD can pick up that revision, so the pipeline does not need a direct call to the Argo CD API server for that deployment. In a push workflow, a job that runs kubectl apply submits the manifest to the Kubernetes API. The delivery choice tells you which job needs to call a server and which job needs to publish the desired state.',
    workedExample: {
      title: 'A new count reaches an application',
      language: 'text',
      code:
        'Your Argo CD application follows a Git repository and has automated sync enabled.\n' +
        'Your CI job publishes a commit changing the Deployment manifest from 2 replicas to 3.\n' +
        'Argo CD picks up the new desired state and can sync it. CI made no direct request to Argo CD.',
      takeaway:
        'You gave Argo CD the updated desired state through Git. It can act on that change without a separate request from the job.',
    },
    checks: [
      {
        id: 'md-1-2-r1-hand-off-a-revision-q1',
        prompt:
          'You enable automated sync for an Argo CD application that tracks a Git repository. Your CI job is preparing the next release, which changes a Deployment manifest. Which sequence is needed from CI to hand this revision off to the application?',
        options: [
          {
            id: 'a',
            label: 'It publishes the commit and asks Argo CD to sync.',
            correct: false,
            explanation:
              'You supply the declaration when you publish the commit. The application can sync that revision through its own policy without the additional request.',
          },
          {
            id: 'b',
            label: 'It publishes the commit for Argo CD to pick up.',
            correct: true,
            explanation:
              'You supply the updated declaration where Argo CD reads desired state. The application can sync that revision through its own automated policy.',
          },
          {
            id: 'c',
            label: 'It publishes the commit and applies the manifest.',
            correct: false,
            explanation:
              'You would add a direct write to the cluster with that push workflow. Argo CD can act on the desired state you published without that extra write.',
          },
        ],
      },
      {
        id: 'md-1-2-r1-hand-off-a-revision-q2',
        variantOf: 'md-1-2-r1-hand-off-a-revision-q1',
        prompt:
          'You are reviewing deployment access for a CI job that pushes manifest commits to Git and calls the Argo CD API server. The application now uses automated sync with that repository. Which access does the job need to keep so it can still hand off a new Deployment manifest?',
        options: [
          {
            id: 'a',
            label: 'Keep both the Git write and the direct API call.',
            correct: false,
            explanation:
              'You still need to publish the revision. Automated sync can act on it without the job making the extra request to the server.',
          },
          {
            id: 'b',
            label: 'Keep the direct API call and drop the Git write.',
            correct: false,
            explanation:
              'You would be able to request a sync without supplying the new declaration. The application reads that declaration from its Git source.',
          },
          {
            id: 'c',
            label: 'Keep the Git write and drop the direct API call.',
            correct: true,
            explanation:
              'You use the write access to publish desired state. Argo CD can pick up that version, so your job can give up its direct request to the server.',
          },
        ],
      },
    ],
    parentAnchor: 'tool-snapshot--as-of-2026-12',
    parentSectionTitle: 'Tool Snapshot — as of 2026-12',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ARGO_AUTO_SYNC, GITOPS_PRINCIPLES, KUBECTL_APPLY],
  },
  {
    id: 'md-1-2-r1-retire-a-managed-resource',
    number: 3,
    title: 'When a Manifest Goes Away',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are retiring a Deployment that Argo CD previously applied. The Git revision you want to sync removes its manifest and still defines the rest of the application. By default, automated sync leaves live resources that have disappeared from Git in place. Enabling prune in the automated sync policy lets that sync delete the retired resource. Self-heal addresses a live change to an object whose desired state is still defined. Other objects remain in your revision, so the application has a target after the deletion.',
    workedExample: {
      title: 'One component is retired',
      language: 'text',
      code:
        'Your Git revision defines the storefront and metrics Deployments. Both are live.\n' +
        'You publish a revision with storefront and without metrics.\n' +
        'With default automated sync, the live metrics Deployment stays.\n' +
        'With prune enabled, an automated sync of the new revision can delete metrics and keep storefront.',
      takeaway:
        'Your Git revision identifies what is desired. With prune enabled, the automated sync can delete the resource whose declaration disappeared.',
    },
    checks: [
      {
        id: 'md-1-2-r1-retire-a-managed-resource-q1',
        prompt:
          'You plan to remove the manifest for a Deployment managed by Argo CD. Other resources for the same application stay in the Git revision. Automated sync is enabled with its default options. Which policy makes removal of the old live Deployment part of that automated sync?',
        options: [
          {
            id: 'a',
            label: 'Turn on automatic self-healing.',
            correct: false,
            explanation:
              'You would tell Argo CD to respond to live changes against a Git target. Deleting a resource whose declaration is gone is controlled by automatic prune.',
          },
          {
            id: 'b',
            label: 'Turn on automatic pruning.',
            correct: true,
            explanation:
              'You enable Argo CD to delete a managed resource missing from the new desired state. Other objects remain in the application, so the sync can remove this one.',
          },
          {
            id: 'c',
            label: 'Keep the current automated policy.',
            correct: false,
            explanation:
              'You can sync declarations with this policy, but it leaves the live Deployment when its file is removed. Resource deletion needs the prune setting.',
          },
        ],
      },
      {
        id: 'md-1-2-r1-retire-a-managed-resource-q2',
        variantOf: 'md-1-2-r1-retire-a-managed-resource-q1',
        prompt:
          'You are replacing a managed Deployment called backend with another called api. Your next Git revision defines api and drops the backend manifest. The Argo CD application uses automated sync with default options. Which option lets the sync create api and clean up backend as part of the change?',
        options: [
          {
            id: 'a',
            label: 'Keep the existing automated policy.',
            correct: false,
            explanation:
              'You can get the new Deployment from its declaration, but the default still leaves the old live Deployment when its declaration disappears.',
          },
          {
            id: 'b',
            label: 'Enable self-healing for automated sync.',
            correct: false,
            explanation:
              'You would respond to live edits against the desired state. The old Deployment is absent from the desired state, so automatic prune controls its removal.',
          },
          {
            id: 'c',
            label: 'Enable pruning for automated sync.',
            correct: true,
            explanation:
              'You keep api in the desired state and let the sync delete the now-absent backend resource. Prune handles the removal alongside the new declaration.',
          },
        ],
      },
    ],
    parentAnchor: 'tool-snapshot--as-of-2026-12',
    parentSectionTitle: 'Tool Snapshot — as of 2026-12',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ARGO_AUTO_SYNC],
  },
  {
    id: 'md-1-2-r1-read-a-drift-preview',
    number: 4,
    title: 'Read a Drift Preview',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want to compare a live Deployment against the version described by your file before you change the cluster. With the default diff tool, kubectl diff compares the live object with what applying the file would produce. An exit status of 1 means it found a difference and made no change to the live object. Status 0 means the comparison found no differences. A status greater than 1 means the command failed. You can use those distinct results when you decide whether the file, the live object or the comparison needs attention.',
    workedExample: {
      title: 'The file and live state disagree',
      language: 'text',
      code:
        'Your deployment.yaml declares 2 replicas.\n' +
        'You scale the live Deployment to 5 replicas. The file stays at 2.\n' +
        'kubectl diff -f deployment.yaml compares the values and exits 1.\n' +
        'The live spec still asks for 5 replicas after the comparison.',
      takeaway:
        'You saw what would change before applying anything. Status 1 described the difference between the two states.',
    },
    checks: [
      {
        id: 'md-1-2-r1-read-a-drift-preview-q1',
        prompt:
          'You suspect the live replica count changed after an incident. You run kubectl diff -f deployment.yaml with the default diff tool, and it exits 1. What does the result tell you about the comparison and its effect on the live object?',
        options: [
          {
            id: 'a',
            label: 'It failed to compare the values and left the live object as it was.',
            correct: false,
            explanation:
              'You would see a status above 1 for an error in the command. Here the comparison ran and the nonzero status tells you the two states differed.',
          },
          {
            id: 'b',
            label: 'It found a difference and left the live object as it was.',
            correct: true,
            explanation:
              'You compared the current object against what applying the file would produce. The comparison found a difference and did not update the live object.',
          },
          {
            id: 'c',
            label: 'It found a difference and applied the file to the live object.',
            correct: false,
            explanation:
              'You can see the change that an apply would make. This command reports the comparison without performing that apply.',
          },
        ],
      },
      {
        id: 'md-1-2-r1-read-a-drift-preview-q2',
        variantOf: 'md-1-2-r1-read-a-drift-preview-q1',
        prompt:
          'A job checking a proposed edit runs kubectl diff -f deployment.yaml with the default diff tool. You are categorising the job result for a teammate. It records status 1. Which message accurately describes what the command established?',
        options: [
          {
            id: 'a',
            label: 'The values match and the check left the object unchanged.',
            correct: false,
            explanation:
              'You would get status 0 if the comparison found a match. Status 1 means the job found a difference.',
          },
          {
            id: 'b',
            label: 'The check failed and the comparison is unavailable.',
            correct: false,
            explanation:
              'You have a usable comparison from this status. An error in kubectl or the diff tool would return a status above 1.',
          },
          {
            id: 'c',
            label: 'The values differ and the check left the object unchanged.',
            correct: true,
            explanation:
              'You have a preview of a difference from the live object. The job reports it without making the proposed change.',
          },
        ],
      },
    ],
    parentAnchor: 'task-2-change-the-live-object-preview-and-apply-the-file',
    parentSectionTitle: 'Task 2. Change the live object, preview, and apply the file',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITOPS_GLOSSARY, KUBECTL_DIFF, KUBECTL_DIFF_SOURCE, KUBECTL_SCALE],
  },
];

export const MODERN_DEVOPS_MODULE_1_2_PACK: DailyPack = {
  id: 'modern-devops-module-1.2',
  title: 'GitOps',
  subtitle: 'Practice handing off a manifest revision, separating write access, removing a resource, and reading a drift preview.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.2: GitOps',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
