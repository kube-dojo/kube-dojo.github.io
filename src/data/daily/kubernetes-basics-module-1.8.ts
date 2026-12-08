/**
 * Daily Dojo pack for Kubernetes Basics Module 1.8 (YAML for Kubernetes), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order. Every idea,
 * example, correct option and explanation rests on SUPPORTED claims of the accepted Kubernetes Basics 1.8
 * claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_FUNDAMENTALS = {
  anchor: '1-yaml-fundamentals-for-infrastructure',
  title: '1. YAML Fundamentals for Infrastructure',
};
const SECTION_MULTILINE = {
  anchor: 'multi-line-strings-the--and--operators',
  title: 'Multi-Line Strings: The `|` and `>` Operators',
};
const SECTION_ANATOMY = {
  anchor: '2-the-anatomy-of-a-kubernetes-manifest',
  title: '2. The Anatomy of a Kubernetes Manifest',
};
const SECTION_PATTERNS = {
  anchor: '4-common-yaml-patterns-in-kubernetes',
  title: '4. Common YAML Patterns in Kubernetes',
};
const SECTION_MULTI_RESOURCE = {
  anchor: '5-multi-resource-files',
  title: '5. Multi-resource files',
};
const SECTION_VALIDATION = {
  anchor: '6-client-side-and-server-side-validation',
  title: '6. Client-side and server-side validation',
};

const K8S_SOURCE = 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0';

const YAML_SPEC = { title: 'YAML Ain’t Markup Language version 1.2.2', url: 'https://yaml.org/spec/1.2.2/' };
const RFC7468 = {
  title: 'RFC 7468: Textual Encodings of PKIX, PKCS, and CMS Structures',
  url: 'https://www.rfc-editor.org/rfc/rfc7468.html',
};
const CONFIGMAP = {
  title: 'Kubernetes documentation: ConfigMaps',
  url: 'https://kubernetes.io/docs/concepts/configuration/configmap/',
};
const SECRET_API = {
  title: 'Kubernetes API reference: Secret',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/',
};
const KUBERNETES_API = {
  title: 'Kubernetes documentation: The Kubernetes API',
  url: 'https://kubernetes.io/docs/concepts/overview/kubernetes-api/',
};
const API_CONCEPTS = {
  title: 'Kubernetes documentation: Kubernetes API Concepts',
  url: 'https://kubernetes.io/docs/reference/using-api/api-concepts/',
};
const CONFIGMAP_API = {
  title: 'Kubernetes API reference: ConfigMap',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/',
};
const SERVICE_API = {
  title: 'Kubernetes API reference: Service',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/',
};
const DEPLOYMENT_API = {
  title: 'Kubernetes API reference: Deployment',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/',
};
const POD_API = {
  title: 'Kubernetes API reference: Pod',
  url: 'https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/',
};
const OBJECTS = {
  title: 'Kubernetes documentation: Objects In Kubernetes',
  url: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/',
};
const CRD_VERSIONING = {
  title: 'Kubernetes documentation: Versions in CustomResourceDefinitions',
  url: 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/',
};
const CONTROLLER = {
  title: 'Kubernetes documentation: Controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};
const CONFIGURE_POD_CONFIGMAP = {
  title: 'Kubernetes documentation: Configure a Pod to Use a ConfigMap',
  url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/',
};
const VALIDATING_ADMISSION_POLICY = {
  title: 'Kubernetes documentation: Validating Admission Policy',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/',
};
const DEBUG_PODS = {
  title: 'Kubernetes documentation: Debug Pods',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/',
};
const KUBECTL_APPLY = {
  title: 'kubectl reference: kubectl apply',
  url: 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/',
};
const YAML_CONVERTER = {
  title: 'Kubernetes v1.37.0 source: sigs.k8s.io/yaml converter',
  url: `${K8S_SOURCE}/vendor/sigs.k8s.io/yaml/yaml.go`,
};
const CORE_TYPES = {
  title: 'Kubernetes v1.37.0 source: core/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/core/v1/types.go`,
};
const APPS_TYPES = {
  title: 'Kubernetes v1.37.0 source: apps/v1 API types',
  url: `${K8S_SOURCE}/staging/src/k8s.io/api/apps/v1/types.go`,
};
const META_ERRORS = {
  title: 'Kubernetes v1.37.0 source: API meta errors',
  url: `${K8S_SOURCE}/staging/src/k8s.io/apimachinery/pkg/api/meta/errors.go`,
};
const RESOURCE_MAPPER = {
  title: 'Kubernetes v1.37.0 source: cli-runtime resource mapper',
  url: `${K8S_SOURCE}/staging/src/k8s.io/cli-runtime/pkg/resource/mapper.go`,
};
const CORE_VALIDATION = {
  title: 'Kubernetes v1.37.0 source: core API validation',
  url: `${K8S_SOURCE}/pkg/apis/core/validation/validation.go`,
};
const RESOURCE_VISITOR = {
  title: 'Kubernetes v1.37.0 source: cli-runtime resource visitor',
  url: `${K8S_SOURCE}/staging/src/k8s.io/cli-runtime/pkg/resource/visitor.go`,
};
const APPLY_CMD = {
  title: 'Kubernetes v1.37.0 source: kubectl apply',
  url: `${K8S_SOURCE}/staging/src/k8s.io/kubectl/pkg/cmd/apply/apply.go`,
};
const FACTORY_CLIENT_ACCESS = {
  title: 'Kubernetes v1.37.0 source: kubectl client access',
  url: `${K8S_SOURCE}/staging/src/k8s.io/kubectl/pkg/cmd/util/factory_client_access.go`,
};
const YAML_V2_DECODE = {
  title: 'Kubernetes v1.37.3 source: go.yaml.in/yaml/v2 decoder',
  url: 'https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/vendor/go.yaml.in/yaml/v2/decode.go',
};

const units: readonly DailyUnit[] = [
  {
    id: 'k8s-basics-1-8-r1-quotes-set-the-type',
    number: 1,
    title: 'Quotes Can Change the Type',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You are writing a manifest value that looks like a number, and the Kubernetes field expects a string. In YAML, a scalar is a single value such as 8080, true or "production", and quotes can affect its type: YAML reads an unquoted 2 as an integer and a quoted "2" as a string. The YAML converter used by Kubernetes can also interpret unquoted yes and no as booleans. So the value YAML hands over can have a different type from the one the field expects, and a field validation error can point to that wrong type. When a field expects a string, quoting values that look like numbers or booleans keeps them strings.',
    workedExample: {
      title: 'One string field, two spellings',
      language: 'text',
      code:
        '# a field that expects a string\n' +
        'setting: 2      ->  YAML reads an integer: the wrong type for this field\n' +
        'setting: "2"    ->  YAML reads a string: the type the field expects',
      takeaway:
        'The quotes are the difference between the two lines, and they decide whether YAML hands the field an integer or the string it expects.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-quotes-set-the-type-q1',
        prompt:
          'A Kubernetes field expects a string, and you write its value as 2 with no quotes. What type does YAML give the value, and what does that mean for the field?',
        options: [
          {
            id: 'a',
            label: 'A string, as a field value in a manifest is text',
            correct: false,
            explanation:
              'YAML reads an unquoted 2 as an integer and a quoted "2" as a string, so the quotes, not the manifest, make the value a string.',
          },
          {
            id: 'b',
            label: 'An integer, as quotes are what make a string',
            correct: true,
            explanation:
              'Without quotes, YAML reads 2 as an integer, so a field that expects a string gets the wrong type, and a field validation error can point to it.',
          },
          {
            id: 'c',
            label: 'A string, as quotes matter for yes and no',
            correct: false,
            explanation:
              'Quotes matter for numbers too: YAML reads an unquoted 2 as an integer and a quoted "2" as a string. The converter used by Kubernetes can also read unquoted yes and no as booleans.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_FUNDAMENTALS.anchor,
    parentSectionTitle: SECTION_FUNDAMENTALS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [YAML_SPEC, YAML_CONVERTER, VALIDATING_ADMISSION_POLICY, API_CONCEPTS, DEBUG_PODS, META_ERRORS, YAML_V2_DECODE],
  },
  {
    id: 'k8s-basics-1-8-r1-literal-or-folded',
    number: 2,
    title: 'Literal Versus Folded',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'You are putting a certificate into a Secret\'s stringData, and its line breaks have to survive. stringData accepts string input for a Secret, and a block scalar lets you write that string over several lines. A literal block scalar (|) preserves line breaks. A folded block scalar (>) replaces line breaks between ordinary adjacent lines with spaces; blank and more-indented lines have separate folding rules. PEM text has line-oriented boundaries, so folding can change it even when the YAML parses, and | preserves the certificate\'s line structure.',
    workedExample: {
      title: 'The same certificate lines, folded and literal',
      language: 'text',
      code:
        '# under a Secret\'s stringData\n' +
        'cert: >                      cert: |\n' +
        '  BEGIN CERTIFICATE line       BEGIN CERTIFICATE line\n' +
        '  base64 line                  base64 line\n' +
        '  END CERTIFICATE line         END CERTIFICATE line\n' +
        '->  one line, joined by spaces  ->  three lines, as written',
      takeaway:
        'With > and three adjacent lines at the same indentation, the line breaks become spaces and the PEM text changes; with | the lines stay as written.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-literal-or-folded-q1',
        prompt:
          'A Secret\'s stringData holds a PEM certificate written with the folded operator >. Its lines are adjacent, nonblank and at the same indentation. What happens to the line breaks between them?',
        options: [
          {
            id: 'a',
            label: 'They become spaces, which changes the text',
            correct: true,
            explanation:
              'Folding replaces line breaks between ordinary adjacent lines with spaces, so the PEM text changes even though the YAML parses. The literal operator | preserves them.',
          },
          {
            id: 'b',
            label: 'They cause a parse error in the Secret',
            correct: false,
            explanation:
              'A folded block scalar is valid YAML, and stringData accepts string input. Folding changes the text even when the YAML parses.',
          },
          {
            id: 'c',
            label: 'They stay, as > changes how the file looks',
            correct: false,
            explanation:
              'The folded operator changes the value itself: line breaks between ordinary adjacent lines become spaces.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTILINE.anchor,
    parentSectionTitle: SECTION_MULTILINE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CONFIGMAP, YAML_SPEC, SECRET_API, RFC7468],
  },
  {
    id: 'k8s-basics-1-8-r1-version-kind-and-nesting',
    number: 3,
    title: 'Where a Valid Manifest Still Fails',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your manifest is valid YAML, yet the request fails, and you need to find the field at fault. Two checks come in order. First, kubectl uses API discovery to map group, version and kind to a resource endpoint. apiVersion gives the API group and version: apps/v1 means group apps, version v1, and the core group uses v1 for Pods, Services and ConfigMaps. kind is the object type within that version, and a Deployment belongs to apps/v1, so a wrong pair such as v1 and Deployment can fail before the client submits an object. Then the body needs the right shape. In a Deployment, the Pod template has its own spec, and the container image field belongs under spec.template.spec.containers[] in a container entry. Putting image directly under the Deployment\'s spec can yield valid YAML, and a field validation error can point to an unknown field.',
    workedExample: {
      title: 'A Deployment fragment, two places to fail',
      language: 'text',
      code:
        'apiVersion: v1        <- with kind Deployment, discovery can fail before submission\n' +
        'kind: Deployment         (a Deployment belongs to apps/v1)\n' +
        'spec:\n' +
        '  image: nginx        <- valid YAML, but image belongs in\n' +
        '                         spec.template.spec.containers[], in a container entry',
      takeaway:
        'The pair is checked first, when kubectl looks up the endpoint; the image\'s place in the body matters once the object is sent. A full Deployment spec also declares replicas and a selector.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-version-kind-and-nesting-q1',
        prompt:
          'You apply a manifest with kubectl. It starts with apiVersion: v1 and kind: Deployment, and the rest of it is a correct Deployment. Where can the request fail first?',
        options: [
          {
            id: 'a',
            label: 'In server validation, after it is submitted',
            correct: false,
            explanation:
              'A wrong pair such as v1 and Deployment can fail in discovery, before the client submits an object, so it can fail before server validation is reached.',
          },
          {
            id: 'b',
            label: 'Nowhere, as kind already implies the group',
            correct: false,
            explanation:
              'kind is the object type within the API version. A Deployment belongs to apps/v1, and kubectl maps group, version and kind together.',
          },
          {
            id: 'c',
            label: 'In discovery, before it is submitted',
            correct: true,
            explanation:
              'Kubectl uses API discovery to map group, version and kind to a resource endpoint, so the wrong pair can fail before the client submits the object.',
          },
        ],
      },
      {
        id: 'k8s-basics-1-8-r1-version-kind-and-nesting-q2',
        prompt: 'You are adding an image to a Deployment manifest. Where does a container\'s image field belong?',
        options: [
          {
            id: 'a',
            label: 'Directly under the Deployment\'s own spec',
            correct: false,
            explanation:
              'That placement can yield valid YAML, but the container image field belongs under spec.template.spec.containers[] in a container entry.',
          },
          {
            id: 'b',
            label: 'In a container entry in the template\'s spec',
            correct: true,
            explanation:
              'The Pod template has its own spec, and the container image field belongs under spec.template.spec.containers[] in a container entry.',
          },
          {
            id: 'c',
            label: 'Under the template\'s spec, next to containers',
            correct: false,
            explanation:
              'The image is a field of each container, so it goes inside a container entry in the containers sequence, not beside it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_ANATOMY.anchor,
    parentSectionTitle: SECTION_ANATOMY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      KUBERNETES_API,
      CONFIGMAP_API,
      SERVICE_API,
      DEPLOYMENT_API,
      POD_API,
      API_CONCEPTS,
      OBJECTS,
      CRD_VERSIONING,
      META_ERRORS,
      RESOURCE_MAPPER,
      APPS_TYPES,
      CORE_TYPES,
      YAML_SPEC,
      CONFIGMAP,
      VALIDATING_ADMISSION_POLICY,
      DEBUG_PODS,
      YAML_V2_DECODE,
    ],
  },
  {
    id: 'k8s-basics-1-8-r1-names-that-must-match',
    number: 4,
    title: 'Names That Have to Match',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Your manifest connects a container to a volume, and a typo in one name would still look like tidy YAML. In a Pod\'s spec, the volumes list names each volume, and a container mounts one through an entry in its volumeMounts with a name and a mountPath. The mount\'s name must match a volume name in the Pod. A mismatch can parse as YAML and fail API validation, so a file that parses can still be refused by the API.',
    workedExample: {
      title: 'A Pod fragment: a mount that names its volume',
      language: 'yaml',
      code:
        'spec:\n' +
        '  containers:\n' +
        '  - name: app-container\n' +
        '    volumeMounts:\n' +
        '    - name: config-store      # matches the volume below\n' +
        '      mountPath: /etc/config\n' +
        '  volumes:\n' +
        '  - name: config-store\n' +
        '    configMap:\n' +
        '      name: my-app-config\n' +
        '# a mount named config here would match no volume: it can parse and still fail API validation',
      takeaway:
        'Inside the Pod\'s spec, the mount refers to the volume by the name config-store; a mount name that matches no volume can parse as YAML and still fail API validation.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-names-that-must-match-q1',
        prompt:
          'You apply a Pod manifest with kubectl. A container\'s volumeMounts entry uses the name config, and the Pod declares one volume, named config-store. The rest of the manifest is correct. What happens to the request?',
        options: [
          {
            id: 'a',
            label: 'The YAML parser rejects it at the mount\'s name',
            correct: false,
            explanation:
              'The mismatch can parse as YAML. The text is well formed; the problem is that the mount names no volume in the Pod.',
          },
          {
            id: 'b',
            label: 'API validation can reject the unmatched name',
            correct: true,
            explanation:
              'The mount\'s name must match a volume name in the Pod, and a mismatch can parse as YAML and fail API validation.',
          },
          {
            id: 'c',
            label: 'The API accepts it and skips the unmatched mount',
            correct: false,
            explanation:
              'The mount\'s name must match a volume name in the Pod, and a mismatch can fail API validation.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PATTERNS.anchor,
    parentSectionTitle: SECTION_PATTERNS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_API, CORE_TYPES, CORE_VALIDATION, YAML_SPEC],
  },
  {
    id: 'k8s-basics-1-8-r1-accepted-is-not-running',
    number: 5,
    title: 'Accepted Is Not Running',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'Your one file holds a ConfigMap, a Deployment and a Service, and you want to know what a successful apply proves. A YAML stream can hold several documents, and a line containing --- starts the next one, with each document keeping its own kind, name and body. Kubectl reads the documents in order and applies their objects separately. Controllers reconcile accepted objects asynchronously, and a Pod that references a required ConfigMap cannot start while that ConfigMap is missing. A successful Deployment request tells you that the API accepted the Deployment object. Putting required inputs before workloads gives the input a chance to exist when the Pod starts, and after a partial failure, the objects that were accepted are the ones to check.',
    workedExample: {
      title: 'A Deployment ahead of its ConfigMap',
      language: 'text',
      code:
        'document 1   Deployment web, its Pods require ConfigMap app-config\n' +
        '             ->  request succeeds: the API accepted the Deployment\n' +
        '             ->  while app-config is missing, its Pods cannot start\n' +
        'document 2   ConfigMap app-config  ->  accepted next, in its own request',
      takeaway:
        'The accepted Deployment does not show that its Pods run, since they need the ConfigMap; with the ConfigMap first, the input has a chance to exist when they start.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-accepted-is-not-running-q1',
        prompt:
          'You apply one file with kubectl. It starts with a Deployment and ends with the ConfigMap that its Pods require, and the Deployment request succeeds. What does that success show?',
        options: [
          {
            id: 'a',
            label: 'That the Pods of the Deployment have started',
            correct: false,
            explanation:
              'A Pod that references a required ConfigMap cannot start while that ConfigMap is missing, and controllers reconcile accepted objects asynchronously.',
          },
          {
            id: 'b',
            label: 'That kubectl applied the file as one unit',
            correct: false,
            explanation:
              'Kubectl reads the documents in order and applies their objects separately, so each document succeeds or fails as its own object.',
          },
          {
            id: 'c',
            label: 'That the API accepted the Deployment',
            correct: true,
            explanation:
              'A successful Deployment request tells you that the API accepted the Deployment object. Whether its Pods can start depends on the required ConfigMap.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MULTI_RESOURCE.anchor,
    parentSectionTitle: SECTION_MULTI_RESOURCE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      OBJECTS,
      RESOURCE_VISITOR,
      YAML_SPEC,
      CONTROLLER,
      CONFIGURE_POD_CONFIGMAP,
      APPLY_CMD,
      DEPLOYMENT_API,
    ],
  },
  {
    id: 'k8s-basics-1-8-r1-which-dry-run',
    number: 6,
    title: 'What Each Dry Run Checks',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want to preview a change and need to know which checks the preview actually ran. A parse error points to the YAML text; a discovery error can point to the apiVersion and kind pair; a field validation error can point to an unknown field, wrong type or another schema constraint; and an admission rejection can identify a cluster policy. With client dry run, kubectl prepares the object locally. It can contact the API server for discovery or schema information, but it skips submitting the object through server-side field validation and admission. With server dry run, the API server processes authorization, defaulting, validation and admission without persisting the object.',
    workedExample: {
      title: 'Two previews of the same file',
      language: 'bash',
      code:
        'kubectl apply --dry-run=client -f dojo-app.yaml   # local preparation, no admission\n' +
        'kubectl apply --dry-run=server -f dojo-app.yaml   # validation and admission, not persisted',
      takeaway:
        'The server dry run sends the object through validation and admission, which the client dry run skips, so a cluster policy can reject it there without the object being stored.',
    },
    checks: [
      {
        id: 'k8s-basics-1-8-r1-which-dry-run-q1',
        prompt:
          'A client dry run passes. The real request is then rejected by an admission policy that requires a label. Why did the preview miss it?',
        options: [
          {
            id: 'a',
            label: 'Client dry run does not reach admission',
            correct: true,
            explanation:
              'Client dry run skips submitting the object through server-side field validation and admission. Server dry run reaches admission without persisting the object.',
          },
          {
            id: 'b',
            label: 'Admission checks run after the object is stored',
            correct: false,
            explanation:
              'Admission runs before the object is persisted: a server dry run reaches admission without persisting the object.',
          },
          {
            id: 'c',
            label: 'The label is a parse error client dry run ignores',
            correct: false,
            explanation:
              'A parse error points to the YAML text, and a rejection that identifies a cluster policy comes from admission, which client dry run skips.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_VALIDATION.anchor,
    parentSectionTitle: SECTION_VALIDATION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      VALIDATING_ADMISSION_POLICY,
      API_CONCEPTS,
      DEBUG_PODS,
      META_ERRORS,
      YAML_V2_DECODE,
      KUBECTL_APPLY,
      APPLY_CMD,
      FACTORY_CLIENT_ACCESS,
    ],
  },
];

export const KUBERNETES_BASICS_MODULE_1_8_PACK: DailyPack = {
  id: 'kubernetes-basics-module-1.8',
  title: 'YAML for Kubernetes',
  subtitle: 'Read what YAML hands to the API, find the field at fault, and know what each preview checks.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.8: YAML for Kubernetes',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
