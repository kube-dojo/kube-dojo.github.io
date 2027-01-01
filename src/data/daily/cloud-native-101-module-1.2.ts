/**
 * Daily Dojo pack for Cloud Native 101 Module 1.2 (Docker Fundamentals), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). One unit per practised idea, in lesson order.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * Cloud Native 101 1.2 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/cloud-native-101/module-1.2-docker-fundamentals/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_BUILD = {
  anchor: 'image-build-patterns',
  title: 'Image build patterns',
};
const SECTION_RUN = {
  anchor: 'starting-observing-and-replacing-containers',
  title: 'Starting, observing, and replacing containers',
};
const SECTION_CHOOSE = {
  anchor: 'choosing-between-docker-compose-and-kubernetes',
  title: 'Choosing between Docker, Compose, and Kubernetes',
};

const BUILD_CACHE = {
  title: 'Docker documentation: Docker build cache',
  url: 'https://docs.docker.com/build/cache/',
};
const BUILD_CACHE_OPTIMIZE = {
  title: 'Docker documentation: Optimize cache usage in builds',
  url: 'https://docs.docker.com/build/cache/optimize/',
};
const DOCKERFILE_REFERENCE = {
  title: 'Docker documentation: Dockerfile reference',
  url: 'https://docs.docker.com/reference/dockerfile/',
};
const MAN_OPEN = {
  title: 'Linux manual page: open(2)',
  url: 'https://man7.org/linux/man-pages/man2/open.2.html',
};
const MAN_PATH_RESOLUTION = {
  title: 'Linux manual page: path_resolution(7)',
  url: 'https://man7.org/linux/man-pages/man7/path_resolution.7.html',
};
const PORT_PUBLISHING = {
  title: 'Docker documentation: Port publishing and mapping',
  url: 'https://docs.docker.com/engine/network/port-publishing/',
};
const DOCKER_PORT = {
  title: 'Docker CLI reference: docker container port',
  url: 'https://docs.docker.com/reference/cli/docker/container/port/',
};
const DOCKER_PS = {
  title: 'Docker CLI reference: docker container ls',
  url: 'https://docs.docker.com/reference/cli/docker/container/ls/',
};
const DOCKER_LOGS = {
  title: 'Docker CLI reference: docker container logs',
  url: 'https://docs.docker.com/reference/cli/docker/container/logs/',
};
const DOCKER_CONTAINER_INSPECT = {
  title: 'Docker CLI reference: docker container inspect',
  url: 'https://docs.docker.com/reference/cli/docker/container/inspect/',
};
const DOCKER_TOP = {
  title: 'Docker CLI reference: docker container top',
  url: 'https://docs.docker.com/reference/cli/docker/container/top/',
};
const DOCKER_EXEC = {
  title: 'Docker CLI reference: docker container exec',
  url: 'https://docs.docker.com/reference/cli/docker/container/exec/',
};
const STORAGE_DRIVERS = {
  title: 'Docker documentation: Storage drivers',
  url: 'https://docs.docker.com/engine/storage/drivers/',
};
const DOCKER_RUN = {
  title: 'Docker CLI reference: docker container run',
  url: 'https://docs.docker.com/reference/cli/docker/container/run/',
};
const COMPOSE_SERVICES = {
  title: 'Docker documentation: Compose file services',
  url: 'https://docs.docker.com/reference/compose-file/services/',
};
const COMPOSE_NETWORKING = {
  title: 'Docker documentation: Networking in Compose',
  url: 'https://docs.docker.com/compose/how-tos/networking/',
};
const K8S_DEPLOYMENT = {
  title: 'Kubernetes documentation: Deployments',
  url: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'cn101-1-2-r1-dependency-step-first',
    number: 1,
    title: 'Put the Dependency Step First',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You edit one line of your app and rebuild, and you want the dependency installation to come from the cache. Docker reuses a build step from its cache when the instruction and the files it depends on have not changed since the last build. When a step’s files change, that step runs again, and so do the steps after it. So instruction order matters. If your app has dependencies, copy the dependency file and install from it before you copy the source code. An edit to the app then leaves the installation step’s inputs unchanged, and Docker can reuse the cached installation. If you copy the whole project first, the same edit changes that early copy, and the installation runs again.',
    workedExample: {
      title: 'The same edit, two instruction orders',
      language: 'text',
      code:
        'Order A   copy all project files -> install dependencies\n' +
        'Order B   copy dependency file -> install dependencies -> copy app\n' +
        '\n' +
        'You edit only the app.\n' +
        'Order A   the first copy changed, so the installation runs again\n' +
        'Order B   installation inputs unchanged, so it can be reused',
      takeaway:
        'The edit is the same in both orders, but only Order B copies the app after the installation step, so only Order B can reuse the cached installation.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-dependency-step-first-q1',
        prompt:
          'You already built an image from a Dockerfile that has earlier steps before it copies the dependency file, installs from it, and copies the app. A teammate adds a dependency to that file and leaves the earlier steps, the Dockerfile, and the app alone. What happens on the next build using the build cache?',
        options: [
          {
            id: 'a',
            label: 'Docker reuses the installation, since the app is unchanged.',
            correct: false,
            explanation:
              'The app does not feed the installation step; the dependency file does. That file changed, so its copy step and the steps after it run again.',
          },
          {
            id: 'b',
            label: 'The installation runs again, since its input changed.',
            correct: true,
            explanation:
              'The changed dependency file invalidates its copy step, and Docker then runs the installation again, even though the app code is unchanged.',
          },
          {
            id: 'c',
            label: 'The whole build runs again from the base image.',
            correct: false,
            explanation:
              'Steps whose instruction and files are unchanged can still come from the cache. The rerun starts at the step whose files changed, the dependency copy.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_BUILD.anchor,
    parentSectionTitle: SECTION_BUILD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BUILD_CACHE_OPTIMIZE, BUILD_CACHE],
  },
  {
    id: 'cn101-1-2-r1-non-root-cannot-save',
    number: 2,
    title: 'A Non-Root App That Cannot Save',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The Dockerfile `USER` instruction sets the default user when the container runs. When you run an app as an assigned non-root user, Linux checks permissions for that process’s user and group. Creating a new file requires both search permission along the path and write access to its parent directory, so an app that reads its code without trouble can still fail when it saves a report. A privileged process might bypass ordinary access checks, so switching the app to root might get past the error, but the container would stop running the app under its assigned user. Checking ownership and permissions and adjusting access on the directory leaves the `USER` setting unchanged, so the app keeps running under its assigned user.',
    workedExample: {
      title: 'Reading works, saving fails',
      language: 'text',
      code:
        'Dockerfile           USER 10001:10001\n' +
        'Read /app/app.py     works\n' +
        'Save /reports/a.txt  fails\n' +
        'Check                user 10001 can traverse the path to /reports/a.txt, but may not write in /reports',
      takeaway:
        'User 10001 can traverse the path to /reports/a.txt and only lacks write access in /reports, so adjusting write access on /reports fixes the save while leaving USER 10001:10001 unchanged.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-non-root-cannot-save-q1',
        prompt:
          'An app now runs as an assigned non-root user. It reads its code fine, but fails when saving a new report: that user can traverse the path to the new report, yet may not write in the report directory. What do you change?',
        options: [
          {
            id: 'a',
            label: 'Run the app as root again so the save succeeds.',
            correct: false,
            explanation:
              'A privileged process might bypass ordinary access checks, so switching to root might let the save work, but the container would stop running the app under its assigned user. Adjusting access on the report directory leaves the `USER` setting unchanged.',
          },
          {
            id: 'b',
            label: 'Make the app’s code files writable by its user.',
            correct: false,
            explanation:
              'Reading the code already works. Creating a new file checks write access to the parent directory the file goes into, so the code files are not where the save fails.',
          },
          {
            id: 'c',
            label: 'Give its user write access to the target directory.',
            correct: true,
            explanation:
              'Creating a new file checks write access to its parent directory. Since the user can already traverse the path and lacks only write access in the report directory, granting it lets the app save while keeping its assigned user.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_BUILD.anchor,
    parentSectionTitle: SECTION_BUILD.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DOCKERFILE_REFERENCE, MAN_OPEN, MAN_PATH_RESOLUTION],
  },
  {
    id: 'cn101-1-2-r1-follow-the-port',
    number: 3,
    title: 'Follow the Request Through the Port',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A published port mapping has a host side and a container side. With `-p 127.0.0.1:18082:8000`, the client on your machine contacts host port 18082, and Docker forwards the request to port 8000 in the container. The app must listen on that container port. So read the mapping host side first, container side second: your request goes to the host port, and the app listens on the container port. When a request from your machine fails, check the mapping before you change the app. `docker port` shows which host address and port Docker published for a container port, which tells you where the request belongs.',
    workedExample: {
      title: 'A teammate published a different host port',
      language: 'text',
      code:
        'Started with          -p 127.0.0.1:18090:8000\n' +
        'Request to 18082     fails\n' +
        'docker port ... 8000/tcp\n' +
        '127.0.0.1:18090',
      takeaway:
        'The request belongs on host port 18090, and the app already listens on 8000 inside the container, so the request changes, not the app.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-follow-the-port-q1',
        prompt:
          'Your notes say to request `127.0.0.1:18082`, but this time you start the container on your machine with `-p 127.0.0.1:18085:8000`. The app inside listens on port 8000. Which address do you request from your machine to reach this container?',
        options: [
          {
            id: 'a',
            label: '`127.0.0.1:8000`',
            correct: false,
            explanation:
              'Port 8000 is the container side of the mapping, where the app listens. From your machine you contact the host side, 18085, and Docker forwards to 8000.',
          },
          {
            id: 'b',
            label: '`127.0.0.1:18082`',
            correct: false,
            explanation:
              '18082 is the port from your notes, but this container published 8000 on host port 18085, as `docker port` would show.',
          },
          {
            id: 'c',
            label: '`127.0.0.1:18085`',
            correct: true,
            explanation:
              'The first port in the mapping is the host port. Your request goes to host port 18085, and Docker forwards it to port 8000 in the container.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RUN.anchor,
    parentSectionTitle: SECTION_RUN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [PORT_PUBLISHING, DOCKER_PORT],
  },
  {
    id: 'cn101-1-2-r1-exited-container-evidence',
    number: 4,
    title: 'Evidence From an Exited Container',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your app container exited a second after it started, and you want to know why. Until it is removed, an exited container is not gone: `docker ps -a` still lists it and shows that it exited. You can read its logs and inspect it, but `docker exec` needs a running container, because it runs a new command inside one. So start with the evidence that survives the exit. `docker logs` shows what the process wrote to standard output or standard error, such as its last message. `docker inspect` shows the state and configuration Docker recorded, such as the settings the container got at startup. Once a replacement is running, `docker top` lists its processes, and `docker exec` can check that it reads the expected file.',
    workedExample: {
      title: 'Three commands that work after the exit',
      language: 'text',
      code:
        'docker ps -a      the app container is listed as exited\n' +
        'docker logs      the last message the process wrote\n' +
        'docker inspect   the state and settings Docker recorded\n' +
        'docker exec      needs a running container, so not yet',
      takeaway:
        'The exited container still holds its logs and Docker’s record of its state and settings, so you can explain the failure before you start anything new.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-exited-container-evidence-q1',
        prompt:
          'The app container has exited and has not been removed. A teammate wants to find out why it stopped. Which command do you run first?',
        options: [
          {
            id: 'a',
            label: '`docker logs`, to read the last messages the process wrote.',
            correct: true,
            explanation:
              '`docker logs` shows what the process wrote to standard output or standard error, and it works on an exited container.',
          },
          {
            id: 'b',
            label: '`docker exec`, to run a command inside and look around.',
            correct: false,
            explanation:
              '`docker exec` runs a new command in a running container, so it cannot start in an exited one. Read the logs and inspect the container instead.',
          },
          {
            id: 'c',
            label: '`docker top`, to see the processes inside the container.',
            correct: false,
            explanation:
              '`docker top` lists the processes running inside a container. After the exit there is no running process to list; the logs hold the last messages.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RUN.anchor,
    parentSectionTitle: SECTION_RUN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DOCKER_PS, DOCKER_LOGS, DOCKER_CONTAINER_INSPECT, DOCKER_TOP, DOCKER_EXEC],
  },
  {
    id: 'cn101-1-2-r1-volume-outlives-container',
    number: 5,
    title: 'Keep a File Past Its Container',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A container has its own writable layer. Files the app writes there stay through a stop and restart of that same container, but removing the container removes that layer and the files in it. A replacement starts with its own writable layer, without them. A Docker volume has a separate lifecycle. Mount the same volume into the replacement, and it can read the files the first container wrote there. The mount path is where the volume appears inside the container, so if a replacement needs a report, mount the volume at the report directory. A bind mount is a different option: it connects a path from the Docker host.',
    workedExample: {
      title: 'A marker that outlives its container',
      language: 'text',
      code:
        'Container 1   volume V mounted at /data, writes /data/marker, removed\n' +
        'Container 2   volume V mounted at /data, reads /data/marker -> retained',
      takeaway:
        'The marker survives because it lives in the volume, not in container 1’s writable layer, which was removed with container 1.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-volume-outlives-container-q1',
        prompt:
          'An app writes a report into the container’s writable layer. You remove that container and start a replacement from the same image. Where is the report?',
        options: [
          {
            id: 'a',
            label: 'In the replacement, since it starts from the same image.',
            correct: false,
            explanation:
              'The report was written to the first container’s writable layer, not to the image. Removing that container removed the layer and the report with it.',
          },
          {
            id: 'b',
            label: 'Deleted, along with the first container’s writable layer.',
            correct: true,
            explanation:
              'Removing a container removes its writable layer. To keep a report for a replacement, mount a volume at the report directory.',
          },
          {
            id: 'c',
            label: 'Still there, as it would be after a stop and restart.',
            correct: false,
            explanation:
              'A stop and restart keeps the same container and its writable layer. Removing the container is different: the layer and the report go with it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_RUN.anchor,
    parentSectionTitle: SECTION_RUN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DOCKERFILE_REFERENCE, STORAGE_DRIVERS, DOCKER_RUN],
  },
  {
    id: 'cn101-1-2-r1-compose-or-kubernetes',
    number: 6,
    title: 'Docker, Compose, or Kubernetes',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'Pick the tool by the question you need answered. To learn what state or settings one container got at startup, inspect that container with the Docker CLI. Compose declares services with their images, commands, and ports in one Compose file and runs them on the project network. On that network, one service can call another by its service name and container port, while the host reaches a service through its published port. When you need replicas on a pool of machines and recovery from a machine failure, that is a job for Kubernetes: a Deployment declares the desired number of replicas, Kubernetes can replace what is lost on available machines, and a Service gives clients a stable endpoint.',
    workedExample: {
      title: 'One greeting, two addresses',
      language: 'text',
      code:
        'From the host                127.0.0.1:18082  (published port)\n' +
        'From the probe service       web:8000         (service name)',
      takeaway:
        'Inside the Compose project the probe reaches the web service by its name and container port, while the host uses the port Compose published for it.',
    },
    checks: [
      {
        id: 'cn101-1-2-r1-compose-or-kubernetes-q1',
        prompt:
          'In a Compose project on the default Compose network, the `web` service runs in its own container, listens on port 8000, and is published to the host at `127.0.0.1:18082`. A client service in its own container in the same project needs to reach it. Which address does the client use?',
        options: [
          {
            id: 'a',
            label: '`http://127.0.0.1:18082/`',
            correct: false,
            explanation:
              'That is the published port the host uses. Inside the Compose project, one service calls another by service name on the project network.',
          },
          {
            id: 'b',
            label: '`http://web:8000/`',
            correct: true,
            explanation:
              'On the default Compose network, a service can call another by its service name, here `web` on the port it listens on, 8000.',
          },
          {
            id: 'c',
            label: '`http://127.0.0.1:8000/`',
            correct: false,
            explanation:
              'Port 8000 is right, but the web service runs in its own container. On the Compose network the client reaches it by its service name, `web`.',
          },
        ],
      },
      {
        id: 'cn101-1-2-r1-compose-or-kubernetes-q2',
        prompt:
          'Your team wants three copies of the app running on a pool of machines, with lost copies automatically replaced on available machines when a machine goes offline. Which tool fits?',
        options: [
          {
            id: 'a',
            label: 'Compose, declaring three web services in one file.',
            correct: false,
            explanation:
              'Compose declares services in one Compose file for a local project network. Replicas on a pool of machines with recovery from a machine failure call for Kubernetes.',
          },
          {
            id: 'b',
            label: 'Docker CLI, starting one container on each machine.',
            correct: false,
            explanation:
              'The Docker CLI is the tool for one container’s state and settings. A desired number of replicas, replaced when a machine fails, is what a Kubernetes Deployment declares.',
          },
          {
            id: 'c',
            label: 'Kubernetes, with a Deployment of three replicas.',
            correct: true,
            explanation:
              'A Deployment declares the desired number of replicas, and Kubernetes can replace what is lost on available machines.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CHOOSE.anchor,
    parentSectionTitle: SECTION_CHOOSE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [DOCKER_CONTAINER_INSPECT, COMPOSE_SERVICES, COMPOSE_NETWORKING, K8S_DEPLOYMENT],
  },
];

export const CLOUD_NATIVE_101_MODULE_1_2_PACK: DailyPack = {
  id: 'cloud-native-101-module-1.2',
  title: 'Docker Fundamentals',
  subtitle: 'Order a build for the cache, follow a request through its port, and keep the evidence and the files you need.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.2: Docker Fundamentals',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
