import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/modern-devops/module-1.6-devsecops/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const IMAGES = {
  title: 'Kubernetes: Images',
  url: 'https://kubernetes.io/docs/concepts/containers/images/',
};
const SLSA_LEVELS = {
  title: 'SLSA: v1.1 build levels',
  url: 'https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md',
};
const POD_SECURITY_STANDARDS = {
  title: 'Kubernetes: Pod Security Standards',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
};
const POD_SECURITY_ADMISSION = {
  title: 'Kubernetes: Pod Security Admission',
  url: 'https://kubernetes.io/docs/concepts/security/pod-security-admission/',
};
const SECRETS = {
  title: 'Kubernetes: Good practices for Kubernetes Secrets',
  url: 'https://kubernetes.io/docs/concepts/security/secrets-good-practices/',
};
const RBAC = {
  title: 'Kubernetes: Role-based access control',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'md-1-6-r1-pin-the-image',
    number: 1,
    title: 'Pin the Image',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are about to run a container, and you want a later pull to stay on the image content you chose. A tag can be moved to a different image, and a digest is fixed. When the name stores both a tag and a digest, only the digest is used for the pull. Pinning a digest keeps a registry retag from changing the image content used on the same platform.',
    workedExample: {
      title: 'One tag, two stored names',
      language: 'text',
      code:
        'Object A stores nginx:1.30.8-alpine and no digest.\n' +
        'Object B stores that same tag together with a digest.\n' +
        'The registry then moves the tag to a different image.\n' +
        'Object A names a tag, and a tag can be moved.\n' +
        'Object B stores a tag and a digest, so only the digest is used for the pull.\n' +
        'That digest is fixed, on the same platform, when the registry retags.',
      takeaway:
        'You can see a moved tag change what a name with no digest points at. The name that stores a digest keeps the pull on that digest.',
    },
    checks: [
      {
        id: 'md-1-6-r1-pin-the-image-q1',
        prompt:
          'You store two image names for a worker. The first is nginx:1.30.8-alpine and no digest. The second stores that tag and a digest. The registry then moves the tag. What can the first name point at, and what does the second name use for its pull?',
        options: [
          {
            id: 'a',
            label: 'The first name points at the old image. The second pull uses the moved tag, not the digest.',
            correct: false,
            explanation:
              'You are treating the first tag as fixed. A tag can be moved to another image. The second name stores a digest, and only that digest is used for the pull.',
          },
          {
            id: 'b',
            label: 'The first name points at another image. The second pull uses its digest, not the moved tag.',
            correct: true,
            explanation:
              'You left the first name as a tag, so the move can point it at another image. Only the digest is used for the second pull. On the same platform, a registry retag does not change that content.',
          },
          {
            id: 'c',
            label: 'Both names point at the moved tag. The second pull uses the moved tag, not its digest.',
            correct: false,
            explanation:
              'You stored a digest on the second name. Only that digest is used for its pull, so the pull does not follow the moved tag.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-pin-the-image-q2',
        variantOf: 'md-1-6-r1-pin-the-image-q1',
        prompt:
          'On this platform the tag nginx:1.30.8-alpine moved, and the canary image content changed after that move. The production name stores that tag and a digest. What does the production name use for its pull, and can the production image content change on this platform?',
        options: [
          {
            id: 'a',
            label:
              'The production pull uses a digest that moved with the tag, so on this platform the production image can change.',
            correct: false,
            explanation:
              'You are treating the production digest as movable. Digests are fixed, and only that digest is used for the pull. On this platform a retag does not change that image.',
          },
          {
            id: 'b',
            label:
              'The production pull follows the moved tag, so on this platform the production image can change too.',
            correct: false,
            explanation:
              'You are letting the moved tag win the production pull. Only the stored digest is used for that pull. On this platform a retag does not change that image.',
          },
          {
            id: 'c',
            label:
              'The production pull uses only its digest, so on this platform a retag does not change the production image.',
            correct: true,
            explanation:
              'You kept the production pull on its digest. Only that digest is used for the pull, so on this platform a retag does not change that image.',
          },
        ],
      },
    ],
    parentAnchor: 'distribute-image-identity',
    parentSectionTitle: 'Distribute: image identity',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [IMAGES],
  },
  {
    id: 'md-1-6-r1-read-a-build-level',
    number: 2,
    title: 'Read a Build Level',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a build-provenance record and you want to know what tampering it focuses on. Provenance describes what entity built the artifact, what process they used, and what the inputs were. A record that shows how the package was built can prevent mistakes, and that record is trivial to bypass or forge. Build level L2 is signed provenance generated by a hosted build platform. L2 focuses on tampering after the build, and forging it requires an explicit attack. Build level L3 is a hardened build platform. L3 focuses on tampering during the build, and forging it requires exploiting a vulnerability that is beyond the capabilities of most adversaries. Matching the hosted-platform requirement does not, by itself, match the hardened-platform requirement.',
    workedExample: {
      title: 'A signed record from a hosted platform',
      language: 'text',
      code:
        'The record names the builder, the process and the inputs.\n' +
        'The record is signed.\n' +
        'A hosted build platform generated it.\n' +
        'The platform is not a hardened build platform.\n' +
        'The requirement text matches build level L2.\n' +
        'L2 focuses on tampering after the build.\n' +
        'Forging an L2 record requires an explicit attack.\n' +
        'L3 is a different requirement: a hardened build platform.\n' +
        'L1 is the record that shows how the package was built and is trivial to bypass or forge.',
      takeaway:
        'You can match signed provenance from a hosted build platform to build level L2 when that platform is not hardened. L2 focuses on tampering after the build, and forging it requires an explicit attack.',
    },
    checks: [
      {
        id: 'md-1-6-r1-read-a-build-level-q1',
        prompt:
          'You publish a library. You match its provenance to build level L2: the record is signed, a hosted build platform generated it, and it names the builder, the process and the inputs. The platform is not a hardened build platform. What does L2 focus on, and what does forging it require?',
        options: [
          {
            id: 'a',
            label: 'It focuses on mistakes in how the package was built, and forging it requires a trivial bypass.',
            correct: false,
            explanation:
              'You are describing the record that shows how the package was built. That one can prevent mistakes and is trivial to bypass or forge. You matched build level L2, signed provenance from a hosted build platform.',
          },
          {
            id: 'b',
            label: 'It focuses on tampering during the build, and forging it requires a vulnerability beyond most adversaries.',
            correct: false,
            explanation:
              'You are describing build level L3, a hardened build platform. You matched L2, and the platform is not a hardened build platform.',
          },
          {
            id: 'c',
            label: 'It focuses on tampering after the build, and forging it requires an explicit attack.',
            correct: true,
            explanation:
              'You matched build level L2: signed provenance generated by a hosted build platform, and not a hardened build platform. L2 focuses on tampering after the build, and forging it requires an explicit attack.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-read-a-build-level-q2',
        variantOf: 'md-1-6-r1-read-a-build-level-q1',
        prompt:
          'You run a service on a vendor base image. A teammate files it at build level L3 because the provenance is signed and a hosted build platform generated it. The vendor does not claim a hardened build platform, so the level they meet is L2. What does L2 focus on, and what does forging it require?',
        options: [
          {
            id: 'a',
            label: 'It focuses on tampering after the build, and forging it requires an explicit attack.',
            correct: true,
            explanation:
              'You matched build level L2, not the hardened-platform requirement. L2 focuses on tampering after the build, and forging it requires an explicit attack.',
          },
          {
            id: 'b',
            label: 'It focuses on mistakes in the build notes, and forging it requires a trivial bypass.',
            correct: false,
            explanation:
              'You would be using the bar for a record that shows how the package was built. The requirement you read is build level L2, signed provenance from a hosted build platform.',
          },
          {
            id: 'c',
            label: 'It focuses on tampering during the build, and forging it requires a vulnerability beyond most adversaries.',
            correct: false,
            explanation:
              'You would be agreeing with the L3 filing. L3 is a hardened build platform. The level they meet is L2, and the vendor does not claim a hardened platform.',
          },
        ],
      },
    ],
    parentAnchor: 'distribute-build-levels-and-attestations',
    parentSectionTitle: 'Distribute: build levels and attestations',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SLSA_LEVELS],
  },
  {
    id: 'md-1-6-r1-hostpath-under-baseline',
    number: 3,
    title: 'HostPath Under Baseline',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are admitting a Pod under the Baseline policy, and the manifest sets privileged to false. Baseline permits only an unset or false privileged field on containers, init containers and ephemeral containers. It checks HostPath separately. HostPath volumes must be forbidden, and the hostPath field must be unset. Setting privileged to false meets the privileged-container control and leaves the HostPath violation in place. The Privileged policy permits a Pod to bypass typical container isolation, and it is not the policy you are using.',
    workedExample: {
      title: 'A false privileged field and a host directory',
      language: 'text',
      code:
        'The namespace policy is Baseline.\n' +
        'The container sets privileged to false.\n' +
        'The Pod also sets a hostPath volume.\n' +
        'Baseline allows that privileged value.\n' +
        'Baseline still requires the hostPath field to be unset.\n' +
        'The field is set, so the Pod violates Baseline.',
      takeaway:
        'You can satisfy the privileged-container control and still violate Baseline, because HostPath is a separate control.',
    },
    checks: [
      {
        id: 'md-1-6-r1-hostpath-under-baseline-q1',
        prompt:
          'Your namespace uses the Baseline policy. A Pod sets privileged to false on its container and also sets a hostPath volume. Does Baseline allow this Pod?',
        options: [
          {
            id: 'a',
            label: 'Baseline allows this Pod. A false privileged field covers the hostPath volume that is set.',
            correct: false,
            explanation:
              'You met the privileged-container control. Baseline checks HostPath on its own, and a set hostPath field is still a violation. HostPath volumes must be forbidden.',
          },
          {
            id: 'b',
            label: 'Baseline rejects this Pod. The hostPath field is set, and that volume is forbidden.',
            correct: true,
            explanation:
              'You set privileged to false, which Baseline permits, and you also set a hostPath volume. The hostPath field must be unset, so the Pod still violates Baseline.',
          },
          {
            id: 'c',
            label: 'Baseline allows this Pod. This policy leaves a set hostPath volume in place.',
            correct: false,
            explanation:
              'You are thinking of the Privileged policy, which permits a Pod to bypass typical container isolation. Baseline is the policy on this namespace, and HostPath volumes must be forbidden.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-hostpath-under-baseline-q2',
        variantOf: 'md-1-6-r1-hostpath-under-baseline-q1',
        prompt:
          'Your namespace uses the Baseline policy. You add an ephemeral container with privileged set to false, and the Pod already has a hostPath volume for a node directory. A teammate says the false privileged field is enough. Does Baseline allow this Pod?',
        options: [
          {
            id: 'a',
            label: 'Baseline rejects this Pod. The hostPath field is present on the volume.',
            correct: true,
            explanation:
              'You set privileged to false on the ephemeral container, which Baseline permits for that container type. The hostPath field must be unset, so the Pod still violates Baseline.',
          },
          {
            id: 'b',
            label: 'Baseline allows this Pod. An ephemeral container skips the hostPath control.',
            correct: false,
            explanation:
              'You are leaving out a container type Baseline does cover. A false privileged field is permitted on an ephemeral container, and a set hostPath field is still a violation.',
          },
          {
            id: 'c',
            label: 'Baseline allows this Pod. A false privileged field covers the hostPath volume that is set.',
            correct: false,
            explanation:
              'You treated the two controls as one. A false privileged field meets the privileged-container control and leaves the HostPath violation in place.',
          },
        ],
      },
    ],
    parentAnchor: 'deploy-pod-security-standards',
    parentSectionTitle: 'Deploy: Pod Security Standards',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_SECURITY_STANDARDS],
  },
  {
    id: 'md-1-6-r1-enforce-and-the-deployment',
    number: 4,
    title: 'Enforce and the Deployment',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You set pod-security.kubernetes.io/enforce to baseline and apply a Deployment whose Pod template sets privileged to true. No exemption applies to the Pod creation requests. The Deployment object can be stored, because enforce is not applied to that workload resource. Enforce is applied to the Pods the controller creates. Baseline enforce rejects those privileged Pod requests. Audit and warn, when those labels are set, are applied to the workload resource itself. A stored Deployment is not evidence that enforce allowed the Pods.',
    workedExample: {
      title: 'A stored Deployment and rejected Pods',
      language: 'text',
      code:
        'The namespace label sets enforce to baseline.\n' +
        'No exemption applies to the Pod creation requests.\n' +
        'You apply a Deployment whose Pod template sets privileged to true.\n' +
        'The Deployment object is stored.\n' +
        'Enforce does not apply to that workload object.\n' +
        'The controller creates Pods from the template.\n' +
        'Baseline enforce rejects those privileged Pod requests.',
      takeaway:
        'You can see the Deployment stored while enforce still rejects the privileged Pods the controller creates.',
    },
    checks: [
      {
        id: 'md-1-6-r1-enforce-and-the-deployment-q1',
        prompt:
          'The namespace label is pod-security.kubernetes.io/enforce=baseline. No exemption applies to the Pod creation requests. You apply a Deployment whose Pod template sets privileged to true. Which object can be stored, and what happens to the Pod requests the controller makes?',
        options: [
          {
            id: 'a',
            label: 'The Deployment can be stored. Privileged Pod requests from the controller are rejected.',
            correct: true,
            explanation:
              'You applied a workload resource, and enforce is not applied to it, so the Deployment can be stored. Baseline enforce rejects the privileged Pod requests the controller makes, and no exemption applies to those Pod requests.',
          },
          {
            id: 'b',
            label: 'The Deployment is rejected. The controller does not get as far as a Pod request.',
            correct: false,
            explanation:
              'You are applying enforce to the Deployment itself. Enforce is applied to the Pods the controller creates, and the Deployment can be stored.',
          },
          {
            id: 'c',
            label: 'The Deployment can be stored. The privileged Pod requests are allowed with it.',
            correct: false,
            explanation:
              'You are reading a stored Deployment as a passed enforce decision. Enforce does not apply to the Deployment. It rejects the privileged Pod requests when no exemption applies.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-enforce-and-the-deployment-q2',
        variantOf: 'md-1-6-r1-enforce-and-the-deployment-q1',
        prompt:
          'A second namespace also sets pod-security.kubernetes.io/enforce to baseline. No exemption applies to the Pod creation requests. A Deployment whose Pod template sets privileged to true is already stored there. A teammate says the stored Deployment means enforce allowed its Pods. What did enforce do with the Deployment, and what happens to those privileged Pod requests?',
        options: [
          {
            id: 'a',
            label: 'Enforce allowed the Deployment, so the privileged Pod requests were allowed too.',
            correct: false,
            explanation:
              'You are treating the stored Deployment as the enforce decision. Enforce is not applied to the Deployment. With no exemption, it rejects the privileged Pod requests.',
          },
          {
            id: 'b',
            label: 'Enforce checked the stored Deployment and allowed it. The privileged Pod requests are rejected.',
            correct: false,
            explanation:
              'You are reading a stored Deployment as an enforce check on that workload object. Enforce is not applied to the Deployment. With no exemption on the Pod creation requests, it rejects those privileged Pod requests.',
          },
          {
            id: 'c',
            label: 'Enforce did not apply to the Deployment. The privileged Pod requests are rejected.',
            correct: true,
            explanation:
              'You can store the Deployment because enforce is not applied to that workload resource. Baseline enforce still rejects the privileged Pod requests, and no exemption applies to them.',
          },
        ],
      },
    ],
    parentAnchor: 'deploy-pod-security-admission',
    parentSectionTitle: 'Deploy: Pod Security Admission',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [POD_SECURITY_ADMISSION],
  },
  {
    id: 'md-1-6-r1-base64-and-encryption',
    number: 5,
    title: 'Base64 and Encryption',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You open a Secret manifest and see a long base64 string where the value sits. Secret values are encoded as base64 strings and are stored unencrypted by default. Base64 encoding is not an encryption method. It provides no additional confidentiality over plain text. When Secret data in etcd has to be encrypted, that protection is a separate configuration: encryption at rest. The encoding and the at-rest configuration answer different questions.',
    workedExample: {
      title: 'A long base64 string in the manifest',
      language: 'text',
      code:
        'The manifest stores the Secret value as a base64 string.\n' +
        'The encoding is not an encryption method.\n' +
        'It provides no additional confidentiality over plain text.\n' +
        'The value is stored unencrypted by default.\n' +
        'Encryption at rest is a separate configuration for the data in etcd.',
      takeaway:
        'You can see a base64 string and still be looking at data that is unencrypted by default. Encryption at rest is the separate configuration.',
    },
    checks: [
      {
        id: 'md-1-6-r1-base64-and-encryption-q1',
        prompt:
          'A Secret manifest stores its value as a long base64 string. A reviewer says that encoding means the value is encrypted. What is true of the encoding, and what protects Secret data in etcd?',
        options: [
          {
            id: 'a',
            label: 'The encoding is the encryption, so etcd needs nothing further to protect the value.',
            correct: false,
            explanation:
              'You are treating the base64 string as protection. Base64 encoding is not an encryption method, and the data is stored unencrypted by default. Encryption at rest is separate.',
          },
          {
            id: 'b',
            label: 'The encoding is not encryption. Encryption at rest is what protects the data in etcd.',
            correct: true,
            explanation:
              'You have a base64 encoding, which provides no additional confidentiality over plain text. The data is stored unencrypted by default. Encryption at rest is the separate protection for etcd.',
          },
          {
            id: 'c',
            label: 'The encoding hides the value. That hidden form is the encryption that protects data in etcd.',
            correct: false,
            explanation:
              'You are giving the encoding a confidentiality gain it does not have. It provides no additional confidentiality over plain text, and it is not the etcd protection.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-base64-and-encryption-q2',
        variantOf: 'md-1-6-r1-base64-and-encryption-q1',
        prompt:
          'You retrieve a stored Secret through the API, and its data field is a base64 string. You have not read the copy in etcd. A teammate says the default storage is encrypted because the field is base64. What is true of the encoding, and what is the separate protection for the data in etcd?',
        options: [
          {
            id: 'a',
            label: 'The encoding is the encryption. Default storage is protected because the field is base64.',
            correct: false,
            explanation:
              'You are treating the base64 field as protection. Base64 encoding is not an encryption method, and the data is stored unencrypted by default. Encryption at rest is separate.',
          },
          {
            id: 'b',
            label: 'The encoding hides the value. That hidden form is the encryption for the data in etcd.',
            correct: false,
            explanation:
              'You are giving the encoding a confidentiality gain it does not have. It provides no additional confidentiality over plain text, and it is not the etcd protection.',
          },
          {
            id: 'c',
            label: 'The encoding provides no confidentiality. Encryption at rest protects the data in etcd, and default storage is unencrypted.',
            correct: true,
            explanation:
              'You can see base64 in the API data field. That encoding provides no additional confidentiality over plain text. The data is stored unencrypted by default. Encryption at rest is the separate protection for the data in etcd.',
          },
        ],
      },
    ],
    parentAnchor: 'runtime-secrets-and-access',
    parentSectionTitle: 'Runtime: Secrets and access',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SECRETS],
  },
  {
    id: 'md-1-6-r1-cluster-admin-scope',
    number: 6,
    title: 'Scope of cluster-admin',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are reading two bindings that both name cluster-admin, and you want the scope of each. A RoleBinding to cluster-admin gives full control over every resource in the binding namespace, including the namespace itself. A ClusterRoleBinding to cluster-admin gives full control over every resource in the cluster and in all namespaces. The role name is the same on both. The binding kind is what sets the scope. Full control in a namespace is not full control in the cluster.',
    workedExample: {
      title: 'The same role on two binding kinds',
      language: 'text',
      code:
        'A RoleBinding names cluster-admin in namespace shop.\n' +
        'That binding gives full control over every resource in shop, including shop itself.\n' +
        'A ClusterRoleBinding names cluster-admin for the same account.\n' +
        'That binding gives full control over every resource in the cluster and in all namespaces.\n' +
        'Both bindings name cluster-admin.\n' +
        'The binding kind is the difference in scope.',
      takeaway:
        'You tell the scope from the binding kind. The shared role name does not make the RoleBinding cluster-wide.',
    },
    checks: [
      {
        id: 'md-1-6-r1-cluster-admin-scope-q1',
        prompt:
          'A pipeline account has two bindings, and both name cluster-admin. One is a RoleBinding in namespace shop. The other is a ClusterRoleBinding. Someone says both cover the whole cluster because the role name contains "cluster". What does the RoleBinding control, and what does the ClusterRoleBinding control?',
        options: [
          {
            id: 'a',
            label: 'Both bindings give full control in the cluster and in all namespaces.',
            correct: false,
            explanation:
              'You are using the role name as the scope. The RoleBinding gives full control in namespace shop, including the namespace itself. The ClusterRoleBinding covers the cluster and all namespaces.',
          },
          {
            id: 'b',
            label: 'The RoleBinding covers shop, including shop. The ClusterRoleBinding covers the cluster and all namespaces.',
            correct: true,
            explanation:
              'You have two binding kinds for the same role. The RoleBinding covers namespace shop, including the namespace itself. The ClusterRoleBinding gives full control in the cluster and in all namespaces.',
          },
          {
            id: 'c',
            label: 'The RoleBinding covers the cluster and all namespaces. The ClusterRoleBinding covers shop, including shop.',
            correct: false,
            explanation:
              'You have the two scopes reversed. A RoleBinding to cluster-admin stays in its namespace, including the namespace itself. A ClusterRoleBinding is the cluster-wide grant.',
          },
        ],
      },
      {
        id: 'md-1-6-r1-cluster-admin-scope-q2',
        variantOf: 'md-1-6-r1-cluster-admin-scope-q1',
        prompt:
          'During an incident your account has to delete namespace billing itself and has to delete a Pod in namespace payments. The account has a RoleBinding to cluster-admin in billing and a ClusterRoleBinding to cluster-admin. What can the RoleBinding cover in this incident, and what can the ClusterRoleBinding cover?',
        options: [
          {
            id: 'a',
            label: 'The RoleBinding covers deleting namespace billing itself. The ClusterRoleBinding covers the Pod in payments and all namespaces.',
            correct: true,
            explanation:
              'You can match each binding kind to its scope. The RoleBinding gives full control in billing, including that namespace. The ClusterRoleBinding gives full control in all namespaces, so it covers the Pod in payments.',
          },
          {
            id: 'b',
            label: 'Both bindings cover the Pod in payments and all namespaces. The role name sets both scopes.',
            correct: false,
            explanation:
              'You are letting the role name decide both scopes. The ClusterRoleBinding is the cluster-wide grant. The RoleBinding stays in billing, including that namespace.',
          },
          {
            id: 'c',
            label: 'The RoleBinding covers the Pod in payments and all namespaces. The ClusterRoleBinding covers deleting namespace billing itself.',
            correct: false,
            explanation:
              'You swapped the binding kinds. The RoleBinding stays in billing, including that namespace. The ClusterRoleBinding covers all namespaces, including the Pod in payments.',
          },
        ],
      },
    ],
    parentAnchor: 'runtime-secrets-and-access',
    parentSectionTitle: 'Runtime: Secrets and access',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RBAC],
  },
];

export const MODERN_DEVOPS_MODULE_1_6_PACK: DailyPack = {
  id: 'modern-devops-module-1.6',
  title: 'Security Practices (DevSecOps)',
  subtitle: 'Practice decisions about image names, build provenance, Pod admission, Secret storage and binding scope.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.6: Security Practices (DevSecOps)',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
