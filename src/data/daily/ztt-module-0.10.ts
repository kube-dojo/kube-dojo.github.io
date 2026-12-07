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
      'Your team says it is moving to the cloud, yet the company keeps its own data center too. Naming the setup starts with who the infrastructure is for. With a public cloud, you rent infrastructure from a provider instead of buying and operating every physical layer yourself, and you still decide what capacity you need, where data belongs and which security boundaries matter. NIST names four deployment models. A public cloud is open to the general public and runs on the provider’s premises. A private cloud is for one organization, and a community cloud for a group of organizations with shared concerns; either may sit on or off premises. A hybrid cloud binds two or more of those infrastructures together, for example to move load between them.',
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
          'Several hospitals share a cloud built for their common data rules, and nobody outside the group can use it. Which deployment model is this?',
        options: [
          {
            id: 'a',
            label: 'A private cloud, because outsiders cannot use it.',
            correct: false,
            explanation:
              'A private cloud is for one organization. Here several hospitals share it, which is what a community cloud is for.',
          },
          {
            id: 'b',
            label: 'A community cloud, built for a group of organizations.',
            correct: true,
            explanation:
              'A community cloud is for a group of organizations with shared concerns, such as these hospitals and their data rules, and it may sit on or off premises.',
          },
          {
            id: 'c',
            label: 'A public cloud, because a provider may operate it.',
            correct: false,
            explanation:
              'A public cloud is open to the general public, and this one is closed to outsiders. A community cloud may sit on or off a provider’s premises.',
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
      'Your team expects a holiday sale to bring far more traffic, but nobody knows how much. Buying servers means spending money and guessing capacity before you know how they will be used: guess high and you pay for idle machines, guess low and you run short. With cloud computing you can use as much or as little capacity as you need and scale up and down with only a few minutes’ notice, and you can create a small environment to test an idea and delete it before committing to a bigger design. Renting does not make the operating work vanish. The provider takes the racking, power and hardware; this split is called the shared responsibility model. Your team still owns the application design, identity configuration, access policies, data protection, backups and cost controls.',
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
          'A team wants to try a new app idea for two weeks and may drop it afterwards. Which plan fits, and what stays with the team?',
        options: [
          {
            id: 'a',
            label: 'Buy a server sized for the biggest guess, then decide.',
            correct: false,
            explanation:
              'Buying first is the capacity guess cloud computing avoids: you spend before you know how the idea will be used, or whether it will last.',
          },
          {
            id: 'b',
            label: 'Rent a small environment; the provider then owns its access and backups.',
            correct: false,
            explanation:
              'Renting does not hand over the team’s duties. Under shared responsibility the provider protects its infrastructure, while access, backups and cost controls stay with the team.',
          },
          {
            id: 'c',
            label: 'Rent a small environment, delete it after; access and costs stay theirs.',
            correct: true,
            explanation:
              'Renting lets a team create a small environment, test an idea and delete it before committing, and access, backups and cost controls remain its job.',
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
      'A startup’s list says: run the app, keep the uploaded files, keep the customer records, and the cloud console offers a long list of products. Map each product to a job you already know from a single computer. Compute runs code on rented processing capacity: a virtual machine is still a computer, with CPU, memory, storage, a network interface and an operating system. Storage keeps data after a process stops. Object storage suits images, backups and large files because it is durable, reached through API requests and separated from any one server. A database stores and queries structured records, and a managed database can take part of that operating work off your team.',
    workedExample: {
      title: 'Sort a shop’s needs',
      language: 'text',
      code:
        'Run nightly reports      -> compute (virtual machines)\n' +
        'Keep backup archives     -> storage (object storage)\n' +
        'Keep inventory records   -> database (managed database)',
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
      'Without Kubernetes, someone picks a server for each application, and when that server fails at 3 AM, a person has to move the work by hand. With Kubernetes you describe the desired state instead, for example "keep three copies of this application running". Kubernetes watches the actual state and acts when it drifts: its controllers create a replacement for a copy that is lost, and its scheduler places that replacement on a suitable machine, one that fits the app’s placement needs and has room for it. Desired state does not create capacity. If no suitable machine has room, the replacement waits, not yet placed, until the scheduler can place it, for example after the failed server returns or a new machine joins.',
    workedExample: {
      title: 'One server fails at 3 AM',
      language: 'text',
      code:
        'Desired: 3 copies on server-42, server-67, server-91\n' +
        '3 AM:    server-42 fails -> 2 copies running\n' +
        'Then:    a replacement copy is created\n' +
        'server-67 is suitable and has room -> the replacement starts there',
      takeaway:
        'Kubernetes restored the count by itself, without anyone moving work by hand, because a suitable server had room for the replacement.',
    },
    checks: [
      {
        id: 'ztt-0-10-r2-replacement-needs-room-q1',
        prompt:
          'An app should run four copies. After one of its servers fails, a replacement copy is created but waits, not yet placed. server-20 fits the app’s placement needs but is full; server-31 has plenty of room but does not fit those needs. What lets the replacement start?',
        options: [
          {
            id: 'a',
            label: 'Room on a server that fits its needs, such as server-20.',
            correct: true,
            explanation:
              'The scheduler places a replacement on a suitable machine: one that fits the app’s placement needs and has room for it. server-20 fits but is full, so the copy waits until a suitable machine has room, for example after the failed server returns or a new one joins.',
          },
          {
            id: 'b',
            label: 'Nothing more: server-31 has room, so it goes there.',
            correct: false,
            explanation:
              'Room alone is not enough. A suitable machine also has to fit the app’s placement needs, and server-31 does not, so the scheduler does not place the copy there.',
          },
          {
            id: 'c',
            label: 'A higher desired count, so Kubernetes makes room.',
            correct: false,
            explanation:
              'Desired state does not create capacity. Asking for more copies adds work that also needs room on a suitable machine; it does not free space on server-20.',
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
