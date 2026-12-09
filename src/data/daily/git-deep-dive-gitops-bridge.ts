/**
 * Daily Dojo pack for Git Deep Dive Module 10 (Bridge to GitOps - The Infrastructure Source), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised lesson
 * outcome, in lesson section order; each unit has one original item and one variant that takes the same
 * decision from the same idea sentences in a different situation (Q9). Every idea, example, correct option
 * and explanation rests on SUPPORTED claims of the accepted Bridge to GitOps claim set; the unit-to-claim
 * map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-10-gitops-bridge/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_REPOSITORY = {
  anchor: 'architecting-the-infrastructure-repository',
  title: 'Architecting the Infrastructure Repository',
};
const SECTION_RELEASE = {
  anchor: 'release-management-and-promotion',
  title: 'Release Management and Promotion',
};
const SECTION_SECURITY = {
  anchor: 'security-and-compliance-in-the-gitops-pipeline',
  title: 'Security and Compliance in the GitOps Pipeline',
};
const SECTION_DRIFT = {
  anchor: 'diagnosing-state-drift-and-reconciliation-failures',
  title: 'Diagnosing State Drift and Reconciliation Failures',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';
const ARGO_CD_SOURCE = 'https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4';

const K8S_KUSTOMIZATION = {
  title: 'Kubernetes documentation: declarative management of Kubernetes objects using Kustomize',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/',
};
const K8S_KUBECTL_PATCH = {
  title: 'Kubernetes documentation: update API objects in place using kubectl patch',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/',
};
const K8S_KUBECTL_KUSTOMIZE = {
  title: 'Kubernetes documentation: kubectl kustomize',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/',
};
const K8S_IMAGES = {
  title: 'Kubernetes documentation: images',
  url: 'https://kubernetes.io/docs/concepts/containers/images/',
};
const ARGO_CD_TRACKING = {
  title: 'Argo CD 3.6.4 documentation: tracking and deployment strategies',
  url: `${ARGO_CD_SOURCE}/docs/user-guide/tracking_strategies.md`,
};
const ARGO_CD_AUTO_SYNC = {
  title: 'Argo CD 3.6.4 documentation: automated sync policy',
  url: `${ARGO_CD_SOURCE}/docs/user-guide/auto_sync.md`,
};
const ARGO_CD_CORE_CONCEPTS = {
  title: 'Argo CD 3.6.4 documentation: core concepts',
  url: `${ARGO_CD_SOURCE}/docs/core_concepts.md`,
};
const ARGO_CD_NOTIFICATION_CATALOG = {
  title: 'Argo CD 3.6.4 documentation: notification catalog',
  url: `${ARGO_CD_SOURCE}/docs/operator-manual/notifications/catalog.md`,
};
const FLUX_KUSTOMIZATION = {
  title: 'Flux kustomize-controller 1.10.2 documentation: Kustomization',
  url: 'https://raw.githubusercontent.com/fluxcd/kustomize-controller/v1.10.2/docs/spec/v1/kustomizations.md',
};
const GIT_TAG = { title: 'Git 2.56.1 documentation: git-tag', url: `${GIT_SOURCE}/Documentation/git-tag.adoc` };
const GIT_SWITCH = { title: 'Git 2.56.1 documentation: git-switch', url: `${GIT_SOURCE}/Documentation/git-switch.adoc` };
const GIT_GLOSSARY = {
  title: 'Git 2.56.1 documentation: gitglossary',
  url: `${GIT_SOURCE}/Documentation/glossary-content.adoc`,
};
const GIT_COMMIT = { title: 'Git 2.56.1 documentation: git-commit', url: `${GIT_SOURCE}/Documentation/git-commit.adoc` };
const GIT_VERIFY_COMMIT = {
  title: 'Git 2.56.1 documentation: git-verify-commit',
  url: `${GIT_SOURCE}/Documentation/git-verify-commit.adoc`,
};
const GIT_CONFIG_GPG = {
  title: 'Git 2.56.1 documentation: gpg configuration',
  url: `${GIT_SOURCE}/Documentation/config/gpg.adoc`,
};
const GITHUB_PROTECTED_BRANCHES = {
  title: 'GitHub Docs: about protected branches',
  url: 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-10-r1-patch-the-one-environment',
    number: 1,
    title: 'Place One Environment’s Difference',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You keep one application’s manifests for several environments, and one environment needs a setting the others do not. In Kustomize, a base is a directory with a kustomization.yaml and a set of resources, and an overlay is a directory with a kustomization.yaml that refers to the base. Overlays let several environments share one base and state only how each differs, so the difference goes into a patch in that environment’s overlay, listed in its kustomization.yaml. A change to the base would reach every overlay that uses it and does not patch the same field, and a copied Deployment would hide the one-line difference among repeated lines.',
    workedExample: {
      title: 'One base and a production patch',
      language: 'text',
      code:
        'base Deployment                  replicas 1, image frontend:v1.2.0\n' +
        'production overlay patch         replicas 3, memory limit 512Mi\n' +
        'rendered production Deployment   replicas 3, memory limit 512Mi, image frontend:v1.2.0',
      takeaway:
        'The rendered production Deployment takes its replica count and memory limit from the overlay’s patch and its image from the base, because the patch does not set the image.',
    },
    checks: [
      {
        id: 'gdd-10-r1-patch-the-one-environment-q1',
        prompt:
          'Your repository keeps the frontend Deployment in a Kustomize base that sets the container’s memory limit, with dev, staging and production overlays that each refer to that base. Staging alone needs a higher memory limit, and none of the overlays sets its own memory limit. Where does the change go?',
        options: [
          {
            id: 'a',
            label: 'In the base Deployment, with its memory limit raised to the new value',
            correct: false,
            explanation:
              'A change to your base reaches every overlay that uses it and does not patch the same field, so dev and production would get the higher limit too.',
          },
          {
            id: 'b',
            label: 'In a new patch in the staging overlay, listed in its kustomization.yaml',
            correct: true,
            explanation:
              'Overlays let your environments share one base and state only how each differs, so staging’s patch sets its own limit while dev and production keep the base’s value.',
          },
          {
            id: 'c',
            label: 'In a full copy of the Deployment in the staging overlay, with the new limit',
            correct: false,
            explanation:
              'A copied Deployment would hide your one-line memory difference among its repeated lines, while a patch in the overlay states only that difference.',
          },
        ],
      },
      {
        id: 'gdd-10-r1-patch-the-one-environment-q2',
        variantOf: 'gdd-10-r1-patch-the-one-environment-q1',
        prompt:
          'Your repository keeps the frontend Deployment in a Kustomize base that sets one replica and the container’s memory limit, with dev, staging and production overlays that each refer to that base. The production overlay has a patch that sets the replica count to three. Production now also needs a higher memory limit, while dev and staging keep their current limit, and none of the overlays sets its own memory limit. Where does the change go?',
        options: [
          {
            id: 'a',
            label: 'In a full Deployment copy that replaces the production overlay’s patch',
            correct: false,
            explanation:
              'A copied Deployment would hide your production differences among its repeated lines, while the overlay’s patch states only those differences.',
          },
          {
            id: 'b',
            label: 'In the base Deployment, with production’s replica patch kept as it is',
            correct: false,
            explanation:
              'A change to your base reaches every overlay that uses it and does not patch the same field, so dev and staging would get the higher limit too.',
          },
          {
            id: 'c',
            label: 'In the patch the production overlay already lists',
            correct: true,
            explanation:
              'Overlays let your environments share one base and state only how each differs, so one production patch can set both the replica count and the memory limit while dev and staging keep the base’s values.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REPOSITORY.anchor,
    parentSectionTitle: SECTION_REPOSITORY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_KUSTOMIZATION, K8S_KUBECTL_PATCH],
  },
  {
    id: 'gdd-10-r1-fix-from-the-deployed-tag',
    number: 2,
    title: 'Release a Fix to Production',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need to ship a fix while production tracks a release tag and main also carries a change that staging has not validated. When an Argo CD application tracks a tag, it uses the manifests at that tag, so production’s desired state changes when its tracked tag changes. A tag on main’s latest commit would release that commit’s whole tree, the unvalidated change included. So you branch from the deployed tag, apply only the fix, tag the result with a new name and point production at that tag. Once a tag has been pushed out, others have already seen it, so a fix gets a new tag name rather than a moved tag.',
    workedExample: {
      title: 'A fix released from the deployed tag',
      language: 'text',
      code:
        'production tracks       v1.5.0\n' +
        'main carries            a Service fix and a database upgrade not validated in staging\n' +
        'fix branch              from v1.5.0, with the Service fix only, tagged v1.5.1\n' +
        'production then tracks  v1.5.1',
      takeaway:
        'The tag v1.5.1 holds the tree of v1.5.0 plus the Service fix, so production’s desired state gains the fix without the database upgrade that main also carries.',
    },
    checks: [
      {
        id: 'gdd-10-r1-fix-from-the-deployed-tag-q1',
        prompt:
          'Production’s Argo CD application tracks the release tag v1.5.0, which your team pushed to the shared repository, where others have already seen it. main now carries a fix to the frontend Service and a database upgrade that staging has not validated; the fix does not depend on the upgrade. Production needs the fix but not the upgrade. How do you release the fix to production?',
        options: [
          {
            id: 'a',
            label: 'Branch from v1.5.0, add the fix, tag it v1.5.1 and have production track it',
            correct: true,
            explanation:
              'Your branch starts from the tree production already runs, so v1.5.1 holds that tree plus the fix, and production’s desired state changes when its tracked tag changes.',
          },
          {
            id: 'b',
            label: 'Tag main’s latest commit as v1.5.1 and have production track that tag',
            correct: false,
            explanation:
              'A tag on main’s latest commit releases that commit’s whole tree, so your production would also get the database upgrade that staging has not validated.',
          },
          {
            id: 'c',
            label: 'Add the fix on a branch from v1.5.0 and move the v1.5.0 tag onto it',
            correct: false,
            explanation:
              'Others have already seen the v1.5.0 your team pushed, and a fix to a pushed tag gets a new tag name rather than moving the tag.',
          },
        ],
      },
      {
        id: 'gdd-10-r1-fix-from-the-deployed-tag-q2',
        variantOf: 'gdd-10-r1-fix-from-the-deployed-tag-q1',
        prompt:
          'Production’s Argo CD application tracks the release tag v2.3.0, which your team pushed and others have already seen; v2.3.0 contains production’s memory limit patch. Since then, main has gained a base Deployment change that staging has not validated. You now need to write a fix to that patch; the fix does not depend on main’s base change, and production needs the fix but not that change. Where do you make the fix, and what does production track?',
        options: [
          {
            id: 'a',
            label: 'On main; production then tracks a v2.3.1 tag on main’s latest commit',
            correct: false,
            explanation:
              'A tag on main’s latest commit releases that commit’s whole tree, so your production would also get the base change that staging has not validated.',
          },
          {
            id: 'b',
            label: 'On a branch from v2.3.0; production keeps v2.3.0, moved onto the fix',
            correct: false,
            explanation:
              'Others have already seen the v2.3.0 your team pushed, and a fix to a pushed tag gets a new tag name rather than moving the tag.',
          },
          {
            id: 'c',
            label: 'On a branch from v2.3.0; production then tracks a new tag, v2.3.1',
            correct: true,
            explanation:
              'Your branch starts from the tree production already runs, so v2.3.1 holds that tree plus the fix, and production’s desired state changes when its tracked tag changes.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RELEASE.anchor,
    parentSectionTitle: SECTION_RELEASE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [ARGO_CD_TRACKING, GIT_SWITCH, GIT_TAG, GIT_GLOSSARY],
  },
  {
    id: 'gdd-10-r1-trust-the-verified-signature',
    number: 3,
    title: 'Tell Who Signed a Commit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are looking at a commit whose author line names a teammate, and you want to know whether a key you trust signed it. The author line of a commit is not proof of identity: git commit --author overrides the commit author. A signed commit or tag carries a signature that git verify-commit or git tag -v checks, and for SSH signatures Git reads the public keys you trust from your allowed signers file. When that file does not trust the key that made the signature, both checks fail. So a valid signature, checked against your allowed signers file, shows that a key you trust signed the commit or tag.',
    workedExample: {
      title: 'An author line and a checked signature',
      language: 'text',
      code:
        'author line            Dana <dana@example.com>\n' +
        'signature              made with an SSH key\n' +
        'allowed signers file   your team’s public keys, Dana’s among them\n' +
        'git verify-commit      succeeds',
      takeaway:
        'The successful check shows that a key from your allowed signers file signed the commit, which the author line does not show by itself, because git commit --author can set it to anyone.',
    },
    checks: [
      {
        id: 'gdd-10-r1-trust-the-verified-signature-q1',
        prompt:
          'After an incident, you are reviewing a commit that changed the production overlay. Its author line names your teammate Dana, and it carries an SSH signature. SSH signatures are verified against your allowed signers file, which lists the public keys you trust, Dana’s among them. Which of these shows that a key you trust signed the commit?',
        options: [
          {
            id: 'a',
            label: 'Dana’s name and email address on the commit’s author line',
            correct: false,
            explanation:
              'The author line is not proof of identity, because git commit --author can set it to anyone, so the name there does not show you which key signed.',
          },
          {
            id: 'b',
            label: 'The SSH signature that the commit carries with it',
            correct: false,
            explanation:
              'git verify-commit fails when your allowed signers file does not trust the key that made a signature, so a signature by itself does not show that the key is one you trust.',
          },
          {
            id: 'c',
            label: 'A passing git verify-commit check on the commit itself',
            correct: true,
            explanation:
              'git verify-commit checks the signature against the public keys your allowed signers file trusts, so a valid signature shows that a key you trust signed the commit.',
          },
        ],
      },
      {
        id: 'gdd-10-r1-trust-the-verified-signature-q2',
        variantOf: 'gdd-10-r1-trust-the-verified-signature-q1',
        prompt:
          'Before production tracks the release tag v1.0.1, you want to know whether a key from your release team signed the tag. The tag carries an SSH signature, and the commit it points to names Ravi from the release team on its author line. SSH signatures are verified against your allowed signers file, which lists the release team’s public keys. Which of these shows that a release-team key signed the tag?',
        options: [
          {
            id: 'a',
            label: 'A passing git tag -v check on the v1.0.1 tag',
            correct: true,
            explanation:
              'git tag -v checks the tag’s signature against the public keys your allowed signers file trusts, here the release team’s keys, so a valid signature shows that one of those keys signed it.',
          },
          {
            id: 'b',
            label: 'Ravi’s name on the tagged commit’s author line',
            correct: false,
            explanation:
              'The author line is not proof of identity, because git commit --author can set it to anyone, so the name on your tagged commit does not show which key signed the tag.',
          },
          {
            id: 'c',
            label: 'The SSH signature that the v1.0.1 tag carries with it',
            correct: false,
            explanation:
              'git tag -v fails when your allowed signers file does not trust the key that made a signature, so a signature by itself does not show that a release-team key made it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SECURITY.anchor,
    parentSectionTitle: SECTION_SECURITY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITHUB_PROTECTED_BRANCHES, GIT_CONFIG_GPG, GIT_COMMIT, GIT_TAG, GIT_VERIFY_COMMIT],
  },
  {
    id: 'gdd-10-r1-start-at-the-tracked-revision',
    number: 4,
    title: 'Diagnose a Stale Live Object',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You merged a change, the Argo CD application uses automated sync, and the live object still shows the old state. The controller applies the desired state from the revision it tracks, so on the path of intent you first confirm which revision it tracks and that the revision contains your change. You then render the overlay at that revision, so a broken path or patch shows up before you read live objects, and read the controller’s own resource, where the Argo CD application records sync status, health and the state of its last sync operation. You compare the live object with the rendered object only after those three steps.',
    workedExample: {
      title: 'The first check on the path of intent',
      language: 'text',
      code:
        'registry                 frontend:v3.0.0 pushed\n' +
        'tracked revision         the latest commit on main\n' +
        'image in that revision   frontend:v2.9.0\n' +
        'first check result       the tracked revision does not name frontend:v3.0.0',
      takeaway:
        'The controller still gets its desired image, frontend:v2.9.0, from the tracked revision, because pushing frontend:v3.0.0 to the registry did not change that revision.',
    },
    checks: [
      {
        id: 'gdd-10-r1-start-at-the-tracked-revision-q1',
        prompt:
          'Your team merged new values for a ConfigMap. The Argo CD application for that environment deploys the environment’s Kustomize overlay, uses automated sync and shows OutOfSync, and the live ConfigMap still has its old values. Following the path of intent, what do you check first?',
        options: [
          {
            id: 'a',
            label: 'The live ConfigMap, compared with the rendered overlay',
            correct: false,
            explanation:
              'The path of intent compares the live object with the rendered object only after the revision, the render and the controller’s own resource, so a broken path or patch shows up before you read live objects.',
          },
          {
            id: 'b',
            label: 'The application’s last sync operation, checked for its state',
            correct: false,
            explanation:
              'The path of intent reads the controller’s own resource, with the state of its last sync operation, as its third step, after you confirm the tracked revision and render the overlay at it.',
          },
          {
            id: 'c',
            label: 'The tracked revision, checked for the ConfigMap edit',
            correct: true,
            explanation:
              'The controller applies the desired state from the revision it tracks, so the first check on the path of intent tells you whether that revision contains your ConfigMap edit.',
          },
        ],
      },
      {
        id: 'gdd-10-r1-start-at-the-tracked-revision-q2',
        variantOf: 'gdd-10-r1-start-at-the-tracked-revision-q1',
        prompt:
          'A developer pushed the image frontend:v3.0.0 to the registry, but production’s Deployment still runs the old image. Production’s Argo CD application deploys the production Kustomize overlay and uses automated sync. Following the path of intent, what do you check first?',
        options: [
          {
            id: 'a',
            label: 'The tracked revision, checked for the new image’s tag',
            correct: true,
            explanation:
              'The controller applies the desired state from the revision it tracks, and a new image in a registry does not change that revision, so the first check tells you whether your tracked revision names it.',
          },
          {
            id: 'b',
            label: 'The live image, compared with the rendered overlay',
            correct: false,
            explanation:
              'The path of intent compares the live object with the rendered object only after the revision, the render and the controller’s own resource, so a broken path or patch shows up before you read live objects.',
          },
          {
            id: 'c',
            label: 'The application’s last sync operation, checked for its state',
            correct: false,
            explanation:
              'The path of intent reads the controller’s own resource, with the state of its last sync operation, as its third step, after you confirm the tracked revision and render the overlay at it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DRIFT.anchor,
    parentSectionTitle: SECTION_DRIFT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      K8S_IMAGES,
      K8S_KUBECTL_KUSTOMIZE,
      K8S_KUSTOMIZATION,
      ARGO_CD_CORE_CONCEPTS,
      ARGO_CD_NOTIFICATION_CATALOG,
      ARGO_CD_AUTO_SYNC,
      ARGO_CD_TRACKING,
      FLUX_KUSTOMIZATION,
    ],
  },
];

export const GIT_DEEP_DIVE_GITOPS_BRIDGE_PACK: DailyPack = {
  id: 'git-deep-dive-gitops-bridge',
  title: 'Bridge to GitOps',
  subtitle: 'Practice reasoning about overlays, release tags, signatures and the path of intent.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 10: Bridge to GitOps — The Infrastructure Source',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
