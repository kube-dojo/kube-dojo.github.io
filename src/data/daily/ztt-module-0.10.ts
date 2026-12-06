import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud/';
const LAB_ID = 'Explore Free Cloud Tiers';
const LAB_URL = MODULE_PATH + '#hands-on-exercise-explore-free-cloud-tiers';

const CLOUD_DEPLOYMENT = {
  title: 'AWS cloud and hybrid deployment models',
  url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html',
};
const CLOUD_CAPACITY = {
  title: 'AWS cloud computing and capacity planning',
  url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
};
const COMPUTE = {
  title: 'Amazon EC2 virtual servers',
  url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html',
};
const OBJECT_STORAGE = {
  title: 'Amazon S3 buckets and objects',
  url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html',
};
const STOPPED_INSTANCE = {
  title: 'Amazon EC2 resources and charges after stopping an instance',
  url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html',
};
const REPLICAS = {
  title: 'Kubernetes ReplicaSet',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
};
const SCHEDULER = {
  title: 'Kubernetes scheduler',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-10-choose-capacity',
    number: 1,
    title: 'Choose Where a Workload Runs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Buying servers means estimating capacity before you know how much people will use. A public cloud gives you capacity to provision as demand changes. A hybrid deployment connects cloud resources to resources that stay outside the cloud. Start by writing down what must stay where and which part of the workload needs room to change.',
    workedExample: {
      title: 'Separate the demo from the system it depends on',
      language: 'text',
      code: 'Illustrative scenario\nDemo web app:       runs on rented capacity\nExisting database:  stays in the company data center\nApp dependency:     reaches the database over a connection',
      takeaway:
        'The demo uses rented capacity while keeping its dependency in the data center. The connection between the two environments makes the setup hybrid.',
    },
    checks: [
      {
        id: 'ztt-0-10-choose-capacity-q1',
        prompt: 'A team keeps its database on site and connects it to a new application in a public cloud. How should the team describe the combined setup?',
        options: [
          { id: 'a', label: 'Hybrid, because it connects cloud resources with resources outside that cloud.', correct: true, explanation: 'The application and its dependency are in different environments and work together over a connection.' },
          { id: 'b', label: 'Entirely in the public cloud, because the new application runs there.', correct: false, explanation: 'That describes one part of the setup. The connected database still runs on site.' },
        ],
      },
    ],
    parentAnchor: 'build-versus-rent-the-operational-tradeoff',
    parentSectionTitle: 'Build Versus Rent: The Operational Tradeoff',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CLOUD_CAPACITY, CLOUD_DEPLOYMENT],
  },
  {
    id: 'ztt-0-10-map-compute-and-storage',
    number: 2,
    title: 'Map Compute and Storage to a Workload',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A virtual machine supplies a computer for running software. It has processing capacity, memory, storage and a network interface. Object storage gives software a place to put and retrieve named objects through API requests. A workload can use both services. Identify which part needs to run code and which part needs to keep bytes available.',
    workedExample: {
      title: 'Give a photo app two separate jobs',
      language: 'text',
      code: 'Illustrative photo app\nGenerate a thumbnail  → run the image code on a virtual machine\nKeep the finished file → put the bytes in an object storage bucket',
      takeaway:
        'The virtual machine runs the image code. The bucket stores the generated file so the application can retrieve it by name later.',
    },
    checks: [
      {
        id: 'ztt-0-10-map-compute-and-storage-q1',
        prompt: 'A report generator must execute code and make its finished PDF available later. Which design assigns each job to the right service?',
        options: [
          { id: 'a', label: 'Run the generator on a virtual machine and save the PDF in object storage.', correct: true, explanation: 'The machine runs the generator. Object storage keeps the completed PDF for later API retrieval.' },
          { id: 'b', label: 'Upload the generator to an object bucket and expect the bucket to run it.', correct: false, explanation: 'Uploading creates a stored object. The generator still needs compute to execute.' },
        ],
      },
    ],
    parentAnchor: 'mapping-cloud-services-to-computer-parts',
    parentSectionTitle: 'Mapping Cloud Services to Computer Parts',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [COMPUTE, OBJECT_STORAGE],
  },
  {
    id: 'ztt-0-10-check-retained-charges',
    number: 3,
    title: 'Check What a Stopped VM Still Costs',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Check the bill per resource when you stop a practice server. For an Amazon EC2 instance, stopping the instance ends its instance usage charges. Storage volumes and associated Elastic IP addresses can still incur charges. The console state answers what the instance is doing. The provider billing rules answer what the remaining resources can cost.',
    workedExample: {
      title: 'Inventory a stopped test instance',
      language: 'text',
      code: 'Illustrative EC2 test\nInstance compute: stopped\nEBS volume:       retained for tomorrow\nElastic IP:       still associated',
      takeaway:
        'Include the volume and the address in the cost check. Decide whether you need each one after the test and verify how it is billed.',
    },
    checks: [
      {
        id: 'ztt-0-10-check-retained-charges-q1',
        prompt: 'You stop an EC2 test instance overnight and keep its EBS volume for the morning. Which conclusion follows?',
        options: [
          { id: 'a', label: 'The retained volume can still incur storage charges.', correct: true, explanation: 'EC2 instance usage and the EBS storage volume are separate billing items.' },
          { id: 'b', label: 'Stopping the instance pauses all charges for its volume as well.', correct: false, explanation: 'The volume remains allocated. The instance state alone gives no basis for assuming zero storage charges.' },
        ],
      },
    ],
    parentAnchor: 'pay-as-you-go-changes-the-budget-and-the-failure-mode',
    parentSectionTitle: 'Pay-As-You-Go Changes the Budget and the Failure Mode',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [STOPPED_INSTANCE],
  },
  {
    id: 'ztt-0-10-check-replacement-capacity',
    number: 4,
    title: 'Check Capacity for a Replacement Pod',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A Kubernetes ReplicaSet keeps track of how many Pods should exist. If a Pod is lost, the controller can create a replacement. The scheduler then needs a node that can run it. Check the desired count, the running count and whether a suitable node has room. Those observations tell you whether creating a replacement and placing it have both succeeded.',
    workedExample: {
      title: 'Follow a three-copy app after a node fails',
      language: 'text',
      code: 'Illustrative cluster\nDesired Pods:   3\nRunning Pods:   2\nReplacement:    waiting for a suitable node\nAvailable room: no node can fit the replacement',
      takeaway:
        'The controller has requested the third Pod. The scheduler can place it when a node fits, for example after capacity becomes available.',
    },
    checks: [
      {
        id: 'ztt-0-10-check-replacement-capacity-q1',
        prompt: 'A replacement Pod exists and every eligible node is full. Which check addresses the placement problem?',
        options: [
          { id: 'a', label: 'Check whether any eligible node can make enough room for the Pod.', correct: true, explanation: 'The desired count already caused a replacement. A suitable node with room is the missing condition.' },
          { id: 'b', label: 'Increase the desired replica count so that the scheduler places the waiting Pod.', correct: false, explanation: 'Requesting additional Pods does not add node capacity for the Pod that already waits.' },
        ],
      },
    ],
    parentAnchor: 'where-kubernetes-fits',
    parentSectionTitle: 'Where Kubernetes Fits',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [REPLICAS, SCHEDULER],
  },
];

export const ZTT_MODULE_0_10_PACK: DailyPack = {
  id: 'ztt-module-0.10',
  title: 'What Is the Cloud?',
  subtitle: 'Choose where a workload runs, check retained costs, and reason about replacement capacity.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.10: What is the Cloud?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
