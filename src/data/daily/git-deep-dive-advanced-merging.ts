/**
 * Daily Dojo pack for Git Deep Dive Module 2 (The Art of the Branch - Advanced Merging), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised lesson
 * outcome, in lesson section order; each unit has one original item and one variant that takes the same
 * decision from the same idea sentences in a different situation (Q9). Every idea, example, correct option
 * and explanation rests on SUPPORTED claims of the accepted Advanced Merging claim set; the unit-to-claim
 * map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-2-advanced-merging/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_FAST_FORWARD = {
  anchor: 'the-fast-forward-merge',
  title: 'The Fast-Forward Merge',
};
const SECTION_MULTI_FILE = {
  anchor: 'conflict-resolution-in-infrastructure-as-code-multi-file-complexity',
  title: 'Conflict Resolution in Infrastructure-as-Code: Multi-File Complexity',
};

const GIT_MERGE = { title: 'Git documentation: git-merge', url: 'https://git-scm.com/docs/git-merge' };
const GIT_MERGE_BASE = { title: 'Git documentation: git-merge-base', url: 'https://git-scm.com/docs/git-merge-base' };
const GIT_CHECKOUT = { title: 'Git documentation: git-checkout', url: 'https://git-scm.com/docs/git-checkout' };
const GIT_LOG = { title: 'Git documentation: git-log', url: 'https://git-scm.com/docs/git-log' };
const GIT_STATUS = { title: 'Git documentation: git-status', url: 'https://git-scm.com/docs/git-status' };
const GIT_LS_FILES = { title: 'Git documentation: git-ls-files', url: 'https://git-scm.com/docs/git-ls-files' };
const GIT_SHOW = { title: 'Git documentation: git-show', url: 'https://git-scm.com/docs/git-show' };
const GIT_REVISIONS = { title: 'Git documentation: gitrevisions', url: 'https://git-scm.com/docs/gitrevisions' };
const GIT_READ_TREE = { title: 'Git documentation: git-read-tree', url: 'https://git-scm.com/docs/git-read-tree' };
const GIT_DIFF = { title: 'Git documentation: git-diff', url: 'https://git-scm.com/docs/git-diff' };
const KUBECONFORM = {
  title: 'kubeconform v0.8.0 README',
  url: 'https://github.com/yannh/kubeconform/blob/v0.8.0/Readme.md',
};
const KUSTOMIZATION_TASK = {
  title: 'Kubernetes documentation: Declarative Management of Kubernetes Objects Using Kustomize',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-2-r1-predict-the-graph-after-a-merge',
    number: 1,
    title: 'Predict the Graph After a Merge',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are about to merge a branch, and you want to predict the history you will get. A fast-forward is possible when your current branch tip is an ancestor of the incoming tip: Git moves your current branch pointer forward to the incoming commit, and no merge commit is created. Git does not copy or rebuild any commits, so afterwards both branch names point at the same commit. A three-way merge happens when the history has diverged, because both branches have advanced since their common ancestor; a clean three-way merge records a merge commit with both tips as parents. git merge --ff-only permits a fast-forward and refuses a divergent history.',
    workedExample: {
      title: 'A merge into a main that has not moved',
      language: 'bash',
      code: 'git checkout main\ngit merge --ff-only feature/add-metadata',
      takeaway:
        'Because main had not moved since feature/add-metadata branched from it, main moves to the tip of feature/add-metadata: the graph gains no fork or merge commit, and both branch names point at the same commit.',
    },
    checks: [
      {
        id: 'gdd-2-r1-predict-the-graph-after-a-merge-q1',
        prompt:
          'You are on main with a clean working tree. Since feature/add-metadata branched from main, feature/add-metadata has gained two commits and main has gained none. You run git merge --ff-only feature/add-metadata. What does Git do?',
        options: [
          {
            id: 'a',
            label: 'It copies the feature commits onto main as new commits',
            correct: false,
            explanation:
              'A fast-forward does not copy or rebuild any commits: your main pointer moves to the existing feature commit, so both branch names end up pointing at the same commit.',
          },
          {
            id: 'b',
            label: 'It moves main to the feature tip with no merge commit',
            correct: true,
            explanation:
              'Your main tip is an ancestor of the feature tip, so a fast-forward is possible, and --ff-only permits it: Git moves your main pointer forward to that commit, and no merge commit is created.',
          },
          {
            id: 'c',
            label: 'It records a merge commit with both branch tips as parents',
            correct: false,
            explanation:
              'Git records a merge commit with both tips as parents for a clean three-way merge, which happens when both branches have advanced; your main has not advanced, so the history has not diverged and --ff-only permits the fast-forward.',
          },
        ],
      },
      {
        id: 'gdd-2-r1-predict-the-graph-after-a-merge-q2',
        variantOf: 'gdd-2-r1-predict-the-graph-after-a-merge-q1',
        prompt:
          'Your automation job keeps your branch deploy in step with your branch release. deploy was created from release and has gained no commits of its own; since then, release has gained three reviewed commits. With a clean working tree on deploy, the job runs git merge --ff-only release. What does Git do?',
        options: [
          {
            id: 'a',
            label: 'It records a merge commit with both branch tips as parents',
            correct: false,
            explanation:
              'Git records a merge commit with both tips as parents for a clean three-way merge, which happens when both branches have advanced; your deploy branch has not advanced, so the history has not diverged and --ff-only permits the fast-forward.',
          },
          {
            id: 'b',
            label: 'It copies the release commits onto deploy as new commits',
            correct: false,
            explanation:
              'A fast-forward does not copy or rebuild any commits: your deploy pointer moves to the existing release commit, so both branch names end up pointing at the same commit.',
          },
          {
            id: 'c',
            label: 'It moves deploy to the release tip with no merge commit',
            correct: true,
            explanation:
              'Your deploy tip is an ancestor of the release tip, so a fast-forward is possible, and --ff-only permits it: Git moves your deploy pointer forward to that commit, and no merge commit is created.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_FAST_FORWARD.anchor,
    parentSectionTitle: SECTION_FAST_FORWARD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CHECKOUT, GIT_LOG, GIT_MERGE, GIT_MERGE_BASE],
  },
  {
    id: 'gdd-2-r1-read-the-index-stages',
    number: 2,
    title: 'Read the Versions Behind a Conflict',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your merge has stopped on a text conflict in deployment.yaml, and you want to see the versions Git is comparing. In a three-way conflict, the index can hold stage 1 (the base), stage 2 (the current side, HEAD) and stage 3 (the incoming side) for a path, and git ls-files -u lists those unmerged entries. For a path with all three stages, git show :1:deployment.yaml prints the base, git show :2:deployment.yaml prints the current side, and git show :3:deployment.yaml prints the incoming side. These are whole-file versions, not isolated conflicting lines. Not every conflict has all three entries: an add/add conflict has no base for that path, and a delete/modify conflict lacks the deleted side.',
    workedExample: {
      title: 'Listing and printing the stages of one file',
      language: 'bash',
      code:
        'git status --short\n' +
        'git ls-files -u -- deployment.yaml\n' +
        'git show :1:deployment.yaml\n' +
        'git show :2:deployment.yaml\n' +
        'git show :3:deployment.yaml',
      takeaway:
        'With stages 1, 2 and 3 listed, the three show commands print the base, the current side and the incoming side as whole files, so comparing each side with the base shows what each branch changed: for example, two replicas in the base, three on the current side and five on the incoming side.',
    },
    checks: [
      {
        id: 'gdd-2-r1-read-the-index-stages-q1',
        prompt:
          'You are on main and run git merge feature/scale. Git stops on a text conflict in deployment.yaml, and git ls-files -u -- deployment.yaml lists stages 1, 2 and 3 for it. Which command prints the version of deployment.yaml that feature/scale brings to the merge?',
        options: [
          {
            id: 'a',
            label: 'git show :1:deployment.yaml',
            correct: false,
            explanation:
              'Stage 1 holds the base, the version your two branches started from, so it shows you neither branch’s change.',
          },
          {
            id: 'b',
            label: 'git show :2:deployment.yaml',
            correct: false,
            explanation:
              'Stage 2 holds the current side, your main version; confusing HEAD with the incoming branch is how you could end up deleting the wrong side.',
          },
          {
            id: 'c',
            label: 'git show :3:deployment.yaml',
            correct: true,
            explanation:
              'Stage 3 holds the incoming side, and feature/scale is the branch you are merging in, so this prints its whole version of the file.',
          },
        ],
      },
      {
        id: 'gdd-2-r1-read-the-index-stages-q2',
        variantOf: 'gdd-2-r1-read-the-index-stages-q1',
        prompt:
          'You are on release and run git merge hotfix. Git stops on a text conflict in deployment.yaml, and git ls-files -u -- deployment.yaml lists stages 1, 2 and 3 for it. The base requests two replicas, release requests three and hotfix requests five. Which command prints the version that requests five replicas?',
        options: [
          {
            id: 'a',
            label: 'git show :3:deployment.yaml',
            correct: true,
            explanation:
              'Stage 3 holds the incoming side, and hotfix is the branch you are merging in, so this prints its version, the one that requests five replicas.',
          },
          {
            id: 'b',
            label: 'git show :1:deployment.yaml',
            correct: false,
            explanation:
              'Stage 1 holds the base, the version your two branches started from, so it prints the two-replica file.',
          },
          {
            id: 'c',
            label: 'git show :2:deployment.yaml',
            correct: false,
            explanation:
              'Stage 2 holds the current side, your release version with three replicas; confusing HEAD with the incoming branch is how you could end up deleting the wrong side.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI_FILE.anchor,
    parentSectionTitle: SECTION_MULTI_FILE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_LS_FILES, GIT_MERGE, GIT_READ_TREE, GIT_SHOW, GIT_STATUS, GIT_REVISIONS],
  },
  {
    id: 'gdd-2-r1-validate-a-two-file-resolution',
    number: 3,
    title: 'Check a Resolution That Spans Two Files',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have resolved a merge that conflicted in two manifests, deployment.yaml and kustomization.yaml, and you want to know whether they still describe a coherent system. Choosing git checkout --ours for a file selects the entire current-side file, which can discard unrelated incoming edits as well as the disputed hunk. Git combines text, and kubectl kustomize renders the resources. Rendering exposes a missing relationship, such as a Deployment that references a Secret the Kustomization no longer generates; a schema check with kubeconform does not, because it validates each object’s shape, not references between objects. Neither check proves that a referenced Secret exists in the target namespace.',
    workedExample: {
      title: 'One file resolved by hand, one taken whole',
      language: 'text',
      code:
        'deployment.yaml      resolved by hand; reads a password from Secret cache-secret\n' +
        'kustomization.yaml   current side taken with git checkout --ours; no cache-secret generator\n' +
        'kubectl kustomize .  renders a Deployment that references a Secret nothing generates\n' +
        'kubeconform          checks each object’s shape, so it does not report the reference',
      takeaway:
        'Taking the current side’s whole kustomization.yaml discarded the incoming side’s Secret generator, and rendering both manifests exposes the missing relationship that the schema check passes over.',
    },
    checks: [
      {
        id: 'gdd-2-r1-validate-a-two-file-resolution-q1',
        prompt:
          'Your merge conflicted in deployment.yaml and kustomization.yaml. You resolved deployment.yaml by hand so that its container reads a password from the Secret cache-secret. Then you ran git checkout --ours kustomization.yaml, and the current side’s file has no generator for cache-secret; no other file generates or defines it. Before you commit, which check exposes that the Deployment references a Secret the Kustomization does not generate?',
        options: [
          {
            id: 'a',
            label: 'Validating each rendered object’s schema with kubeconform',
            correct: false,
            explanation:
              'kubeconform validates each object’s shape, not references between objects, so your Deployment’s reference to a Secret that nothing generates is outside what it checks.',
          },
          {
            id: 'b',
            label: 'Rendering both manifests with kubectl kustomize',
            correct: true,
            explanation:
              'Rendering builds the final objects from both files together, and that exposes the missing relationship: your Deployment references a Secret the Kustomization no longer generates.',
          },
          {
            id: 'c',
            label: 'Looking for leftover conflict markers with git diff --check',
            correct: false,
            explanation:
              'git diff --check reports leftover conflict markers; your files can be free of markers and still leave the Deployment referencing a Secret the Kustomization does not generate.',
          },
        ],
      },
      {
        id: 'gdd-2-r1-validate-a-two-file-resolution-q2',
        variantOf: 'gdd-2-r1-validate-a-two-file-resolution-q1',
        prompt:
          'Your merge conflicted in kustomization.yaml only. You resolved it by keeping the incoming side’s Secret generator, which is named cache-credentials. deployment.yaml merged without a conflict, and its container reads a password from the Secret cache-secret; no other file generates or defines cache-secret. Before you commit, which check exposes that the Deployment references a Secret the Kustomization does not generate?',
        options: [
          {
            id: 'a',
            label: 'Looking for leftover conflict markers with git diff --check',
            correct: false,
            explanation:
              'git diff --check reports leftover conflict markers; your files can be free of markers and still leave the Deployment referencing a Secret the Kustomization does not generate.',
          },
          {
            id: 'b',
            label: 'Validating each rendered object’s schema with kubeconform',
            correct: false,
            explanation:
              'kubeconform validates each object’s shape, not references between objects, so your Deployment’s reference to a Secret that nothing generates is outside what it checks.',
          },
          {
            id: 'c',
            label: 'Rendering both manifests with kubectl kustomize',
            correct: true,
            explanation:
              'Rendering builds the final objects from both files together, and that exposes the missing relationship: here nothing generates the cache-secret Secret your Deployment references.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI_FILE.anchor,
    parentSectionTitle: SECTION_MULTI_FILE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CHECKOUT, GIT_DIFF, GIT_MERGE, KUBECONFORM, KUSTOMIZATION_TASK],
  },
  {
    id: 'gdd-2-r1-audit-a-merge-resolution',
    number: 4,
    title: 'Audit How a Merge Was Settled',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are reviewing a merge commit that someone else resolved, and you want to see how its conflicts were settled. By default, git show on a merge commit uses a dense combined diff. A combined diff lists files modified from all parents, and the dense form also omits hunks where the parents have only two variants and the result picks one of them unchanged, so it is not a complete list of changes. --diff-merges=separate shows the diff against each parent in turn. For a two-parent merge, --remerge-diff re-creates the merge in a temporary tree, which can contain conflict markers, and compares that tree with the recorded result, so it shows how conflicts were resolved and any other changes made in the merge commit.',
    workedExample: {
      title: 'Three views of one merge commit M',
      language: 'text',
      code:
        'git show M                         dense combined diff\n' +
        'git show --diff-merges=separate M  the diff against each parent in turn\n' +
        'git show --remerge-diff M          re-created merge (it can contain markers) against the recorded result',
      takeaway:
        'The remerge diff starts from the merge Git re-creates, which can contain conflict markers, so it shows how conflicts were resolved; the other two views compare the recorded result with the parents.',
    },
    checks: [
      {
        id: 'gdd-2-r1-audit-a-merge-resolution-q1',
        prompt:
          'Merge commit M is a two-parent merge of feature into main. Git stopped on a conflict in one hunk of config.yaml, and the person resolving it kept main’s version of that hunk unchanged. You want to see the conflict Git hit and how it was resolved. Which command shows that?',
        options: [
          {
            id: 'a',
            label: 'git show --remerge-diff M',
            correct: true,
            explanation:
              'The remerge diff re-creates your two-parent merge in a temporary tree, which can contain conflict markers, and compares it with the recorded result, so it shows how the conflict in config.yaml was resolved.',
          },
          {
            id: 'b',
            label: 'git show --diff-merges=separate M',
            correct: false,
            explanation:
              'This shows the diff of M’s result against main and then against feature; it compares the recorded result with each parent and re-creates no merge, so the conflict Git hit is not part of what you see.',
          },
          {
            id: 'c',
            label: 'git show M with no diff option',
            correct: false,
            explanation:
              'By default git show uses a dense combined diff, which omits a hunk where the parents have two variants and the result picks one of them unchanged, as M did with main’s version, so that hunk is left out of what you see.',
          },
        ],
      },
      {
        id: 'gdd-2-r1-audit-a-merge-resolution-q2',
        variantOf: 'gdd-2-r1-audit-a-merge-resolution-q1',
        prompt:
          'A reviewer asks you how a conflict in merge commit M was resolved. M is a two-parent merge of hotfix into release. Git stopped on a conflict in one hunk of values.yaml, and the person resolving it kept hotfix’s version of that hunk unchanged. Which command shows the conflict Git hit and how it was resolved?',
        options: [
          {
            id: 'a',
            label: 'git show M with no diff option',
            correct: false,
            explanation:
              'By default git show uses a dense combined diff, which omits a hunk where the parents have two variants and the result picks one of them unchanged, as M did with hotfix’s version, so that hunk is left out of what you see.',
          },
          {
            id: 'b',
            label: 'git show --remerge-diff M',
            correct: true,
            explanation:
              'The remerge diff re-creates your two-parent merge in a temporary tree, which can contain conflict markers, and compares it with the recorded result, so it shows how the conflict in values.yaml was resolved.',
          },
          {
            id: 'c',
            label: 'git show --diff-merges=separate M',
            correct: false,
            explanation:
              'This shows the diff of M’s result against release and then against hotfix; it compares the recorded result with each parent and re-creates no merge, so the conflict Git hit is not part of what you see.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI_FILE.anchor,
    parentSectionTitle: SECTION_MULTI_FILE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_SHOW],
  },
];

export const GIT_DEEP_DIVE_ADVANCED_MERGING_PACK: DailyPack = {
  id: 'git-deep-dive-advanced-merging',
  title: 'Advanced Merging',
  subtitle: 'Practice reading and checking Git merges and their conflicts.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 2: The Art of the Branch — Advanced Merging',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
