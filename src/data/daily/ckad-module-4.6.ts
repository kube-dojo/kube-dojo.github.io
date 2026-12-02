/**
 * Daily Dojo pack: eight units derived from CKAD Module 4.6 (Custom Resource Definitions), renewed for Kubernetes 1.37 (#2280).
 * Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKAD_MODULE_4_6_PARENT_PATH = '/k8s/ckad/part4-environment/module-4.6-crds/';
export const CKAD_MODULE_4_6_PARENT_TITLE = 'Module 4.6: Custom Resource Definitions (CRDs)';
export const CKAD_MODULE_4_6_LAB_ID = 'ckad-4.6-crds';
export const CKAD_MODULE_4_6_LAB_URL = 'https://killercoda.com/kubedojo/scenario/ckad-4.6-crds';

const CUSTOM_RESOURCES = {
  title: 'Kubernetes Docs: Custom Resources',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/',
};
const CRD_TASK = {
  title: 'Kubernetes Docs: Extend the Kubernetes API with CustomResourceDefinitions',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/',
};
const CRD_API_REFERENCE = {
  title: 'Kubernetes API Reference: CustomResourceDefinition',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/apiextensions/custom-resource-definition-v1/',
};
const API_CONCEPTS = {
  title: 'Kubernetes Docs: API Concepts',
  url: 'https://kubernetes.io/docs/reference/using-api/api-concepts/',
};
const KUBECTL_PATCH_TASK = {
  title: 'Kubernetes Docs: Update API Objects in Place Using kubectl patch',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/',
};
const KUBECTL_EXPLAIN = {
  title: 'Kubernetes Docs: kubectl explain',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/',
};
const KUBECTL_API_RESOURCES = {
  title: 'Kubernetes Docs: kubectl api-resources',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_api-resources/',
};
const OPERATOR_PATTERN = {
  title: 'Kubernetes Docs: Operator pattern',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/operator/',
};
const FINALIZERS = {
  title: 'Kubernetes Docs: Finalizers',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/',
};

export const CKAD_MODULE_4_6_UNITS: readonly DailyUnit[] = [
  {
    id: 'ckad-4-6-crd-vs-custom-resource',
    number: 1,
    title: 'Definition, Instance, Controller',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A CustomResourceDefinition (CRD) is a cluster-scoped object that teaches the API server a new type. Its name must be the plural followed by the group, such as databases.example.com, and once the API server accepts it, a new endpoint appears under /apis/<group>/<version>/ with discovery, RBAC, validation, watch and ordinary kubectl support. A custom resource is one instance of that type, such as a Database named my-database. Neither one does any work. The API server only stores and validates custom resources; a controller, often packaged with its CRDs as an Operator, watches them and creates the real objects. So a custom resource that is accepted but produces nothing is a missing or broken controller, not a broken CRD. Discovery tells you which is which: kubectl api-resources lists built-in and CRD-backed resources with their API group, and kubectl get crd lists only the definitions. On a cluster without the extension, kubectl get certificates fails with error: the server doesn\'t have a resource type "certificates".',
    workedExample: {
      title: 'Is Certificate built in?',
      language: 'bash',
      code: [
        'kubectl get crd | grep cert-manager.io',
        '# certificates.cert-manager.io   Namespaced   v1(storage)   ...',
        'kubectl api-resources --api-group=cert-manager.io',
        '# certificates   cert,certs   cert-manager.io/v1   true   Certificate',
      ].join('\n'),
      takeaway: 'An API group that is not a Kubernetes one means an extension: find its CRD, then its controller.',
    },
    checks: [
      {
        id: 'ckad-4-6-crd-vs-custom-resource-q1',
        prompt: 'A Database custom resource is accepted and kubectl get database my-database works, but no StatefulSet appears. Which layer do you check first?',
        options: [
          {
            id: 'a',
            label: 'The CRD schema, because a valid CRD always creates the child objects.',
            correct: false,
            explanation: 'A CRD only stores and validates objects; it never creates StatefulSets by itself.',
          },
          {
            id: 'b',
            label: 'The controller: describe the custom resource, read status and events, then check the operator.',
            correct: true,
            explanation: 'Correct. Acceptance proves the API side worked, so the missing piece is reconciliation.',
          },
        ],
      },
    ],
    parentAnchor: 'crds-extend-the-kubernetes-api',
    parentSectionTitle: 'CRDs Extend the Kubernetes API',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CUSTOM_RESOURCES, CRD_TASK],
  },
  {
    id: 'ckad-4-6-names-scope-versions',
    number: 2,
    title: 'Names, Scope, and Versions',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'The names block is the vocabulary users type. The plural appears in URLs and list commands, the singular is accepted by kubectl, the kind appears in YAML, short names are interactive shortcuts, and categories group resources so kubectl get <category> lists them; a CRD that adds the category all shows up in kubectl get all. The API server checks names first: a new CRD whose names collide with another CRD in the same group gets NamesAccepted False and never becomes Established, so the type is not served; a conflicting change to an established CRD leaves it answering under its earlier accepted names only. kubectl describe crd shows both conditions. Scope decides where instances live. A Namespaced resource behaves like a ConfigMap, so kubectl get databases in staging cannot see one in production without -n production or -A. A Cluster resource has no namespace at all, like a StorageClass, and kubectl ignores a --namespace flag for it. Versions let a type evolve: every version with served: true can be requested, and exactly one has storage: true, the version new writes are stored in. A manifest naming an unserved version fails before any controller sees it.',
    workedExample: {
      title: 'Read the contract before using the type',
      language: 'bash',
      code: [
        'kubectl get crd databases.example.com',
        '# NAME                    SCOPE        VERSIONS      CREATED AT',
        '# databases.example.com   Namespaced   v1(storage)   ...',
        'kubectl api-resources --api-group=example.com',
        '# NAME        SHORTNAMES   APIVERSION       NAMESPACED   KIND',
        '# databases   db           example.com/v1   true         Database',
      ].join('\n'),
      takeaway: 'Never guess a plural or a scope: discovery and the CRD state both.',
    },
    checks: [
      {
        id: 'ckad-4-6-names-scope-versions-q1',
        prompt: 'kubectl get databases in staging shows nothing, but my-database exists in production. What is wrong?',
        options: [
          {
            id: 'a',
            label: 'The query scope: the type is namespaced, so ask with -n production or -A.',
            correct: true,
            explanation: 'Correct. Namespaced custom resources are only visible in their own namespace.',
          },
          {
            id: 'b',
            label: 'The CRD is broken, because a custom resource should be visible from every namespace.',
            correct: false,
            explanation: 'Only cluster-scoped types are namespace-free. A namespaced CRD is working as designed.',
          },
        ],
      },
    ],
    parentAnchor: 'names-scope-and-versions',
    parentSectionTitle: 'Names, Scope, and Versions',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CRD_TASK, CRD_API_REFERENCE],
  },
  {
    id: 'ckad-4-6-schema-errors',
    number: 3,
    title: 'Reading Schema Rejections',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Every CRD served through apiextensions.k8s.io/v1 has a structural openAPIV3Schema, and the API server checks each custom resource against it on create and update, before any controller sees the object. A rejected object is not stored. The error always reads the same way, left to right: the kind and name, the field path, the rejected value, and the rule. A wrong type reports the type it received rather than your value, so "string" in the error after memoryLimit: "256" tells you YAML sent a string. A bound names the limit, an enum lists the supported values, and a missing required field says only Required value. Older ValidationError(...) messages came from kubectl checking the file itself; with the default strict field validation, the API server validates and these messages are what you see. Defaults belong to the contract too: a field you omitted can be present when you read the object back, because the API server filled in the schema default.',
    workedExample: {
      title: 'Four rejections for one Cache schema',
      language: 'text',
      code: [
        'The Cache "bad-type" is invalid: spec.memoryLimit: Invalid value: "string": spec.memoryLimit in body must be of type integer: "string"',
        'The Cache "too-small" is invalid: spec.memoryLimit: Invalid value: 64: spec.memoryLimit in body should be greater than or equal to 128',
        'The Cache "bad-policy" is invalid: spec.policy: Unsupported value: "fifo": supported values: "lru", "lfu"',
        'The Cache "no-limit" is invalid: spec.memoryLimit: Required value',
      ].join('\n'),
      takeaway: 'A field path in the error means the API server refused it: read the schema, not the controller logs.',
    },
    checks: [
      {
        id: 'ckad-4-6-schema-errors-q1',
        prompt: 'An apply fails with spec.partitions: Invalid value: 0: spec.partitions in body should be greater than or equal to 1. The operator owner says 0 means automatic. Where is the mismatch?',
        options: [
          {
            id: 'a',
            label: 'In the operator, which crashed while reading the object.',
            correct: false,
            explanation: 'The operator never saw it: the API server refused the object during validation.',
          },
          {
            id: 'b',
            label: 'Between the manifest and the CRD schema, whose minimum is 1.',
            correct: true,
            explanation: 'Correct. Send a valid value, or ask the CRD owner to change the schema if 0 is real.',
          },
        ],
      },
    ],
    parentAnchor: 'schema-validation-and-its-error-messages',
    parentSectionTitle: 'Schema Validation and Its Error Messages',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CRD_TASK],
  },
  {
    id: 'ckad-4-6-unknown-fields',
    number: 4,
    title: 'Unknown Fields: Refused, Warned, or Dropped',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A field the schema does not declare is an unknown field, and what happens to it depends on the request\'s field-validation setting. kubectl apply, create and replace default to --validate=strict: the API server refuses the request with strict decoding error: unknown field "spec.polcy" and stores nothing. With --validate=warn, the API server drops the field, stores the rest, and returns a warning. With --validate=false or ignore, it drops the field silently. Dropping undeclared fields before storage is called pruning. kubectl patch has no --validate flag and sends no setting, so the API server uses its default, Warn: a misspelled field in a patch is pruned and kubectl prints Warning: unknown field while still reporting the patch. A schema can keep unknown fields under one node with x-kubernetes-preserve-unknown-fields: true; undeclared fields below it are stored as sent and typos among them are no longer caught, but pruning resumes inside any child the schema declares there. The habit that follows: read the object back after an important write, and treat every Warning: unknown field line as data that was thrown away.',
    workedExample: {
      title: 'Same typo, two outcomes',
      language: 'bash',
      code: [
        'kubectl apply -f cache.yaml        # spec.polcy: lru',
        '# ... strict decoding error: unknown field "spec.polcy"',
        "kubectl patch cache c1 --type=merge -p '{\"spec\":{\"polcy\":\"lfu\"}}'",
        '# Warning: unknown field "spec.polcy"',
        '# cache.drill.example.com/c1 patched (no change)',
      ].join('\n'),
      takeaway: 'apply refuses unknown fields by default; patch prunes them with only a warning.',
    },
    checks: [
      {
        id: 'ckad-4-6-unknown-fields-q1',
        prompt: 'kubectl create --validate=false submits a custom resource with a misspelled field. What does the API server do?',
        options: [
          {
            id: 'a',
            label: 'It stores the object and silently prunes the unknown field.',
            correct: true,
            explanation: 'Correct. Ignore mode drops undeclared fields without any warning.',
          },
          {
            id: 'b',
            label: 'It stores the misspelled field so the controller can read it.',
            correct: false,
            explanation: 'Only a subtree marked x-kubernetes-preserve-unknown-fields keeps undeclared fields.',
          },
        ],
      },
    ],
    parentAnchor: 'unknown-fields-pruning-and-field-validation',
    parentSectionTitle: 'Unknown Fields, Pruning, and Field Validation',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CRD_TASK, API_CONCEPTS],
  },
  {
    id: 'ckad-4-6-third-party-schema',
    number: 5,
    title: 'Reading a Third-Party CRD',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Installed CRDs from projects such as cert-manager or Gateway API carry more than OpenAPI types, and each extension changes what you see. x-kubernetes-validations holds CEL rules that relate fields; a failed rule is reported as a field error, by default after Invalid value:, though the rule\'s reason can change that prefix and its messageExpression can build the text, so read reason, message and messageExpression together. Validation ratcheting lets an update through while an existing invalid value stays unchanged, so a tightened bound does not block edits to unrelated fields of old objects, but you cannot change a value into an invalid one; adding a required field or an oldSelf transition rule does not ratchet. additionalPrinterColumns decide what kubectl get prints and replace the default AGE column unless the author adds it back, so missing columns never mean missing fields. selectableFields list the extra fields kubectl get --field-selector can filter on the server; any other field fails with field label not supported. kubectl explain <plural>.spec reads the OpenAPI v3 schema the API server publishes and marks required fields -required-. On Kubernetes 1.37, CEL rules (since 1.29), field selectors (since 1.32) and ratcheting (since 1.33) are all stable. A fresh cluster has none of these third-party CRDs installed.',
    workedExample: {
      title: 'Learn an unfamiliar custom resource fast',
      language: 'bash',
      code: [
        'kubectl explain httproutes.spec',
        'kubectl get crd httproutes.gateway.networking.k8s.io \\',
        "  -o jsonpath='{.spec.versions[?(@.storage==true)].name}{\"\\n\"}'",
        'kubectl get crd httproutes.gateway.networking.k8s.io -o yaml | grep -n x-kubernetes-validations',
      ].join('\n'),
      takeaway: 'explain shows the fields; the CRD YAML shows the rules, columns and selectable fields behind them.',
    },
    checks: [
      {
        id: 'ckad-4-6-third-party-schema-q1',
        prompt: 'kubectl get on a custom resource shows no AGE column. What does that tell you?',
        options: [
          {
            id: 'a',
            label: 'The CRD defines additionalPrinterColumns without an age column; the object still has creationTimestamp.',
            correct: true,
            explanation: 'Correct. Printer columns only change the table; read -o yaml for the full object.',
          },
          {
            id: 'b',
            label: 'The objects were never stored, so they have no creation time.',
            correct: false,
            explanation: 'Listed objects are stored. Columns are a display choice made by the CRD author.',
          },
        ],
      },
    ],
    parentAnchor: 'reading-the-rest-of-a-third-party-crd',
    parentSectionTitle: 'Reading the Rest of a Third-Party CRD',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CRD_TASK, KUBECTL_EXPLAIN],
  },
  {
    id: 'ckad-4-6-patching',
    number: 6,
    title: 'Patching Custom Resources',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'kubectl patch defaults to a strategic merge patch. Strategic merge depends on patch metadata, such as which lists merge by a key, that only the built-in types compiled into Kubernetes carry. A custom resource has none, so the API server accepts only JSON patch, JSON merge patch and server-side apply for it, and refuses a strategic merge patch with HTTP 415 Unsupported Media Type. kubectl reports error: application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website, followed by the list of accepted media types, and nothing on the object changes. Pass --type=merge for most edits: a JSON merge patch merges objects recursively, so fields it does not name are kept, a scalar or list it names is replaced whole, and null removes a field. Pass --type=json for one precise operation, such as replacing or removing a single path. kubectl apply --server-side also works and records which manager owns each field. Because kubectl patch sends no field validation, a misspelled field in a merge patch is pruned with only a warning, so read the object back.',
    workedExample: {
      title: 'Default refused, merge accepted',
      language: 'bash',
      code: [
        "kubectl patch website my-blog -p '{\"spec\":{\"replicas\":4}}'",
        '# error: application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website: ...',
        "kubectl patch website my-blog --type=merge -p '{\"spec\":{\"replicas\":2}}'",
        '# website.example.com/my-blog patched',
      ].join('\n'),
      takeaway: 'For custom resources, always name the patch type: merge or json.',
    },
    checks: [
      {
        id: 'ckad-4-6-patching-q1',
        prompt: 'A script runs kubectl patch website my-blog -p \'{"spec":{"replicas":2}}\' and gets a 415 error. What changed on my-blog?',
        options: [
          {
            id: 'a',
            label: 'Nothing: the API server refused the strategic merge patch.',
            correct: true,
            explanation: 'Correct. Re-run it with --type=merge or --type=json.',
          },
          {
            id: 'b',
            label: 'replicas became 2, and the error is only a warning about the patch type.',
            correct: false,
            explanation: 'A 415 is a refusal, not a warning: the request body was never applied.',
          },
        ],
      },
    ],
    parentAnchor: 'patching-custom-resources',
    parentSectionTitle: 'Patching Custom Resources',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [KUBECTL_PATCH_TASK],
  },
  {
    id: 'ckad-4-6-operators',
    number: 7,
    title: 'Operators, Status, and CRD Deletion',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An Operator is a controller plus its CRDs: the CRD defines desired state, and the controller watches custom resources, creates child objects such as StatefulSets, Services and Secrets, and writes what it observed into status. Status conditions are its progress report, so kubectl describe on the custom resource is usually the first troubleshooting command. With the status subresource enabled, metadata.generation grows on every change except changes to metadata or status; a controller that copies it into status.observedGeneration tells you whether it has processed your latest edit. Finalizers let a controller block deletion until it has cleaned up; if the controller is gone, the object stays terminating. Owner references let garbage collection remove child objects with their owner. RBAC failures show up as a running operator that cannot create children. Deleting a CRD is far broader than deleting one object: its customresourcecleanup.apiextensions.k8s.io finalizer makes the API server stop accepting new objects, delete every custom resource of the type in every namespace, and only then remove the CRD and its endpoint.',
    workedExample: {
      title: 'Has the controller seen my edit?',
      language: 'bash',
      code: [
        "kubectl get database my-database -o jsonpath='{.metadata.generation} {.status.observedGeneration}{\"\\n\"}'",
        '# 4 3   -> the controller has not processed the latest spec yet',
        'kubectl describe database my-database   # conditions and events',
      ].join('\n'),
      takeaway: 'Accepted is not reconciled: compare generation with observedGeneration and read the conditions.',
    },
    checks: [
      {
        id: 'ckad-4-6-operators-q1',
        prompt: 'Someone runs kubectl delete crd databases.example.com. What happens to the Database objects in other namespaces?',
        options: [
          {
            id: 'a',
            label: 'They stay in etcd and reappear when the CRD is reinstalled.',
            correct: false,
            explanation: 'The CRD cleanup finalizer deletes every instance before the CRD itself goes away.',
          },
          {
            id: 'b',
            label: 'The API server deletes all of them, in every namespace, before removing the CRD.',
            correct: true,
            explanation: 'Correct. Treat CRD deletion as an administrative change and restrict it with RBAC.',
          },
        ],
      },
    ],
    parentAnchor: 'operators-and-reconciliation',
    parentSectionTitle: 'Operators and Reconciliation',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [OPERATOR_PATTERN, FINALIZERS, CRD_TASK],
  },
  {
    id: 'ckad-4-6-discovery-workflow',
    number: 8,
    title: 'Established, Discovery, and the Debugging Order',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A new CRD is not usable the instant it exists. The API server answers requests for the type once its names are accepted, but discovery, which kubectl relies on, lists it only once the CRD is Established, and the Kubernetes documentation calls waiting for Established and then watching discovery the reliable readiness check. Apply a custom resource too early and kubectl refuses it with no matches for kind and the hint ensure CRDs are installed first. kubectl also caches discovery for up to six hours under its cache directory; a name it cannot map makes it refresh and retry, and kubectl api-resources always asks the server unless you pass --cached. In a script, wait for Established, then retry a fresh kubectl api-resources --api-group=<group> -o name a bounded number of times, checking the exit status as well as the output, so a failing command never looks like an empty answer. When something fails, follow one order: is the endpoint present (discovery), was the object accepted (schema and field validation), is it in the namespace you queried (scope), and is a controller reconciling it (status, events, logs)?',
    workedExample: {
      title: 'Bounded readiness check',
      language: 'bash',
      code: [
        'kubectl wait --for=condition=Established crd/websites.example.com --timeout=60s',
        'ready=no',
        'for attempt in {1..30}; do',
        '  if names=$(kubectl api-resources --api-group=example.com -o name --request-timeout=10s) &&',
        '     [[ $names == websites.example.com ]]; then ready=yes; break; fi',
        '  sleep 2',
        'done',
        "[[ $ready == yes ]] || { echo 'websites not in discovery after 30 attempts' >&2; false; }",
      ].join('\n'),
      takeaway: 'Established says the API server accepted the CRD; a fresh discovery listing says clients can use it.',
    },
    checks: [
      {
        id: 'ckad-4-6-discovery-workflow-q1',
        prompt: 'A retry loop runs until kubectl api-resources --api-group=example.com -o name prints nothing. Why must it also check the exit status?',
        options: [
          {
            id: 'a',
            label: 'A failed call also prints nothing on stdout, so it would look like the empty answer.',
            correct: true,
            explanation: 'Correct. Only a successful call with empty output proves the group is empty.',
          },
          {
            id: 'b',
            label: 'It does not need to: api-resources never fails once the CRD exists.',
            correct: false,
            explanation: 'Network errors, timeouts and missing credentials all fail with empty stdout.',
          },
        ],
      },
    ],
    parentAnchor: 'debugging-and-discovery-workflow',
    parentSectionTitle: 'Debugging and Discovery Workflow',
    labId: CKAD_MODULE_4_6_LAB_ID,
    labUrl: CKAD_MODULE_4_6_LAB_URL,
    sources: [CRD_TASK, KUBECTL_API_RESOURCES],
  },
];

export const CKAD_MODULE_4_6_PACK: DailyPack = {
  id: 'ckad-module-4.6',
  title: 'CKAD Custom Resource Definitions',
  subtitle:
    'Eight 3–5 minute units from CKAD Module 4.6 — CRDs and custom resources, names and scope, schema rejections, unknown fields, third-party CRDs, patch types, operators and CRD deletion, and discovery readiness.',
  parentModulePath: CKAD_MODULE_4_6_PARENT_PATH,
  parentModuleTitle: CKAD_MODULE_4_6_PARENT_TITLE,
  labId: CKAD_MODULE_4_6_LAB_ID,
  labUrl: CKAD_MODULE_4_6_LAB_URL,
  units: CKAD_MODULE_4_6_UNITS,
};
