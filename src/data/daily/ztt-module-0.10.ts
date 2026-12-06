/**
 * Daily Dojo pack for Zero to Terminal Module 0.10 (What is the Cloud?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.10 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud/';
const LAB_ID = 'Explore Free Cloud Tiers';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-explore-free-cloud-tiers`;

const SECTION_RENTED = {
  anchor: 'the-cloud-is-rented-infrastructure-not-weather',
  title: 'The Cloud Is Rented Infrastructure, Not Weather',
};
const SECTION_BUILD_RENT = {
  anchor: 'build-versus-rent-the-operational-tradeoff',
  title: 'Build Versus Rent: The Operational Tradeoff',
};
const SECTION_MAPPING = {
  anchor: 'mapping-cloud-services-to-computer-parts',
  title: 'Mapping Cloud Services to Computer Parts',
};
const SECTION_KUBERNETES = {
  anchor: 'where-kubernetes-fits',
  title: 'Where Kubernetes Fits',
};

const NIST_800_145 = {
  title: 'NIST SP 800-145: The NIST Definition of Cloud Computing',
  url: 'https://csrc.nist.gov/pubs/sp/800/145/final',
};
const AWS_SHARED_RESPONSIBILITY = {
  title: 'AWS Shared Responsibility Model',
  url: 'https://aws.amazon.com/compliance/shared-responsibility-model/',
};
const AWS_SIX_ADVANTAGES = {
  title: 'Overview of Amazon Web Services: Six advantages of cloud computing',
  url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
};
const AZURE_VMS = {
  title: 'Microsoft Learn: Virtual machines in Azure',
  url: 'https://learn.microsoft.com/en-us/azure/virtual-machines/overview',
};
const EC2_CONCEPTS = {
  title: 'Amazon EC2 User Guide: What is Amazon EC2?',
  url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html',
};
const S3_WELCOME = {
  title: 'Amazon S3 User Guide: What is Amazon S3?',
  url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html',
};
const RDS_WELCOME = {
  title: 'Amazon RDS User Guide: What is Amazon RDS?',
  url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html',
};
const K8S_CONTROLLERS = {
  title: 'Kubernetes documentation: Controllers',
  url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
};
const K8S_SCHEDULER = {
  title: 'Kubernetes documentation: Kubernetes Scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-10-r2-what-you-rent',
    number: 1,
    title: 'Public, Private and Hybrid Cloud',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'With a public cloud, you rent infrastructure from a provider instead of buying and operating every physical layer yourself, and you still decide what capacity you need, where data belongs and which security boundaries matter. Cloud is broader than renting from a public provider, though. NIST names four deployment models. A public cloud is open to the general public and runs on the provider’s premises. A private cloud is for one organization, and a community cloud for a group of organizations with shared concerns; either may sit on or off premises. A hybrid cloud binds two or more of those infrastructures together, for example to move load between them.',
    workedExample: {
      title: 'Name three setups',
      language: 'text',
      code:
        'One company, cloud in its own data center          -> private cloud\n' +
        'Anyone can rent it, runs on the provider’s premises -> public cloud\n' +
        'Own private cloud + public cloud, load moves between -> hybrid cloud',
      takeaway:
        'Who the infrastructure is for, and whether separate infrastructures are bound together, decides the name, not whether a provider is involved.',
    },
    checks: [
      {
        id: 'ztt-0-10-r2-what-you-rent-q1',
        prompt:
          'A company runs a private cloud in its own data center and sends extra load to a public cloud during busy weeks. Which deployment model describes the whole setup?',
        options: [
          {
            id: 'a',
            label: 'A public cloud, because part of the capacity is rented.',
            correct: false,
            explanation:
              'Cloud is broader than renting from a public provider. Part of this setup is private, so the whole cannot be a public cloud.',
          },
          {
            id: 'b',
            label: 'A community cloud, because two clouds share the work.',
            correct: false,
            explanation:
              'A community cloud serves a group of organizations with shared concerns. Here one company joins two kinds of infrastructure.',
          },
          {
            id: 'c',
            label: 'A hybrid cloud, because two infrastructures are bound together.',
            correct: true,
            explanation:
              'A hybrid cloud binds two or more distinct infrastructures, such as a private and a public cloud, for example to move load between them.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RENTED.anchor,
    parentSectionTitle: SECTION_RENTED.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [AWS_SHARED_RESPONSIBILITY, NIST_800_145],
  },
  {
    id: 'ztt-0-10-r2-build-or-rent',
    number: 2,
    title: 'Renting Moves the Work, Not All of It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Buying servers means spending money and guessing capacity before you know how they will be used: guess high and you pay for idle machines, guess low and you run short. With cloud computing you can use as much or as little capacity as you need and scale up and down with only a few minutes’ notice. Renting does not make the operating work vanish. The provider takes the racking, power and hardware; This split is called the shared responsibility model. Your team still owns the application design, identity configuration, access policies, data protection, backups and cost controls.',
    workedExample: {
      title: 'A holiday sale',
      language: 'text',
      code:
        'Ordinary weeks:  normal traffic\n' +
        'Holiday sale:    far more traffic for a few weeks\n' +
        'Provider:        runs the data centers and the hardware\n' +
        'Your team:       adds capacity for the sale, then reduces it;\n' +
        '                 still owns access, backups and the bill',
      takeaway:
        'Rented capacity follows the peak instead of being bought for it, but access, backups and cost stay with the team.',
    },
    checks: [
      {
        id: 'ztt-0-10-r2-build-or-rent-q1',
        prompt:
          'A retail site needs far more capacity during a holiday sale than in ordinary weeks. Which plan fits, and what stays with the team?',
        options: [
          {
            id: 'a',
            label: 'Rent capacity for the sale; access, backups and costs stay with the team.',
            correct: true,
            explanation:
              'Rented capacity can grow for the sale and shrink afterwards. Under shared responsibility, access, backups and cost controls remain the team’s job.',
          },
          {
            id: 'b',
            label: 'Rent capacity for the sale; the provider then runs and secures the whole site.',
            correct: false,
            explanation:
              'This forgets shared responsibility. The provider protects its infrastructure; what the customer must do depends on the services it selects.',
          },
          {
            id: 'c',
            label: 'Buy servers sized for the yearly peak and keep them running.',
            correct: false,
            explanation:
              'Buying for the peak is itself a capacity guess made in advance, and the extra servers sit idle for the rest of the year.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_BUILD_RENT.anchor,
    parentSectionTitle: SECTION_BUILD_RENT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [AWS_SIX_ADVANTAGES, AWS_SHARED_RESPONSIBILITY],
  },
  {
    id: 'ztt-0-10-r2-map-the-service',
    number: 3,
    title: 'Every Cloud Service Has a Familiar Job',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Cloud product names are easier once you map each one to a job you already know from a single computer. Compute runs code on rented processing capacity: a virtual machine is still a computer, with CPU, memory, storage, a network interface and an operating system. Storage keeps data after a process stops. Object storage suits images, backups and large files because it is durable, reached through API requests and separated from any one server. A database stores and queries structured records, and a managed database can take part of that operating work off your team.',
    workedExample: {
      title: 'Sort a startup’s needs',
      language: 'text',
      code:
        'Run the application code     -> compute (virtual machines)\n' +
        'Keep uploaded videos         -> storage (object storage)\n' +
        'Keep customer account records -> database (managed database)',
      takeaway:
        'Each need lands in one category by the job it does, before any provider’s product name comes into it.',
    },
    checks: [
      {
        id: 'ztt-0-10-r2-map-the-service-q1',
        prompt:
          'A photo app must keep millions of uploaded images available even if a server dies, and the images are fetched through URLs. Which service fits first?',
        options: [
          {
            id: 'a',
            label: 'A larger disk on the virtual machine that runs the app.',
            correct: false,
            explanation:
              'A disk on one virtual machine ties the images to that server. Object storage is separated from any one server and reached through requests.',
          },
          {
            id: 'b',
            label: 'Object storage, kept apart from any one server.',
            correct: true,
            explanation:
              'Object storage is durable, reached through API requests and separated from any one server, which is what the images need.',
          },
          {
            id: 'c',
            label: 'A managed database, because the images are the app’s data.',
            correct: false,
            explanation:
              'A database stores and queries structured records, such as accounts or orders. Large files such as images belong in object storage.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MAPPING.anchor,
    parentSectionTitle: SECTION_MAPPING.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [AZURE_VMS, EC2_CONCEPTS, S3_WELCOME, RDS_WELCOME],
  },
  {
    id: 'ztt-0-10-r2-replacement-needs-room',
    number: 4,
    title: 'A Replacement Copy Needs Room',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Without Kubernetes, someone picks a server for each application, and when that server fails at 3 AM, a person has to move the work by hand. With Kubernetes you describe the desired state instead, for example "keep three copies of this application running". Kubernetes watches the actual state and acts when it drifts: its controllers create a replacement for a copy that is lost, and its scheduler places that replacement on a machine with room for it. Desired state does not create capacity. If no machine has room, the replacement waits until one does.',
    workedExample: {
      title: 'One server fails at 3 AM',
      language: 'text',
      code:
        'Desired: 3 copies on server-42, server-67, server-91\n' +
        '3 AM:    server-42 fails -> 2 copies running\n' +
        'Then:    a replacement copy is created\n' +
        'Room on another server?  yes -> it starts there\n' +
        '                         no  -> it waits until a server has room',
      takeaway:
        'Kubernetes restores the count by itself, but only where capacity exists, so spare room decides how quickly the third copy returns.',
    },
    checks: [
      {
        id: 'ztt-0-10-r2-replacement-needs-room-q1',
        prompt:
          'An app runs three copies on three servers. One server fails at 3 AM, and the two remaining servers are already full. What happens to the missing copy?',
        options: [
          {
            id: 'a',
            label: 'It stays missing until an engineer moves it by hand.',
            correct: false,
            explanation:
              'Moving work by hand is the situation Kubernetes replaces. Its controllers create a replacement on their own when actual state drifts from desired state.',
          },
          {
            id: 'b',
            label: 'It is squeezed onto a full server, because three are required.',
            correct: false,
            explanation:
              'Desired state does not create capacity. The scheduler places a replacement only on a machine with room for it.',
          },
          {
            id: 'c',
            label: 'A replacement is created and waits until a server has room.',
            correct: true,
            explanation:
              'Kubernetes creates the replacement, but the scheduler can place it only where it fits, so it waits for room, for example after the failed server returns.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_KUBERNETES.anchor,
    parentSectionTitle: SECTION_KUBERNETES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_SCHEDULER, K8S_CONTROLLERS],
  },
];

export const ZTT_MODULE_0_10_PACK: DailyPack = {
  id: 'ztt-module-0.10',
  title: 'What Is the Cloud?',
  subtitle: 'See the cloud as rented computers, map each service to a familiar job, and know what stays yours.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.10: What is the Cloud?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
