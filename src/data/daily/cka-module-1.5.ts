/**
 * Daily Dojo pack: eight units derived from CKA Module 1.5 (CRDs & Operators - Extending Kubernetes),
 * renewed for Kubernetes 1.37 (#2280). Registered in registry.ts. Unit ids are saved-progress keys: keep them stable.
 * Facts here must stay consistent with the parent module; each unit's parentAnchor is a heading id there.
 */

import type { DailyPack, DailyUnit } from './types';

export const CKA_MODULE_1_5_PARENT_PATH = '/k8s/cka/part1-cluster-architecture/module-1.5-crds-operators/';
export const CKA_MODULE_1_5_PARENT_TITLE = 'Module 1.5: CRDs & Operators - Extending Kubernetes';
export const CKA_MODULE_1_5_LAB_ID = 'cka-1.5-crds-operators';
export const CKA_MODULE_1_5_LAB_URL = 'https://killercoda.com/kubedojo/scenario/cka-1.5-crds-operators';

const CUSTOM_RESOURCES = {
  title: 'Kubernetes Docs: Custom Resources',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/',
};
const CRD_TASK = {
  title: 'Kubernetes Docs: Extend the Kubernetes API with CustomResourceDefinitions',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/',
};
const CRD_VALIDATION_RULES = {
  title: 'Kubernetes Docs: CRD validation rules',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#validation-rules',
};
const CRD_RATCHETING = {
  title: 'Kubernetes Docs: CRD validation ratcheting',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#validation-ratcheting',
};
const CRD_VERSIONING = {
  title: 'Kubernetes Docs: Versions in CustomResourceDefinitions',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/',
};
const STORAGE_VERSION_MIGRATION = {
  title: 'Kubernetes Docs: Storage Version Migration',
  url: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/storage-version-migration/',
};
const OPERATOR_PATTERN = {
  title: 'Kubernetes Docs: Operator pattern',
  url: 'https://kubernetes.io/docs/concepts/extend-kubernetes/operator/',
};
const CONTROLLERS = {
  title: 'Kubernetes Docs: Controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};
const OWNERS_DEPENDENTS = {
  title: 'Kubernetes Docs: Owners and Dependents',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/',
};
const FINALIZERS = {
  title: 'Kubernetes Docs: Finalizers',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/',
};
const FIELD_SELECTORS = {
  title: 'Kubernetes Docs: Field Selectors',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/',
};
const AUTHORIZATION = {
  title: 'Kubernetes Docs: Authorization (checking API access)',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/authorization/',
};

export const CKA_MODULE_1_5_UNITS: readonly DailyUnit[] = [
  {
    id: 'cka-1-5-api-not-behavior',
    number: 1,
    title: 'Place the Symptom: Discovery, Validation, or Controller',
    estimatedMinutes: 3,
    reviewMinutes: 2,
    idea:
      'A CustomResourceDefinition teaches the API server a new type: discovery, schema validation, storage in etcd, RBAC verbs and watches. It does not schedule anything or create Pods. Behavior comes from a controller, often called an operator, that watches the custom resources and creates ordinary objects. That split gives you three first questions. If kubectl says it has no match for a kind, the type is not installed or not yet served, so check discovery. If the API server rejects the object with a field path, the CRD schema is enforcing its contract. If the object is accepted but nothing follows, the controller path is broken: its Deployment, logs, RBAC, or the status it writes. Name the layer before you run the next command.',
    workedExample: {
      title: 'Three apply symptoms, three layers',
      language: 'text',
      code: [
        'no matches for kind "Website" ...  ensure CRDs are installed first  -> discovery: is the CRD installed and Established?',
        'The Website "x" is invalid: spec.replicas: ...                       -> validation: read the CRD schema and rules',
        'website.stable.example.com/x created, but no child objects appear   -> controller: Deployment, logs, RBAC, status',
      ].join('\n'),
      takeaway:
        'An accepted custom resource proves only that the API server stored it; it says nothing about whether any controller acted on it.',
    },
    checks: [
      {
        id: 'cka-1-5-api-not-behavior-q1',
        prompt: 'A Database custom resource is accepted, but no StatefulSet ever appears. Where do you look first?',
        options: [
          {
            id: 'a',
            label: 'The kube-scheduler logs, because it must place the database Pods.',
            correct: false,
            explanation: 'No Pods exist yet. The scheduler only places Pods that some controller has already created.',
          },
          {
            id: 'b',
            label: 'The operator: its Deployment, logs, RBAC, and the status it writes on the resource.',
            correct: true,
            explanation:
              'Correct. The API server stored a valid object, so the missing work belongs to the controller that should reconcile it.',
          },
          {
            id: 'c',
            label: 'The CRD schema, because the object must have been invalid.',
            correct: false,
            explanation: 'An invalid object is rejected with a field error and never stored. This one was accepted.',
          },
        ],
      },
    ],
    parentAnchor: 'custom-resources-extend-the-api-not-the-scheduler',
    parentSectionTitle: 'Custom Resources Extend the API, Not the Scheduler',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CUSTOM_RESOURCES, OPERATOR_PATTERN],
  },
  {
    id: 'cka-1-5-crd-anatomy',
    number: 2,
    title: 'Read a CRD Name, Versions, and Scope at a Glance',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A CRD must be named <plural>.<group>, for example websites.stable.example.com, matching spec.names.plural and spec.group, or the API server refuses it. Each entry in spec.versions can be served, exactly one is the storage version, and with apiextensions.k8s.io/v1 each version carries a structural OpenAPI schema. spec.scope has no default in v1: Namespaced or Cluster is always written down. The CRD object itself is cluster-scoped. A new type is usable once the CRD condition Established is true and discovery lists it, so wait for that before applying custom resources. On a Kubernetes 1.37 API server, kubectl get crd shows NAME, SCOPE, VERSIONS with (storage) on the storage version, and CREATED AT; the wide output adds GROUP, KIND, SHORTNAMES and ESTABLISHED.',
    workedExample: {
      title: 'Install a CRD and prove the type exists',
      language: 'bash',
      code: [
        'kubectl apply -f website-crd.yaml',
        'kubectl wait --for=condition=Established crd/websites.stable.example.com --timeout=60s',
        'kubectl get crd websites.stable.example.com',
        '# NAME                          SCOPE        VERSIONS      CREATED AT',
        '# websites.stable.example.com   Namespaced   v1(storage)   2026-11-30T09:00:00Z',
        'kubectl api-resources --api-group=stable.example.com',
      ].join('\n'),
      takeaway:
        'Wait for Established and check discovery before you apply custom resources; most "no matches for kind" errors in scripts are ordering problems.',
    },
    checks: [
      {
        id: 'cka-1-5-crd-anatomy-q1',
        prompt: 'Which metadata.name is valid for a CRD with group backup.example.com and plural backups?',
        options: [
          {
            id: 'a',
            label: 'backups.backup.example.com',
            correct: true,
            explanation: 'Correct. The name is the plural followed by the group, which keeps discovery unambiguous.',
          },
          {
            id: 'b',
            label: 'Backup.backup.example.com/v1',
            correct: false,
            explanation: 'The kind and version are not part of the name; the API server expects <plural>.<group>.',
          },
          {
            id: 'c',
            label: 'backup',
            correct: false,
            explanation: 'A bare singular name does not match the required <plural>.<group> form, so the CRD is refused.',
          },
        ],
      },
    ],
    parentAnchor: 'anatomy-of-a-customresourcedefinition',
    parentSectionTitle: 'Anatomy of a CustomResourceDefinition',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CRD_TASK],
  },
  {
    id: 'cka-1-5-reconcile-loop',
    number: 3,
    title: 'Follow One Pass of the Reconciliation Loop',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'An operator repeats one loop: watch for a change, read the desired state from the custom resource, compare it with what exists, act, and write what it observed to status. Each pass must be idempotent, because watches reconnect and retries repeat work. Editing spec increments metadata.generation; a controller records the generation it acted on in status.observedGeneration, so a lag between the two means the latest spec has not been processed. Child objects usually name the custom resource in metadata.ownerReferences, and the garbage collector deletes them after the owner is gone. Owner references cannot cross namespaces: a namespaced owner must live in the same namespace as its dependent. A hand edit of a child is reverted on the next pass, because the custom resource, not the child, is the source of truth.',
    workedExample: {
      title: 'Is the controller caught up?',
      language: 'bash',
      code: [
        "kubectl get website shop -o jsonpath='{.metadata.generation} {.status.observedGeneration}{\"\\n\"}'",
        '# 4 3   -> the controller has not processed the latest spec yet',
        "kubectl get configmap shop-site -o jsonpath='{.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name}{\"\\n\"}'",
        '# Website/shop   -> deleted by garbage collection after shop is deleted',
      ].join('\n'),
      takeaway:
        'Compare generation with observedGeneration before reading conditions: stale status describes an older spec.',
    },
    checks: [
      {
        id: 'cka-1-5-reconcile-loop-q1',
        prompt: 'You scale an operator-managed Deployment from 2 to 5 by hand, and minutes later it is back at 2. What happened?',
        options: [
          {
            id: 'a',
            label: 'The operator reconciled the child back to the replica count in its custom resource.',
            correct: true,
            explanation: 'Correct. The custom resource is the desired state; change its field to make the new count stick.',
          },
          {
            id: 'b',
            label: 'The Deployment controller rejected the manual edit.',
            correct: false,
            explanation: 'The Deployment controller would keep 5 replicas. Another controller wrote 2 back from its own source of truth.',
          },
        ],
      },
    ],
    parentAnchor: 'operators-turn-custom-resources-into-work',
    parentSectionTitle: 'Operators Turn Custom Resources Into Work',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CONTROLLERS, OPERATOR_PATTERN, OWNERS_DEPENDENTS],
  },
  {
    id: 'cka-1-5-install-operator',
    number: 4,
    title: 'Install an Operator in Dependency Order',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'Installing an operator is an ordering problem. The CRDs must be Established before any custom resource that uses them. The controller Deployment must be running before anything reconciles. Any validating, mutating or conversion webhook the operator ships must be ready before the API server calls it, or requests for its custom resources fail at admission or conversion. Pin the version you install instead of a moving latest URL, so a reinstall during recovery gives you the same CRDs and controller. Configuration lives in two places: the operator settings on its Deployment, a ConfigMap, chart values or a configuration resource, which decide things such as the namespaces it watches, and the custom resources it reconciles. Before blaming the operator for a missing child object, test what its ServiceAccount may do with kubectl auth can-i --as.',
    workedExample: {
      title: 'Verify an install step by step',
      language: 'bash',
      code: [
        'kubectl wait --for=condition=Established crd/certificates.cert-manager.io --timeout=60s',
        'kubectl -n cert-manager rollout status deployment/cert-manager --timeout=180s',
        'kubectl -n cert-manager rollout status deployment/cert-manager-webhook --timeout=180s',
        'kubectl auth can-i create secrets -n default \\',
        '  --as=system:serviceaccount:cert-manager:cert-manager',
      ].join('\n'),
      takeaway:
        'Check each dependency in order, CRDs, controller, webhook, then permissions, and stop at the first one that is not ready.',
    },
    checks: [
      {
        id: 'cka-1-5-install-operator-q1',
        prompt:
          'An operator is running and its CRDs are established, but it ignores a valid custom resource in namespace team-b. What should you check next?',
        options: [
          {
            id: 'a',
            label: 'Which namespaces the operator is configured to watch, and its RBAC in team-b.',
            correct: true,
            explanation:
              'Correct. Operator settings can limit the watched namespaces, and missing RBAC blocks it from reading or writing there.',
          },
          {
            id: 'b',
            label: 'Delete and recreate the CRD so the operator notices the resource.',
            correct: false,
            explanation: 'Deleting the CRD deletes every custom resource of that type. The type is already served correctly.',
          },
        ],
      },
    ],
    parentAnchor: 'installing-and-configuring-an-operator',
    parentSectionTitle: 'Installing and Configuring an Operator',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [OPERATOR_PATTERN, CRD_TASK, AUTHORIZATION],
  },
  {
    id: 'cka-1-5-structural-schema',
    number: 5,
    title: 'Read Schema Errors, Defaults, and Unknown Fields',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A structural schema gives every field a type, so the API server can validate, default and prune every object the same way. OpenAPI keywords such as minimum, maximum, enum, pattern and required reject a bad object with a field path, the rejected value and the broken rule. Defaults fill absent fields on the request, on read from etcd and after mutating admission, but only inside a parent that exists, so default fields under spec need a spec. Undeclared fields are pruned before storage unless a subtree sets x-kubernetes-preserve-unknown-fields. kubectl apply and create default to --validate=strict, so a typo is rejected as an unknown field instead of being dropped silently. Since Kubernetes 1.36 the API server also enforces the range of numeric formats such as int32.',
    workedExample: {
      title: 'Four rejections, four field paths',
      language: 'text',
      code: [
        'spec.replicas: Invalid value: 15: spec.replicas in body should be less than or equal to 10',
        'spec.tier: Unsupported value: "staging": supported values: "dev", "prod"',
        'strict decoding error: unknown field "spec.colour"',
        'spec.url: Required value',
      ].join('\n'),
      takeaway:
        'Each error names the field and the rule; compare it with kubectl explain on the resource before you touch the controller.',
    },
    checks: [
      {
        id: 'cka-1-5-structural-schema-q1',
        prompt: 'kubectl apply fails with strict decoding error: unknown field "spec.colour". What is the right fix?',
        options: [
          {
            id: 'a',
            label: 'Correct the field name to one the schema declares.',
            correct: true,
            explanation: 'Correct. The schema has no colour field, so strict validation rejected it. kubectl explain shows the real fields.',
          },
          {
            id: 'b',
            label: 'Re-run with --validate=false so the object is stored as written.',
            correct: false,
            explanation: 'The API server would prune colour before storage, so the value you meant to set would silently disappear.',
          },
        ],
      },
    ],
    parentAnchor: 'structural-schemas-defaulting-and-pruning',
    parentSectionTitle: 'Structural Schemas, Defaulting, and Pruning',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CRD_TASK],
  },
  {
    id: 'cka-1-5-cel-rules',
    number: 6,
    title: 'Write CEL Rules and Tighten Schemas Safely',
    estimatedMinutes: 5,
    reviewMinutes: 3,
    idea:
      'x-kubernetes-validations holds CEL rules, stable since Kubernetes 1.29, for checks that relate fields. self is the value where the rule sits, and rules see only the current object. message is a fixed error; messageExpression builds it with CEL and wins when both are set. reason picks FieldValueInvalid, the default, Forbidden, Required or Duplicate. fieldPath reports the error at a field below the rule. A rule that uses oldSelf is a transition rule and runs only on updates, so self == oldSelf makes a field immutable. Validation ratcheting, GA since 1.33, accepts an update that is still invalid if every invalid part was left unchanged. It does not cover transition rules or new required fields, so tightening a maximum is safe while adding a required field breaks updates.',
    workedExample: {
      title: 'A cross-field rule reported on one field',
      language: 'yaml',
      code: [
        'spec:',
        '  type: object',
        '  x-kubernetes-validations:',
        '    - rule: "self.tier != \'prod\' || self.replicas >= 2"',
        '      messageExpression: "\'prod websites need at least 2 replicas, got \' + string(self.replicas)"',
        '      fieldPath: .replicas',
        '# rejected as: spec.replicas: Invalid value: prod websites need at least 2 replicas, got 1',
      ].join('\n'),
      takeaway: 'Use fieldPath so the error points at the field the user must change, not at the object that holds the rule.',
    },
    checks: [
      {
        id: 'cka-1-5-cel-rules-q1',
        prompt:
          'You lower maximum on spec.replicas from 10 to 6. An existing object stores 8. Which update does the API server still accept?',
        options: [
          {
            id: 'a',
            label: 'Adding a label while spec.replicas stays 8.',
            correct: true,
            explanation: 'Correct. Ratcheting accepts the update because the invalid field was not changed by it.',
          },
          {
            id: 'b',
            label: 'Changing spec.replicas from 8 to 9.',
            correct: false,
            explanation: 'The update touches the invalid field, so the new maximum applies and the request is rejected.',
          },
        ],
      },
    ],
    parentAnchor: 'cel-validation-rules-and-ratcheting',
    parentSectionTitle: 'CEL Validation Rules and Ratcheting',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CRD_VALIDATION_RULES, CRD_RATCHETING],
  },
  {
    id: 'cka-1-5-status-columns-selectors',
    number: 7,
    title: 'Split Spec from Status and Make kubectl get Useful',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'With the status subresource enabled, writes to the main resource ignore status, writes to /status ignore everything else, and metadata.generation grows only when spec changes. Controllers write observed state with kubectl patch --subresource=status, or the API equivalent, so users cannot overwrite it by accident. The scale subresource maps specReplicasPath and statusReplicasPath so kubectl scale works on the custom resource; an autoscaler also needs labelSelectorPath. additionalPrinterColumns choose what kubectl get shows; once you define them, the default AGE column is gone unless you add it back. Field selectors always work on metadata.name and metadata.namespace, and on up to eight fields listed in selectableFields, GA since Kubernetes 1.32. Any other field fails with field label not supported.',
    workedExample: {
      title: 'Status, scale, and a selectable field',
      language: 'bash',
      code: [
        'kubectl patch website shop --subresource=status --type=merge -p \'{"status":{"phase":"Pending"}}\'',
        'kubectl scale website shop --replicas=5',
        'kubectl get websites --field-selector spec.tier=prod',
        'kubectl get websites --field-selector spec.url=https://shop.example.com',
        '# error: ... field label not supported: spec.url',
      ].join('\n'),
      takeaway:
        'If a status value refuses to change, check which endpoint you wrote to; if a field selector fails, check selectableFields.',
    },
    checks: [
      {
        id: 'cka-1-5-status-columns-selectors-q1',
        prompt:
          'A user runs kubectl patch with a merge patch that sets status.phase on a custom resource whose CRD enables the status subresource. What happens?',
        options: [
          {
            id: 'a',
            label: 'The request succeeds, but status is unchanged because the main resource ignores status.',
            correct: true,
            explanation: 'Correct. Only writes to the /status subresource can change status, which protects what the controller observed.',
          },
          {
            id: 'b',
            label: 'Status changes and metadata.generation increases.',
            correct: false,
            explanation: 'Status is ignored on the main resource, and generation never grows for status or metadata changes.',
          },
        ],
      },
    ],
    parentAnchor: 'printer-columns-field-selectors-and-subresources',
    parentSectionTitle: 'Printer Columns, Field Selectors, and Subresources',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [CRD_TASK, FIELD_SELECTORS],
  },
  {
    id: 'cka-1-5-finalizers-deletion',
    number: 8,
    title: 'Diagnose Deletion That Never Finishes',
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea:
      'A finalizer is a domain-qualified string in metadata.finalizers that blocks deletion until a controller finishes cleanup. The first delete only sets metadata.deletionTimestamp; finalizers can then be removed but not added, and the object goes away when the list is empty. If the controller that owns a finalizer is gone, the object stays terminating. A CRD uses the same mechanism: its customresourcecleanup.apiextensions.k8s.io finalizer deletes every custom resource first, refuses new creates meanwhile, and shows a Terminating condition with reason InstanceDeletionInProgress or InstanceDeletionCheck while instances remain. Versions have a lifecycle too: status.storedVersions lists every version ever stored, and Kubernetes 1.37 makes StorageVersionMigration GA, which rewrites stored objects and then drops the old version from that list.',
    workedExample: {
      title: 'Why is this CRD still here?',
      language: 'bash',
      code: [
        'kubectl get crd websites.stable.example.com \\',
        '  -o jsonpath=\'{range .status.conditions[?(@.type=="Terminating")]}{.reason}: {.message}{"\\n"}{end}\'',
        '# InstanceDeletionInProgress: CustomResource deletion is in progress',
        'kubectl get websites -A -o jsonpath=\'{range .items[*]}{.metadata.name} {.metadata.finalizers}{"\\n"}{end}\'',
        '# held ["stable.example.com/cleanup"]',
      ].join('\n'),
      takeaway:
        'Find the finalizer and its owner first; remove it only after confirming that the cleanup it stands for has happened.',
    },
    checks: [
      {
        id: 'cka-1-5-finalizers-deletion-q1',
        prompt: 'While a CRD is terminating, which request for one of its custom resources does the API server refuse?',
        options: [
          {
            id: 'a',
            label: 'Creating a new custom resource of that type.',
            correct: true,
            explanation: 'Correct. Creates fail with "create not allowed while custom resource definition is terminating".',
          },
          {
            id: 'b',
            label: 'Patching an existing custom resource to remove its finalizer.',
            correct: false,
            explanation: 'Updates are still allowed, which is how a stuck instance can be released so the CRD can finish.',
          },
        ],
      },
    ],
    parentAnchor: 'deletion-finalizers-and-versions',
    parentSectionTitle: 'Deletion, Finalizers, and Versions',
    labId: CKA_MODULE_1_5_LAB_ID,
    labUrl: CKA_MODULE_1_5_LAB_URL,
    sources: [FINALIZERS, CRD_TASK, CRD_VERSIONING, STORAGE_VERSION_MIGRATION],
  },
];

export const CKA_MODULE_1_5_PACK: DailyPack = {
  id: 'cka-module-1.5',
  title: 'CKA CRDs and Operators',
  subtitle:
    'Eight 3–5 minute units from CKA Module 1.5 — CRD anatomy and discovery, schemas and CEL rules, status and field selectors, operator install and reconciliation, and finalizers.',
  parentModulePath: CKA_MODULE_1_5_PARENT_PATH,
  parentModuleTitle: CKA_MODULE_1_5_PARENT_TITLE,
  labId: CKA_MODULE_1_5_LAB_ID,
  labUrl: CKA_MODULE_1_5_LAB_URL,
  units: CKA_MODULE_1_5_UNITS,
};
