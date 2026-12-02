/**
 * Daily Dojo pack: seven units derived from CKA Module 1.3 (Helm - Kubernetes Package Manager),
 * renewed for Kubernetes 1.37 and Helm 4.3 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 * Each unit's sources are the official Helm pages that state its Helm facts.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_3_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.3-helm/';
export const CKA_MODULE_1_3_PARENT_TITLE = 'Module 1.3: Helm - Kubernetes Package Manager';
export const CKA_MODULE_1_3_LAB_ID = 'cka-1.3-helm';
export const CKA_MODULE_1_3_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.3-helm';

const HELM_CHARTS = {
  title: 'Helm Docs: Charts',
  url: 'https://helm.sh/docs/topics/charts/',
};
const HELM_GLOSSARY = {
  title: 'Helm Docs: Glossary',
  url: 'https://helm.sh/docs/glossary/',
};
const HELM_ADVANCED = {
  title: 'Helm Docs: Advanced Techniques',
  url: 'https://helm.sh/docs/topics/advanced/',
};
const HELM_CHANGES_SINCE_V2 = {
  title: 'Helm Docs: Changes Since Helm 2',
  url: 'https://helm.sh/docs/faq/changes_since_helm2/',
};
const HELM_SEARCH_REPO = {
  title: 'Helm Docs: helm search repo',
  url: 'https://helm.sh/docs/helm/helm_search_repo/',
};
const HELM_REGISTRIES = {
  title: 'Helm Docs: OCI-based Registries',
  url: 'https://helm.sh/docs/topics/registries/',
};
const HELM_OVERVIEW = {
  title: 'Helm Docs: Helm 4 Overview',
  url: 'https://helm.sh/docs/overview/',
};
const HELM_VERSION_SKEW = {
  title: 'Helm Docs: Version Support Policy',
  url: 'https://helm.sh/docs/topics/version_skew/',
};
const HELM_VERSION_SKEW_V3 = {
  title: 'Helm Docs: Version Support Policy (Helm 3)',
  url: 'https://helm.sh/docs/v3/topics/version_skew/',
};
const HELM_LIST = {
  title: 'Helm Docs: helm list',
  url: 'https://helm.sh/docs/helm/helm_list/',
};
const HELM_LIST_V3 = {
  title: 'Helm Docs: helm list (Helm 3)',
  url: 'https://helm.sh/docs/v3/helm/helm_list/',
};
const HELM_SHOW_VALUES = {
  title: 'Helm Docs: helm show values',
  url: 'https://helm.sh/docs/helm/helm_show_values/',
};
const HELM_TEMPLATE = {
  title: 'Helm Docs: helm template',
  url: 'https://helm.sh/docs/helm/helm_template/',
};
const HELM_INSTALL = {
  title: 'Helm Docs: helm install',
  url: 'https://helm.sh/docs/helm/helm_install/',
};
const HELM_USING = {
  title: 'Helm Docs: Using Helm',
  url: 'https://helm.sh/docs/intro/using_helm/',
};
const HELM_UPGRADE = {
  title: 'Helm Docs: helm upgrade',
  url: 'https://helm.sh/docs/helm/helm_upgrade/',
};
const HELM_GET_VALUES = {
  title: 'Helm Docs: helm get values',
  url: 'https://helm.sh/docs/helm/helm_get_values/',
};
const HELM_HISTORY = {
  title: 'Helm Docs: helm history',
  url: 'https://helm.sh/docs/helm/helm_history/',
};
const HELM_ROLLBACK = {
  title: 'Helm Docs: helm rollback',
  url: 'https://helm.sh/docs/helm/helm_rollback/',
};
const HELM_UNINSTALL = {
  title: 'Helm Docs: helm uninstall',
  url: 'https://helm.sh/docs/helm/helm_uninstall/',
};
const HELM_RESOURCE_POLICY = {
  title: 'Helm Docs: Resource Policy Keep',
  url: 'https://helm.sh/docs/howto/charts_tips_and_tricks/',
};
const HELM_CRDS = {
  title: 'Helm Docs: Chart CRDs',
  url: 'https://helm.sh/docs/chart_best_practices/custom_resource_definitions/',
};

export const CKA_MODULE_1_3_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-3-chart-release',
    number: 1,
    title: 'Chart, Release, Repository, Values',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A chart is a reusable package of Kubernetes templates, default values and metadata. A release is one named install of a chart in one namespace, with its own revision history. A repository is an HTTP index of packaged charts, or an OCI registry that stores charts as artifacts. Values are the inputs that fit a generic chart to your environment. Helm is a client only: since Helm 3 removed Tiller, it renders the templates on your machine and sends the objects to the API server with your kubeconfig credentials, so RBAC applies to you, not to Helm. It records every revision as a Secret in the release namespace. Two installs of the same chart under different names are two releases with two histories. The CKA curriculum asks you to use Helm to install cluster components, so expect a named repository, a pinned chart version and a target namespace.',
    workedExample: {
      title: 'One chart, two releases',
      language: 'bash',
      code: [
        'helm repo add podinfo https://stefanprodan.github.io/podinfo',
        'helm install web podinfo/podinfo --version 6.17.0 -n apps --create-namespace',
        'helm install admin podinfo/podinfo --version 6.17.0 -n apps',
        'helm list -n apps               # two rows: web and admin',
        'helm history web -n apps        # only the web revisions',
      ].join('\n'),
      takeaway: 'Repository commands act on packages; release commands act on one name in one namespace.',
    },
    checks: [
      {
        id: 'cka-1-3-chart-release-q1',
        prompt: 'A Helm install fails with a forbidden error, but helm template renders the chart cleanly. What do you check?',
        options: [
          {
            id: 'a',
            label: 'Whether Tiller is running in kube-system.',
            correct: false,
            explanation: 'Tiller was removed in Helm 3. There is no Helm server component to check.',
          },
          {
            id: 'b',
            label: 'The RBAC permissions of the identity in your kubeconfig, and the target namespace.',
            correct: true,
            explanation: 'Correct. Helm sends the objects with your credentials, so the API server authorizes you, not Helm.',
          },
        ],
      },
    ],
    parentAnchor: 'part-1-helm-as-release-management-not-just-packaging',
    parentSectionTitle: 'Part 1: Helm as Release Management, Not Just Packaging',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_CHARTS, HELM_GLOSSARY, HELM_ADVANCED, HELM_CHANGES_SINCE_V2, HELM_REGISTRIES],
  },
  {
    id: 'cka-1-3-helm-versions',
    number: 2,
    title: 'Helm 4 or Helm 3? Check Before You Type',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'As of 2026-11, Helm 4.3 is current and Helm 3.22 is in the Helm 3 line; both list Kubernetes 1.37 to 1.34 in their skew tables. The Linux Foundation exam pages state the Kubernetes version but not a Helm version, so run helm version first. The differences that bite: in Helm 4 a plain helm list shows releases in every status and there is no --all flag, while Helm 3 shows only deployed and failed releases unless you add --all. Helm 4 renames --atomic to --rollback-on-failure and --force to --force-replace; the old names still work with a deprecation warning. Pass an explicit value to --dry-run: --dry-run=client or --dry-run=server (the flag takes none, client or server). Helm 4 sends new releases with server-side apply, and --wait alone selects the watcher strategy.',
    workedExample: {
      title: 'Forms that work on both lines',
      language: 'bash',
      code: [
        "helm version --template '{{.Version}}'    # v4.3.x or v3.22.x",
        'helm list -n apps --failed               # a status filter instead of --all',
        'helm install web podinfo/podinfo --version 6.17.0 -n apps --dry-run=client',
      ].join('\n'),
      takeaway: 'Check the major version first, then use explicit forms such as --dry-run=client and list status filters.',
    },
    checks: [
      {
        id: 'cka-1-3-helm-versions-q1',
        prompt: 'helm list --all -n apps fails with "Error: unknown flag: --all". What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The terminal runs Helm 4, where a plain helm list already shows every status.',
            correct: true,
            explanation: 'Correct. Helm 4 removed --all from helm list; use helm list -n apps, or a filter such as --pending.',
          },
          {
            id: 'b',
            label: 'The namespace apps does not exist, so Helm rejects its flags.',
            correct: false,
            explanation: 'An unknown flag is a parse error that happens before Helm looks at any namespace.',
          },
        ],
      },
    ],
    parentAnchor: 'which-helm-you-are-running',
    parentSectionTitle: 'Which Helm You Are Running',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_OVERVIEW, HELM_LIST, HELM_LIST_V3, HELM_VERSION_SKEW, HELM_VERSION_SKEW_V3, HELM_INSTALL],
  },
  {
    id: 'cka-1-3-inspect-render',
    number: 3,
    title: 'Inspect and Render Before You Install',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Treat the chart as local documentation. helm search repo <chart> --versions prints a long listing with each chart version on its own line. helm show values prints every configurable key, and --jsonpath prints one branch, which is how you find the exact key for a Service type or node port without the web. helm template renders the manifests on your machine without touching the cluster; add --skip-tests to drop test hook Pods that only helm test would create. helm install --dry-run=client simulates the install client-side only without cluster connections and prints the generated manifests; --dry-run=server simulates it on the server without persisting changes. Pin what you install: --version for a repository chart, and an oci:// reference with a digest (@sha256:...) when pinning an OCI chart.',
    workedExample: {
      title: 'Find the keys, then prove the override landed',
      language: 'bash',
      code: [
        "helm show values podinfo/podinfo --version 6.17.0 --jsonpath '{.service}'",
        'helm template web podinfo/podinfo --version 6.17.0 \\',
        '  --set service.type=NodePort --set service.nodePort=30080 --skip-tests | grep -n nodePort',
      ].join('\n'),
      takeaway: 'Rendering is cheap and reversible: check every override in the manifest before the API server sees it.',
    },
    checks: [
      {
        id: 'cka-1-3-inspect-render-q1',
        prompt: 'You must expose a chart on a NodePort, but you do not know its values keys and have no web access. What do you run?',
        options: [
          {
            id: 'a',
            label: 'helm show values for the chart and version, optionally with --jsonpath for the service branch.',
            correct: true,
            explanation: 'Correct. The chart ships its own values contract; key names such as service.nodePort differ between charts.',
          },
          {
            id: 'b',
            label: 'helm status for the chart, which prints its configurable keys.',
            correct: false,
            explanation: 'helm status describes an installed release, not the keys a chart accepts.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-inspecting-and-installing-charts-safely',
    parentSectionTitle: 'Part 3: Inspecting and Installing Charts Safely',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_SEARCH_REPO, HELM_SHOW_VALUES, HELM_TEMPLATE, HELM_INSTALL, HELM_REGISTRIES],
  },
  {
    id: 'cka-1-3-values-precedence',
    number: 4,
    title: 'Which Value Wins',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Helm starts from the chart\'s values.yaml, then merges each -f file from left to right, so the rightmost file wins between files. Values given with --set are merged last and win over every -f file, whatever order the flags appear in on the command line. --set converts values that look like whole numbers, true, false or null: --set build=1234 becomes the integer 1234, while --set version=1.30 stays the string 1.30. Use --set-string when the chart needs a string. Quotes do not help: in --set \'tag="1234"\' the double quotes become part of the value. Lists use an index, as in --set ingress.hosts[0].host=web.example.com. Stable configuration belongs in a reviewed values file, because it can be diffed and reused; keep --set for narrow, documented overrides. Helm stores the supplied values in the release Secret, so never put real passwords in them.',
    workedExample: {
      title: 'Predict, then render',
      language: 'bash',
      code: [
        'printf "replicaCount: 5\\n" > five.yaml',
        'helm template t podinfo/podinfo --set replicaCount=3 -f five.yaml | grep "replicas:"',
        '# replicas: 3, because --set wins even though -f comes later on the line',
        'helm template t ./mychart --set-string buildNumber=1234   # a string, not an integer',
      ].join('\n'),
      takeaway: 'Rightmost -f wins between files; --set beats every file; --set-string forces a string.',
    },
    checks: [
      {
        id: 'cka-1-3-values-precedence-q1',
        prompt: 'You run helm install app ./chart -f base.yaml -f prod.yaml --set replicaCount=2. base says 4, prod says 6. How many replicas?',
        options: [
          {
            id: 'a',
            label: '6, because prod.yaml is the rightmost values file.',
            correct: false,
            explanation: 'prod.yaml beats base.yaml, but --set is merged after every file and wins over both.',
          },
          {
            id: 'b',
            label: '2, because --set values are merged over all -f files.',
            correct: true,
            explanation: 'Correct. The rightmost file only decides between files; --set has the highest precedence.',
          },
        ],
      },
    ],
    parentAnchor: 'part-4-customizing-with-values-and-understanding-precedence',
    parentSectionTitle: 'Part 4: Customizing with Values and Understanding Precedence',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_USING, HELM_INSTALL, HELM_ADVANCED],
  },
  {
    id: 'cka-1-3-upgrade-values',
    number: 5,
    title: 'Which Values an Upgrade Uses',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'helm upgrade picks its values from the flags you pass. With no -f and no --set, it copies the previous release\'s user-supplied values. With any -f or --set and no reuse flag, it starts again from the chart\'s defaults plus only this command line, so every custom value you do not repeat is dropped. --reuse-values merges your new values over the previous release\'s values, but it also keeps the old release\'s merged defaults, so defaults that a newer chart version adds or changes are not picked up. --reset-then-reuse-values takes the new chart\'s defaults, then the previous user values, then your new ones: prefer it when the chart version changes. --reset-values keeps only the chart defaults and this command line. helm get values prints USER-SUPPLIED VALUES; --all prints COMPUTED VALUES, defaults included.',
    workedExample: {
      title: 'The narrow change that is not narrow',
      language: 'bash',
      code: [
        'helm upgrade web podinfo/podinfo --version 6.17.0 --set replicaCount=3',
        'helm get values web          # only replicaCount: 3; your other values are gone',
        'helm rollback web 1',
        'helm upgrade web podinfo/podinfo --version 6.17.0 --reuse-values --set replicaCount=3',
      ].join('\n'),
      takeaway: 'Repeat every value, pass a complete values file, or choose a reuse flag on purpose.',
    },
    checks: [
      {
        id: 'cka-1-3-upgrade-values-q1',
        prompt:
          'Release web was installed with -f values.yaml setting a custom message. You run helm upgrade web <chart> --set replicaCount=3. What happens to the message?',
        options: [
          {
            id: 'a',
            label: 'It falls back to the chart default, because a new value makes Helm drop the previous user values.',
            correct: true,
            explanation: 'Correct. Only a value-free upgrade copies the old values; add --reuse-values or repeat the file.',
          },
          {
            id: 'b',
            label: 'It stays, because Helm always merges new values over the previous release.',
            correct: false,
            explanation: 'Merging over the previous release happens only with --reuse-values or --reset-then-reuse-values.',
          },
        ],
      },
    ],
    parentAnchor: 'part-5-upgrades-rollbacks-and-release-history',
    parentSectionTitle: 'Part 5: Upgrades, Rollbacks, and Release History',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_UPGRADE, HELM_GET_VALUES],
  },
  {
    id: 'cka-1-3-history-rollback',
    number: 6,
    title: 'Release Records, History and Rollback',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'By default, Helm stores release information as Secrets in the release namespace, labelled owner=helm, so you can inspect them with kubectl get secret -l owner=helm. helm history lists REVISION, UPDATED, STATUS, CHART, APP VERSION and DESCRIPTION, and --show-rollback-revision adds a ROLLBACK column showing which revision each rollback targeted. helm rollback <RELEASE> [REVISION] rolls back to the previous release when the revision is omitted or 0, or to the revision you name. Every install, upgrade or rollback increments the revision number by 1, starting at 1, so a rollback adds a new revision instead of rewriting earlier ones. helm upgrade and helm rollback limit saved revisions to 10 by default (--history-max, 0 for no limit). Running kubectl rollout undo directly on a Deployment changes the workload without updating Helm\'s release history, so use helm rollback when managing a Helm release.',
    workedExample: {
      title: 'Read the records, then roll back',
      language: 'bash',
      code: [
        'kubectl get secrets -n apps -l owner=helm',
        'helm history web -n apps --show-rollback-revision',
        'helm get values web -n apps --revision 1     # inspect the target first',
        'helm rollback web 1 -n apps                  # increments the revision number',
      ].join('\n'),
      takeaway: 'Inspect the target revision, roll back, then verify the workload with kubectl.',
    },
    checks: [
      {
        id: 'cka-1-3-history-rollback-q1',
        prompt: 'A release is at revision 2. You run helm rollback web 1. What does helm history show afterwards?',
        options: [
          {
            id: 'a',
            label: 'Revision 1 deployed and revision 2 deleted.',
            correct: false,
            explanation: 'A rollback adds a new revision instead of deleting revision 2, which stays in history as superseded (subject to --history-max).',
          },
          {
            id: 'b',
            label: 'A new revision 3, because every rollback increments the revision number by 1.',
            correct: true,
            explanation: 'Correct. Every install, upgrade or rollback increments the revision number by 1, keeping earlier revisions in history.',
          },
        ],
      },
    ],
    parentAnchor: 'part-5-upgrades-rollbacks-and-release-history',
    parentSectionTitle: 'Part 5: Upgrades, Rollbacks, and Release History',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_HISTORY, HELM_ROLLBACK, HELM_USING, HELM_UPGRADE, HELM_GET_VALUES, HELM_ADVANCED],
  },
  {
    id: 'cka-1-3-uninstall-orphans',
    number: 7,
    title: 'Uninstall, Keep History, Adopt',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'helm uninstall deletes the release\'s resources and its history. With --keep-history the records stay, marked uninstalled: helm list --uninstalled shows the release and helm history still works. Reinstalling that name then needs --replace, and a second helm uninstall without the flag purges the records. Uninstall leaves the namespace that --create-namespace made, CRDs from the chart\'s crds/ directory, and resources annotated helm.sh/resource-policy: keep. Helm marks what it creates with the label app.kubernetes.io/managed-by: Helm and the annotations meta.helm.sh/release-name and meta.helm.sh/release-namespace. An install refuses an existing object whose metadata does not match ("invalid ownership metadata") unless you pass --take-ownership. On a server-side apply release, a field someone changed with kubectl edit can make the next upgrade fail with a conflict; --force-conflicts takes it back.',
    workedExample: {
      title: 'Is this object Helm-managed, and by which release?',
      language: 'bash',
      code: [
        "kubectl get deploy web-podinfo -n apps -o jsonpath='{.metadata.labels.app\\.kubernetes\\.io/managed-by}'",
        "kubectl get deploy web-podinfo -n apps -o jsonpath='{.metadata.annotations.meta\\.helm\\.sh/release-name}'",
        'helm uninstall web -n apps --keep-history && helm list -n apps --uninstalled',
      ].join('\n'),
      takeaway: 'Read the ownership metadata before deleting or adopting anything that Helm cannot find.',
    },
    checks: [
      {
        id: 'cka-1-3-uninstall-orphans-q1',
        prompt: 'After helm uninstall web --keep-history, helm install web fails because the name is in use. What are your options?',
        options: [
          {
            id: 'a',
            label: 'Install with --replace, or run helm uninstall web again to purge the kept records first.',
            correct: true,
            explanation: 'Correct. Kept records still hold the name; --replace reuses it, and a plain uninstall removes them.',
          },
          {
            id: 'b',
            label: 'Delete the namespace, because uninstall left it behind and it blocks the name.',
            correct: false,
            explanation: 'The kept release Secrets block the name, not the namespace; deleting it also deletes everything else there.',
          },
        ],
      },
    ],
    parentAnchor: 'part-6-uninstalling-orphaned-resources-and-chart-anatomy',
    parentSectionTitle: 'Part 6: Uninstalling, Orphaned Resources, and Chart Anatomy',
    labId: CKA_MODULE_1_3_LAB_ID,
    labUrl: CKA_MODULE_1_3_LAB_URL,
    sources: [HELM_UNINSTALL, HELM_USING, HELM_RESOURCE_POLICY, HELM_CRDS, HELM_ADVANCED, HELM_INSTALL, HELM_UPGRADE],
  },
];

export const CKA_MODULE_1_3_PACK: DailyPack = {
  id: 'cka-module-1.3',
  title: 'CKA Helm',
  subtitle:
    'Seven 3–5 minute units from CKA Module 1.3 — charts and releases, Helm 4 versus Helm 3, rendering, values precedence, upgrades, rollback and release records, uninstall and adoption.',
  parentModulePath: CKA_MODULE_1_3_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_3_PARENT_TITLE,
  labId: CKA_MODULE_1_3_LAB_ID,
  labUrl: CKA_MODULE_1_3_LAB_URL,
  units: CKA_MODULE_1_3_UNITS,
};
