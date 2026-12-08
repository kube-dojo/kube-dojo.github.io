/**
 * Daily Dojo pack for Cloud Native 101 Module 1.1 (What Are Containers?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised lesson outcome, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Cloud Native 101 1.1 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/cloud-native-101/module-1.1-what-are-containers/';
const LAB_ID = 'Hands-On Exercise: Follow a Process and a File';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-follow-a-process-and-a-file`;

const SECTION_DRIFT = {
  anchor: 'the-problem-containers-solve-environment-drift',
  title: 'The Problem Containers Solve: Environment Drift',
};
const SECTION_VMS = {
  anchor: 'containers-vs-virtual-machines',
  title: 'Containers vs. Virtual Machines',
};
const SECTION_NAMESPACES = {
  anchor: 'namespaces-give-processes-separate-views',
  title: 'Namespaces give processes separate views',
};
const SECTION_CGROUPS = {
  anchor: 'control-groups-limit-resource-use',
  title: 'Control groups limit resource use',
};
const SECTION_IMAGES = {
  anchor: 'images-registries-and-tags',
  title: 'Images, Registries, and Tags',
};
const SECTION_STORAGE = {
  anchor: 'a-storage-pattern-for-replaceable-containers',
  title: 'A Storage Pattern for Replaceable Containers',
};

const WHAT_IS_A_CONTAINER = {
  title: 'Docker documentation: What is a container?',
  url: 'https://docs.docker.com/learn/content/what-is-a-container/',
};
const CONTAINER_CREATE = {
  title: 'Docker documentation: docker container create',
  url: 'https://docs.docker.com/reference/cli/docker/container/create/',
};
const MULTI_PLATFORM = {
  title: 'Docker documentation: Multi-platform builds',
  url: 'https://docs.docker.com/build/building/multi-platform/',
};
const PID_NAMESPACES = {
  title: 'Linux man-pages: pid_namespaces(7)',
  url: 'https://man7.org/linux/man-pages/man7/pid_namespaces.7.html',
};
const NETWORK_NAMESPACES = {
  title: 'Linux man-pages: network_namespaces(7)',
  url: 'https://man7.org/linux/man-pages/man7/network_namespaces.7.html',
};
const CGROUP_V2 = {
  title: 'Linux kernel documentation: Control Group v2',
  url: 'https://docs.kernel.org/admin-guide/cgroup-v2.html',
};
const RESOURCE_CONSTRAINTS = {
  title: 'Docker documentation: Resource constraints',
  url: 'https://docs.docker.com/engine/containers/resource_constraints/',
};
const IMAGE_PULL = {
  title: 'Docker documentation: docker image pull',
  url: 'https://docs.docker.com/reference/cli/docker/image/pull/',
};
const STORAGE_DRIVERS = {
  title: 'Docker documentation: Storage drivers',
  url: 'https://docs.docker.com/engine/storage/drivers/',
};
const VOLUMES = {
  title: 'Docker documentation: Volumes',
  url: 'https://docs.docker.com/engine/storage/volumes/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cn101-1-1-r2-image-and-settings',
    number: 1,
    title: 'Package the Library, Supply the Settings',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your service works on your machine and fails on a test server with the same code: the two environments have drifted apart. An image fixes the part that drifts. It is a read-only package with a filesystem and settings for starting a program, and a container is an instance created from it. Put the program and the library it needs into the image, and the program loads that library from the image’s filesystem when you run the image on a compatible Linux machine. Settings that differ between environments, such as a database address, work differently. The image can carry defaults, but you supply the real value when you create a container, so two containers from the same image can use different addresses.',
    workedExample: {
      title: 'One image, two environments',
      language: 'text',
      code:
        'image booking: program + the library it needs\n' +
        '  container on your machine     database address: your setting\n' +
        '  container on the test server  database address: the test setting\n' +
        'same image; each address is supplied when that container is created',
      takeaway:
        'Both containers load the library from the same image, and each one receives its database address when it is created, so a wrong address does not call for a new image.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-image-and-settings-q1',
        prompt:
          'Your service fails on a test server because its image lacks a library. After you add that library to the image, the service starts there but connects to the wrong database address. What do you change?',
        options: [
          {
            id: 'a',
            label: 'The image, by rebuilding it with the same build steps.',
            correct: false,
            explanation:
              'Rebuilding the same image does not change the address the container receives at startup. The address is a setting supplied when you create the container.',
          },
          {
            id: 'b',
            label: 'The application revision running on the test server.',
            correct: false,
            explanation:
              'Comparing revisions is the first check for drift, but the library now loads and the code is not the problem. The address is a setting that can differ between containers from the same image.',
          },
          {
            id: 'c',
            label: 'The database address supplied when the container is created.',
            correct: true,
            explanation:
              'The image can carry a default, but the value you supply when you create the container decides the address, and it can differ between containers from the same image.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_DRIFT.anchor,
    parentSectionTitle: SECTION_DRIFT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHAT_IS_A_CONTAINER, CONTAINER_CREATE],
  },
  {
    id: 'cn101-1-1-r2-kernel-decides',
    number: 2,
    title: 'A Container Uses the Host’s Kernel',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Before you choose between a container and a virtual machine, check what the workload needs from the kernel: the core of an operating system, which communicates with the hardware. A Linux container uses the Linux kernel of the machine running it. Its image supplies application files and libraries, but its processes still need a compatible kernel and CPU architecture. A virtual machine (VM) works differently: it provides virtual hardware and boots a guest operating system with its own kernel. So a service that needs only an application library fits in a Linux container on a suitable host, while a service that needs a kernel the host does not have needs a VM.',
    workedExample: {
      title: 'Match the requirement to the choice',
      language: 'text',
      code:
        'Needs an application library, works on the host’s Linux kernel  -> Linux container\n' +
        'Needs a custom Linux kernel patch that the host lacks           -> VM with that kernel',
      takeaway:
        'A library can travel inside an image, but a kernel requirement cannot, so a kernel the host lacks points you to a VM.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-kernel-decides-q1',
        prompt:
          'An accounting application requires a Windows kernel, and the host you have runs Linux. What should the deployment provide?',
        options: [
          {
            id: 'a',
            label: 'A container whose image includes the Windows libraries.',
            correct: false,
            explanation:
              'An image supplies files and libraries, but a container’s processes still use the host’s Linux kernel, so the Windows kernel requirement is not met.',
          },
          {
            id: 'b',
            label: 'A VM that boots a Windows guest operating system.',
            correct: true,
            explanation:
              'A VM boots a guest operating system with its own kernel, so it can give the application the Windows kernel it needs on a Linux host.',
          },
          {
            id: 'c',
            label: 'A container whose image carries its own Windows kernel.',
            correct: false,
            explanation:
              'A Linux container does not boot a kernel of its own; it uses the Linux kernel of the machine running it. Booting a guest operating system with its own kernel is what a VM does.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_VMS.anchor,
    parentSectionTitle: SECTION_VMS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHAT_IS_A_CONTAINER, MULTI_PLATFORM],
  },
  {
    id: 'cn101-1-1-r2-namespace-per-resource',
    number: 3,
    title: 'Each Namespace Separates One Resource',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You run two copies of a service in containers on one Linux machine, both listening on port 8080, and nothing conflicts. The boundary behind this is a namespace. A Linux namespace gives a group of processes its own view of a system resource. A network namespace gives processes a separate view of network interfaces and port numbers, so two containers with separate network namespaces can each listen on port 8080. A PID namespace does the same for process IDs: the first process in a new PID namespace has PID 1 there, and the same process has another PID in the enclosing namespace. Each namespace type gives a separate view of a particular resource, so name the resource first, then the boundary.',
    workedExample: {
      title: 'Two copies on one machine',
      language: 'text',
      code:
        'container A  network namespace A  listens on 8080\n' +
        'container B  network namespace B  listens on 8080\n' +
        'memory limit on each container: controls memory use, not port numbers',
      takeaway:
        'Each network namespace has its own port numbers, which is why both copies can listen on 8080; the memory limits play no part in it.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-namespace-per-resource-q1',
        prompt:
          'Inside a container, your service is the first process and has process ID 1. Seen from the machine running the container, the same process has a different ID. Which boundary explains the two numbers?',
        options: [
          {
            id: 'a',
            label: 'The container has its own PID namespace.',
            correct: true,
            explanation:
              'The first process in a new PID namespace has PID 1 there, and the same process has another PID in the enclosing namespace, so both numbers are correct views of one process.',
          },
          {
            id: 'b',
            label: 'The container has its own network namespace.',
            correct: false,
            explanation:
              'A network namespace gives processes a separate view of network interfaces and port numbers. Process IDs come from the PID namespace.',
          },
          {
            id: 'c',
            label: 'The container has its own control group.',
            correct: false,
            explanation:
              'Control groups let the kernel account for and limit resources such as CPU time and memory. They do not give a process its own process ID.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_NAMESPACES.anchor,
    parentSectionTitle: SECTION_NAMESPACES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NETWORK_NAMESPACES, PID_NAMESPACES, CGROUP_V2],
  },
  {
    id: 'cn101-1-1-r2-cpu-throttling',
    number: 4,
    title: 'Read the Symptom Before You Pick a Limit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A service in a container keeps running but gets slower as requests rise. Before you guess, name the boundary that can cause that. Linux control groups, also called cgroups, organize processes so the kernel can account for and limit resources such as CPU time and memory. The two limits show up differently. When a container hits its CPU limit, the kernel can throttle it, which means limiting when it gets CPU time: the service stays up but slows down. When a container hits its memory limit, the kernel can kill a process: memory use climbs and the service then stops. So read the symptom before you pick a limit: a slowdown while the service keeps running fits the CPU limit, and memory that climbs before the service stops fits the memory limit.',
    workedExample: {
      title: 'A report service with a 512 MiB memory limit',
      language: 'text',
      code:
        '10:00  memory 300 MiB, reports finish normally\n' +
        '10:05  memory 450 MiB, reports finish normally\n' +
        '10:07  memory reaches the limit, the process is killed, the service stops',
      takeaway:
        'Memory that climbs to the limit and a service that then stops point to the memory limit; a CPU limit would have slowed the service while it kept running.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-cpu-throttling-q1',
        prompt:
          'A worker in a container keeps running but gets slower as requests rise. Its memory use stays steady, and its CPU and memory limits are both configured. What do you check first?',
        options: [
          {
            id: 'a',
            label: 'Whether it is reaching its memory limit.',
            correct: false,
            explanation:
              'Memory use stays steady here, so the memory limit is not the first suspect. The lesson’s memory symptom is different: memory use climbs, and the kernel can kill a process at the limit.',
          },
          {
            id: 'b',
            label: 'Whether its image is missing a library that it loads.',
            correct: false,
            explanation:
              'A missing library stops the program from loading it, which is the drift problem a better image fixes. A worker that keeps running and slows under load points to a resource limit.',
          },
          {
            id: 'c',
            label: 'Whether it is hitting its CPU limit and being throttled.',
            correct: true,
            explanation:
              'With memory steady and the worker still running, the CPU limit is the first check: at that limit the kernel can throttle the worker, limiting when it gets CPU time, so it slows as requests rise.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CGROUPS.anchor,
    parentSectionTitle: SECTION_CGROUPS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [CGROUP_V2, RESOURCE_CONSTRAINTS, WHAT_IS_A_CONTAINER],
  },
  {
    id: 'cn101-1-1-r2-tag-or-digest',
    number: 5,
    title: 'Roll Back to the Image You Tested',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A rollback pulls the version tag you tested earlier and gets a different image. That is possible because of how an image reference works. A registry stores images and serves them, a repository is a named collection of images in a registry, and a tag is a label within a repository: in `docker.io/example/booking:release`, `docker.io` is the registry, `example/booking` the repository and `release` the tag. A tag can be moved to different content unless the registry enforces immutability. A digest identifies the content itself. So for a repeatable rollback, pull by the digest of the image you tested, `name@sha256:<digest>`, and you get that content even if the tag has moved.',
    workedExample: {
      title: 'Same tag, different content',
      language: 'text',
      code:
        'test:      pull example/booking:release                      -> the image you tested\n' +
        'later:     the release tag is moved to different content\n' +
        'rollback:  pull example/booking:release                      -> different content\n' +
        'rollback:  pull example/booking@sha256:<tested image digest> -> the image you tested',
      takeaway:
        'The tag followed its label to new content, while the digest still identified the image you tested.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-tag-or-digest-q1',
        prompt:
          'You tested an image and want every later deployment, including a future rollback, to get exactly that content. What should the deployment reference?',
        options: [
          {
            id: 'a',
            label: 'The digest of the image you tested.',
            correct: true,
            explanation:
              'A digest identifies content, so pulling by the tested image’s digest returns that content even if a tag is later moved.',
          },
          {
            id: 'b',
            label: 'A new tag that you point at that image.',
            correct: false,
            explanation:
              'A tag is a label, and it can be moved to different content unless the registry enforces immutability, so a new tag has the same weakness.',
          },
          {
            id: 'c',
            label: 'The version tag of the image you tested.',
            correct: false,
            explanation:
              'A tag returns whatever content it labels when you pull. Tags can be moved, so a later pull of the same tag can get a different image.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_IMAGES.anchor,
    parentSectionTitle: SECTION_IMAGES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WHAT_IS_A_CONTAINER, IMAGE_PULL],
  },
  {
    id: 'cn101-1-1-r2-storage-plan',
    number: 6,
    title: 'Keep Uploads Outside the Container',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You replace a container with a new one from the same image, and files it wrote are gone. Each container gets its own writable layer above the read-only image layers; a file created there leaves the image unchanged, and removing the container discards that layer. The replacement gets a new writable layer. That is fine for a rebuildable cache, which the service can regenerate. Files that must survive replacement, such as customer uploads, belong in a Docker volume: storage managed by Docker outside the writable layer. Mount the named volume at the path where the application actually writes those files, and mount it at the same path in each replacement container.',
    workedExample: {
      title: 'Replace a booking service',
      language: 'text',
      code:
        'rebuildable cache  -> writable layer\n' +
        'customer uploads   -> named volume mounted at the upload path\n' +
        'replace the container: the cache is rebuilt, the uploads are read from the volume',
      takeaway:
        'The uploads survive because the replacement mounts the same volume at the path the service writes to, while the cache goes with the old writable layer and is regenerated.',
    },
    checks: [
      {
        id: 'cn101-1-1-r2-storage-plan-q1',
        prompt:
          'A photo service saves the original photos people upload and builds thumbnails from them. Where should each kind of file go so a replacement container still has the originals?',
        options: [
          {
            id: 'a',
            label: 'Both in the writable layer, which the replacement container takes over from the old one.',
            correct: false,
            explanation:
              'Removing a container discards its writable layer, and the replacement gets a new one, so the originals would be lost with the old container.',
          },
          {
            id: 'b',
            label: 'Originals in a named volume mounted where the service writes them; thumbnails in the writable layer.',
            correct: true,
            explanation:
              'The volume is outside the writable layer and is mounted where the service writes, so the replacement reads the same originals, and the thumbnails can be rebuilt.',
          },
          {
            id: 'c',
            label: 'Originals in a named volume mounted at a separate data directory; thumbnails in the writable layer.',
            correct: false,
            explanation:
              'If the volume is mounted at a path the service does not write to, the uploads still land in the writable layer and are discarded with the container. The mount belongs at the upload path.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STORAGE.anchor,
    parentSectionTitle: SECTION_STORAGE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [STORAGE_DRIVERS, VOLUMES],
  },
];

export const CLOUD_NATIVE_101_MODULE_1_1_PACK: DailyPack = {
  id: 'cloud-native-101-module-1.1',
  title: 'What Are Containers?',
  subtitle: 'Package what travels, supply what differs, and name the boundary behind a container symptom.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.1: What Are Containers?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
