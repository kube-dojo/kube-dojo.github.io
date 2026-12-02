/**
 * Daily Dojo pack: seven units derived from CKA Module 1.4 (Kustomize - Template-Free Configuration),
 * renewed for Kubernetes 1.37 and the Kustomize v5.8.1 built into kubectl v1.37.0 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 * Kustomize facts cite kubectl.docs.kubernetes.io. kubectl command facts and Kubernetes API facts cite the kubernetes.io page that states them.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_4_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.4-kustomize/';
export const CKA_MODULE_1_4_PARENT_TITLE = 'Module 1.4: Kustomize - Template-Free Configuration';
export const CKA_MODULE_1_4_LAB_ID = 'cka-1.4-kustomize';
export const CKA_MODULE_1_4_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.4-kustomize';

const KUSTOMIZE_BUILD = {
  title: 'Kustomize Docs: build',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/cmd/build/',
};
const KUSTOMIZE_FAQ = {
  title: 'Kustomize Docs: FAQ',
  url: 'https://kubectl.docs.kubernetes.io/faq/kustomize/',
};
const KUSTOMIZE_RESOURCES = {
  title: 'Kustomize Docs: resources',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/resource/',
};
const KUSTOMIZE_LABELS = {
  title: 'Kustomize Docs: labels',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/labels/',
};
const KUSTOMIZE_COMMON_LABELS = {
  title: 'Kustomize Docs: commonLabels',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/commonlabels/',
};
const KUSTOMIZE_PATCHES = {
  title: 'Kustomize Docs: patches',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/patches/',
};
const KUSTOMIZE_PATCHES_JSON = {
  title: 'Kustomize Docs: patchesJson6902',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/patchesjson6902/',
};
const KUSTOMIZE_PATCHES_STRATEGIC = {
  title: 'Kustomize Docs: patchesStrategicMerge',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/patchesstrategicmerge/',
};
const KUSTOMIZE_BASES = {
  title: 'Kustomize Docs: bases',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/bases/',
};
const KUSTOMIZE_VARS = {
  title: 'Kustomize Docs: vars',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/vars/',
};
const KUSTOMIZE_CONFIGMAP_GENERATOR = {
  title: 'Kustomize Docs: configMapGenerator',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/configmapgenerator/',
};
const KUSTOMIZE_SECRET_GENERATOR = {
  title: 'Kustomize Docs: secretGenerator',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/secretgenerator/',
};
const KUSTOMIZE_HELM_CHARTS = {
  title: 'Kustomize Docs: helmCharts',
  url: 'https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/helmcharts/',
};
const KUBECTL_KUSTOMIZE = {
  title: 'Kubernetes Docs: kubectl kustomize',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/',
};
const KUBECTL_APPLY = {
  title: 'Kubernetes Docs: kubectl apply',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/',
};
const KUBECTL_DIFF = {
  title: 'Kubernetes Docs: kubectl diff',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/',
};
const DEPLOYMENT = {
  title: 'Kubernetes Docs: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};
const CONFIGMAP = {
  title: 'Kubernetes Docs: ConfigMaps',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/',
};
const PATCH_TASK = {
  title: 'Kubernetes Docs: Update API Objects in Place Using kubectl patch',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/',
};

export const CKA_MODULE_1_4_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-4-render-first',
    number: 1,
    title: 'Render First: Three Moments of a Kustomize Change',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A Kustomize change passes through three moments: the source files on disk (a base, overlays, patches and generator inputs), the rendered stream of ordinary Kubernetes YAML, and the API objects that kubectl apply creates or updates. Most surprises come from skipping the middle one. kubectl kustomize DIR prints the render and touches nothing. kubectl apply -k DIR renders and applies that same output. kubectl diff -k DIR compares the render with the live objects and exits 0 for no differences, 1 for differences and above 1 for an error. The renderer is the Kustomize library compiled into your kubectl client, not anything on the cluster: kubectl version --client prints a Kustomize Version line, v5.8.1 on a v1.37.0 client. A failed render points at a local file or path; a rejected apply points at cluster rules such as immutable fields, missing namespaces or admission.',
    workedExample: {
      title: 'Render, diff, then apply',
      language: 'bash',
      code: [
        'kubectl version --client           # Client Version: v1.37.0, Kustomize Version: v5.8.1',
        'kubectl kustomize overlays/prod/   # print the render; nothing changes',
        'kubectl diff -k overlays/prod/     # exit 0 no differences, 1 differences, >1 error',
        'kubectl apply -k overlays/prod/    # render and apply the same output',
      ].join('\n'),
      takeaway: 'Each step answers one question before the cluster changes: what renders, what would change, then apply.',
    },
    checks: [
      {
        id: 'cka-1-4-render-first-q1',
        prompt: 'Which command shows what an overlay produces without contacting the API server?',
        options: [
          {
            id: 'a',
            label: 'kubectl kustomize DIR',
            correct: true,
            explanation: 'Correct. Rendering runs entirely in the kubectl client and prints YAML without sending anything to the cluster.',
          },
          {
            id: 'b',
            label: 'kubectl apply --dry-run=server -k DIR',
            correct: false,
            explanation:
              'A server dry run sends the objects to the API server for validation and admission, so it needs the cluster and its namespaces.',
          },
        ],
      },
    ],
    parentAnchor: 'part-1-the-mental-model',
    parentSectionTitle: 'Part 1: The Mental Model',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUSTOMIZE_BUILD, KUBECTL_KUSTOMIZE, KUBECTL_DIFF, KUBECTL_APPLY],
  },
  {
    id: 'cka-1-4-overlay-paths',
    number: 2,
    title: 'Count the Path From the Overlay',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      "An overlay lists its base under resources by a path relative to the overlay's own directory, not to your shell. From webapp/overlays/prod, ../../base climbs to overlays, then to webapp, then enters base; ../base would point at webapp/overlays/base. Kustomize tries each entry first as a file, then as a directory, so a wrong path fails before Kubernetes sees anything, with an accumulating resources error that quotes the entry, for example accumulating resources from '../base'. Every directory you pass to kubectl kustomize or apply -k, and every base it references, needs exactly one kustomization file: kustomization.yaml, kustomization.yml or Kustomization. A directory with a kustomization file is its own root, so ../../base is allowed under the default load restriction, while a single file outside the overlay's tree, such as ../../base/deployment.yaml, is refused with security; file ... is not in or below ....",
    workedExample: {
      title: 'Three resources entries in webapp/overlays/prod',
      language: 'text',
      code: [
        "resources: [../base]                     -> webapp/overlays/base: accumulating resources from '../base'",
        'resources: [../../base]                  -> webapp/base, a kustomization root: allowed',
        'resources: [../../base/deployment.yaml]  -> refused: security; file ... is not in or below ...',
      ].join('\n'),
      takeaway: 'Count directory levels from the kustomization file, and reference the base directory, not files inside it.',
    },
    checks: [
      {
        id: 'cka-1-4-overlay-paths-q1',
        prompt: 'From webapp/overlays/staging, which resources entry reaches webapp/base?',
        options: [
          {
            id: 'a',
            label: '../base',
            correct: false,
            explanation: 'From the staging directory, ../base resolves to webapp/overlays/base, which does not exist.',
          },
          {
            id: 'b',
            label: '../../base',
            correct: true,
            explanation: 'Correct. Up to overlays, up to webapp, then into base, counted from the overlay directory.',
          },
        ],
      },
    ],
    parentAnchor: 'part-3-add-overlays-without-copying-the-base',
    parentSectionTitle: 'Part 3: Add Overlays Without Copying the Base',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUSTOMIZE_RESOURCES, KUSTOMIZE_FAQ, KUBECTL_KUSTOMIZE],
  },
  {
    id: 'cka-1-4-labels-selectors',
    number: 3,
    title: 'Labels Without Touching Selectors',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      "The labels field takes a list of entries, each with pairs and two switches. With neither switch, the pairs land only in each object's metadata.labels. includeTemplates: true also adds them to pod templates, so the Pods carry them and kubectl get pods -l finds them. includeSelectors: true adds them to selectors as well, such as a Service's spec.selector and a Deployment's spec.selector.matchLabels. That is the dangerous one: in apps/v1 a Deployment's .spec.selector is immutable after creation, so updating a live Deployment fails with field is immutable, and a changed Service selector can stop matching the running Pods. The older commonLabels field always includes selectors, and current Kustomize warns that it is deprecated in favour of labels. For operational labels such as environment or team, use includeSelectors: false with includeTemplates: true, then render and compare the selectors with the live ones.",
    workedExample: {
      title: 'An environment label that reaches the Pods but not the selectors',
      language: 'yaml',
      code: [
        'labels:',
        '  - pairs:',
        '      environment: prod',
        '    includeSelectors: false   # Service and Deployment selectors unchanged',
        '    includeTemplates: true    # Pods carry environment=prod',
      ].join('\n'),
      takeaway: 'Decide where a label goes before adding it: metadata, Pods or selectors. Only selectors can break a live Deployment.',
    },
    checks: [
      {
        id: 'cka-1-4-labels-selectors-q1',
        prompt: 'A live Deployment must gain environment: prod on its Pods. Which labels entry avoids an immutable-field error?',
        options: [
          {
            id: 'a',
            label: 'pairs environment: prod with includeSelectors: true',
            correct: false,
            explanation: 'includeSelectors also changes spec.selector, which a live apps/v1 Deployment rejects as immutable.',
          },
          {
            id: 'b',
            label: 'pairs environment: prod with includeSelectors: false and includeTemplates: true',
            correct: true,
            explanation: 'Correct. The pod template gains the label and rolls the Pods, while the selectors stay exactly as they are.',
          },
        ],
      },
    ],
    parentAnchor: 'part-4-transformers-as-controlled-bulk-edits',
    parentSectionTitle: 'Part 4: Transformers as Controlled Bulk Edits',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUSTOMIZE_LABELS, KUSTOMIZE_COMMON_LABELS, DEPLOYMENT],
  },
  {
    id: 'cka-1-4-patch-targets',
    number: 4,
    title: 'Patches See the Name Before the Prefix',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Inside one kustomization, Kustomize runs patches before namespace, namePrefix and nameSuffix. A patch therefore names a resource as it arrives from resources: Deployment webapp with no namespace, not prod-webapp in production. How a mismatch shows up depends on the patch. A strategic merge patch without a target matches by its own kind, API version, name and namespace, must hit exactly one resource, and otherwise stops the build with no resource matches strategic merge patch. A patch with a target selector that selects nothing is not an error: the render succeeds and the change is silently missing. A JSON 6902 patch has no metadata of its own, so it always needs a target. Inside a strategic merge patch, containers merge by name: a container entry named app beside a base container named webapp adds a second container instead of changing the first.',
    workedExample: {
      title: 'Three ways to aim a replica patch in an overlay with namePrefix: prod-',
      language: 'text',
      code: [
        'patch metadata.name: prod-webapp, no target    -> build fails: no resource matches strategic merge patch',
        'target: {kind: Deployment, name: prod-webapp}  -> render succeeds, patch silently skipped',
        'patch metadata.name: webapp, no target         -> matches, then the prefix renames it prod-webapp',
      ].join('\n'),
      takeaway: "An error points at the patch file's own metadata; a silent miss points at its target selector.",
    },
    checks: [
      {
        id: 'cka-1-4-patch-targets-q1',
        prompt: 'An overlay with namePrefix: prod- has a patch whose metadata.name is prod-webapp and no target. What happens?',
        options: [
          {
            id: 'a',
            label: 'The render fails with no resource matches strategic merge patch.',
            correct: true,
            explanation: 'Correct. Patches run before namePrefix, so at patch time the Deployment is still named webapp and nothing matches.',
          },
          {
            id: 'b',
            label: 'The render succeeds and the replica change is silently skipped.',
            correct: false,
            explanation:
              'Silent skipping happens with a target selector that matches nothing. A patch without a target must match exactly one resource.',
          },
        ],
      },
    ],
    parentAnchor: 'part-5-patches-and-why-names-matter',
    parentSectionTitle: 'Part 5: Patches and Why Names Matter',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUSTOMIZE_PATCHES, KUSTOMIZE_PATCHES_JSON, PATCH_TASK],
  },
  {
    id: 'cka-1-4-deprecated-fields',
    number: 5,
    title: 'Read Old Fields, Write Current Ones',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      "Current Kustomize still reads six older fields and prints one warning per field on standard error, such as # Warning: 'commonLabels' is deprecated. Please use 'labels' instead. The render succeeds, so these fields survive in old repositories and examples. The replacements: bases becomes resources; commonLabels becomes labels with includeSelectors: true, its exact equivalent; patchesStrategicMerge becomes patches with a path or inline patch; imageTags becomes images; vars becomes replacements, a different mechanism; and patchesJson6902 becomes patches with a target, but not the same target. patchesJson6902 runs after namespace, namePrefix and labels, while patches runs before them, so retarget each entry to the resource as it arrives from resources. The warning suggests kustomize edit fix, but that command exists only in the standalone kustomize binary. kubectl embeds only the build step, so in the exam you rewrite the fields by hand and prove the migration by rendering before and after: identical output means it was faithful. Dropping includeSelectors while migrating commonLabels is not faithful, because it removes labels from live selectors.",
    workedExample: {
      title: 'The same render, before and after migration',
      language: 'yaml',
      code: [
        '# Deprecated: renders with one warning each for bases and commonLabels',
        'bases: [../../base]',
        'commonLabels: {environment: prod}',
        '---',
        '# Current fields: identical render, no warnings',
        'resources: [../../base]',
        'labels:',
        '  - pairs: {environment: prod}',
        '    includeSelectors: true',
      ].join('\n'),
      takeaway: 'A warning on standard error is your cue to migrate; an identical render is your proof.',
    },
    checks: [
      {
        id: 'cka-1-4-deprecated-fields-q1',
        prompt: 'You migrate commonLabels: {team: web} on an overlay that is already live. Which replacement keeps the render identical?',
        options: [
          {
            id: 'a',
            label: 'labels with pairs team: web and includeSelectors: true',
            correct: true,
            explanation: 'Correct. commonLabels always included selectors, and this entry reproduces exactly that behaviour.',
          },
          {
            id: 'b',
            label: 'labels with pairs team: web and no switches',
            correct: false,
            explanation:
              'That removes team: web from the selectors, a selector change that a live Deployment rejects as immutable.',
          },
        ],
      },
      {
        id: 'cka-1-4-deprecated-fields-q2',
        prompt:
          'An overlay with namePrefix: prod- has a patchesJson6902 entry whose target names prod-webapp. You move it under patches unchanged. What happens?',
        options: [
          {
            id: 'a',
            label: 'The render succeeds but the patch is silently skipped; retarget it to webapp.',
            correct: true,
            explanation: 'Correct. patches runs before namePrefix, so at that point the Deployment is still webapp and the target selects nothing.',
          },
          {
            id: 'b',
            label: 'Nothing changes, because patches applies the same target at the same point.',
            correct: false,
            explanation: 'patchesJson6902 ran after namePrefix and patches runs before it, so the same target no longer matches.',
          },
        ],
      },
    ],
    parentAnchor: 'deprecated-fields-you-will-still-meet',
    parentSectionTitle: 'Deprecated Fields You Will Still Meet',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [
      KUSTOMIZE_COMMON_LABELS,
      KUSTOMIZE_LABELS,
      KUSTOMIZE_BASES,
      KUSTOMIZE_PATCHES_STRATEGIC,
      KUSTOMIZE_PATCHES_JSON,
      KUSTOMIZE_PATCHES,
      KUSTOMIZE_VARS,
      KUBECTL_KUSTOMIZE,
    ],
  },
  {
    id: 'cka-1-4-generators',
    number: 6,
    title: 'Generators: Keys, Hashes and Behavior',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      "configMapGenerator and secretGenerator build objects from three kinds of source. literals makes one key per KEY=value entry; envs reads a file with one KEY=value pair per line and makes one key per line; files makes one key per file, named after the file, holding the whole file. A container that uses envFrom gets one variable per key, so feed it literals or envs, and mount a files ConfigMap as a volume. By default Kustomize appends a 10-character hash of the generated object's name and data, and rewrites references such as configMapRef to the hashed name, so a data change renames the object, changes the pod template and rolls the Pods. With disableNameSuffixHash: true the name stays stable, and Pods that consume it as environment variables keep the old values until restarted. When the base already generates the name, the overlay's entry needs behavior: merge, where overlay values win, or replace, which discards the base data; the default create fails.",
    workedExample: {
      title: 'Replace a base ConfigMap with an env file',
      language: 'yaml',
      code: [
        'configMapGenerator:',
        '  - name: webapp-config',
        '    behavior: replace        # the base also generates webapp-config',
        '    envs:',
        '      - config/app.env       # LOG_LEVEL=info becomes key LOG_LEVEL',
        '# rendered: prod-webapp-config-<10-char hash>; configMapRef is rewritten to match',
      ].join('\n'),
      takeaway: 'Choose the source by how the container reads it, and keep the hash unless something truly needs a stable name.',
    },
    checks: [
      {
        id: 'cka-1-4-generators-q1',
        prompt: 'A Deployment reads webapp-config through envFrom, but the generator uses files: [config/app.env]. Why is LOG_LEVEL missing?',
        options: [
          {
            id: 'a',
            label: 'files makes one key named app.env that holds the whole file, not one key per line.',
            correct: true,
            explanation: 'Correct. Switch the source to envs so each KEY=value line becomes its own key and its own variable.',
          },
          {
            id: 'b',
            label: 'The hash suffix hides the keys from envFrom.',
            correct: false,
            explanation:
              'Kustomize rewrites configMapRef to the hashed name, so the reference resolves; the key layout is the problem.',
          },
        ],
      },
    ],
    parentAnchor: 'part-6-configmap-and-secret-generators',
    parentSectionTitle: 'Part 6: ConfigMap and Secret Generators',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUSTOMIZE_CONFIGMAP_GENERATOR, KUSTOMIZE_SECRET_GENERATOR, CONFIGMAP],
  },
  {
    id: 'cka-1-4-kubectl-vs-standalone',
    number: 7,
    title: 'What apply -k Cannot Do',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      "kubectl kustomize DIR is the standalone kustomize build command compiled into kubectl, with the same build flags. kubectl apply -k, diff -k, delete -k and get -k run the same library with fixed defaults and accept none of those flags. Two defaults matter. The load restriction stays on, so a file outside the kustomization's tree is refused; kubectl kustomize --load-restrictor LoadRestrictionsNone lifts it for one render. Helm chart inflation stays off, so an overlay with helmCharts fails under apply -k with must specify --enable-helm, while kubectl kustomize --enable-helm DIR runs your local helm binary (Helm v3 or v4 for Kustomize v5.8.1) to render the chart. When an overlay needs either flag, render with the flag and pipe the result to kubectl apply -f -. Deprecation warnings still reach your terminal, because they go to standard error. The standalone binary's edit, create and localize commands have no kubectl equivalent.",
    workedExample: {
      title: 'Apply an overlay that needs a build flag',
      language: 'bash',
      code: [
        'kubectl apply -k overlays/prod/                                       # error: must specify --enable-helm',
        'kubectl kustomize --enable-helm overlays/prod/ | kubectl apply -f -',
        'kubectl kustomize --load-restrictor LoadRestrictionsNone overlays/shared/ | kubectl apply -f -',
      ].join('\n'),
      takeaway: 'When apply -k refuses an overlay that needs a flag, render it with the flag and pipe the output to apply.',
    },
    checks: [
      {
        id: 'cka-1-4-kubectl-vs-standalone-q1',
        prompt: 'How do you apply an overlay that inflates a Helm chart through helmCharts?',
        options: [
          {
            id: 'a',
            label: 'kubectl apply -k DIR --enable-helm',
            correct: false,
            explanation: 'kubectl apply accepts no Kustomize build flags, and Helm inflation is always off under -k.',
          },
          {
            id: 'b',
            label: 'kubectl kustomize --enable-helm DIR | kubectl apply -f -',
            correct: true,
            explanation: 'Correct. The build flag works on kubectl kustomize, and apply then receives ordinary rendered objects.',
          },
        ],
      },
    ],
    parentAnchor: 'where-kubectl-and-the-standalone-binary-differ',
    parentSectionTitle: 'Where kubectl and the Standalone Binary Differ',
    labId: CKA_MODULE_1_4_LAB_ID,
    labUrl: CKA_MODULE_1_4_LAB_URL,
    sources: [KUBECTL_KUSTOMIZE, KUBECTL_APPLY, KUSTOMIZE_HELM_CHARTS, KUSTOMIZE_FAQ],
  },
];

export const CKA_MODULE_1_4_PACK: DailyPack = {
  id: 'cka-module-1.4',
  title: 'CKA Kustomize',
  subtitle:
    'Seven 3–5 minute units from CKA Module 1.4 — render first, overlay paths, labels and selectors, patch targets, deprecated fields, generators, and what apply -k cannot do.',
  parentModulePath: CKA_MODULE_1_4_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_4_PARENT_TITLE,
  labId: CKA_MODULE_1_4_LAB_ID,
  labUrl: CKA_MODULE_1_4_LAB_URL,
  units: CKA_MODULE_1_4_UNITS,
};
