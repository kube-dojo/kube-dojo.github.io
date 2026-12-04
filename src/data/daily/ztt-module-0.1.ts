import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/';
const LAB_ID = "Check your computer's specs";
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-check-your-computers-specs`;

const RESOURCES = {
  title: 'Kubernetes documentation on CPU, memory, and storage resources',
  url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
};
const NODE_PRESSURE = {
  title: 'Kubernetes documentation on node pressure',
  url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/',
};
const WINDOWS_NODES = {
  title: 'Kubernetes documentation on Linux control planes and Windows workers',
  url: 'https://kubernetes.io/docs/concepts/windows/intro/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-1-memory-and-storage',
    number: 1,
    title: 'Separate Working Memory From File Space',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Start with the names of the resources. RAM holds the data programs are working on. A filesystem holds files and reports its capacity and available space. The two numbers can appear next to each other in a spec sheet, but only one tells you how much room there is for another file. Kubernetes likewise treats memory and local storage as separate resources.',
    workedExample: {
      title: 'Read a sample inventory',
      language: 'text',
      code: 'Installed RAM: 8 GiB\nFilesystem: 200 GiB capacity, 50 GiB available',
      takeaway:
        'Use 8 GiB for the RAM entry. Use 200 GiB and 50 GiB for the file storage entry. Record both capacity and available space so you can explain each number later.',
    },
    checks: [
      {
        id: 'ztt-0-1-memory-and-storage-q1',
        prompt: 'A new edit exists only in RAM when power is lost. Which version can you expect to find on storage after restarting?',
        options: [
          { id: 'a', label: 'The file from the last successful save.', correct: true, explanation: 'That save already wrote the file to storage. The new edit was still only in volatile memory.' },
          { id: 'b', label: 'The saved file and the edit that existed only in RAM.', correct: false, explanation: 'Available file space does not copy an edit out of working memory. It still needs to be saved.' },
        ],
      },
    ],
    parentAnchor: 'cpu-and-ram-active-work-and-temporary-space',
    parentSectionTitle: 'CPU and RAM: Active Work and Temporary Space',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RESOURCES],
  },
  {
    id: 'ztt-0-1-check-during-the-delay',
    number: 2,
    title: 'Measure During the Slow Task',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'The processor follows instructions. When a task feels slow, look at system-wide CPU use and the work of individual processes while the delay is happening. Also check memory pressure and file space when the symptom warrants it. Choose a first check you can explain. A single busy process or a large number on a spec sheet is too little evidence for a hardware purchase.',
    workedExample: {
      title: 'Explain a simulated slow video export',
      language: 'text',
      code: 'While exporting: system-wide CPU stays 98% busy\nExport process: largest share of CPU time\nMemory pressure: low',
      takeaway:
        'CPU contention is the first hypothesis. Check whether the desktop responds when the export ends. Use the same task and the same measurements for the comparison.',
    },
    checks: [
      {
        id: 'ztt-0-1-check-during-the-delay-q1',
        prompt: 'The slowdown occurs only during the export. Which next observation can test that hypothesis?',
        options: [
          { id: 'a', label: 'Check CPU activity and responsiveness after the export ends.', correct: true, explanation: 'Comparing the same measurements during and after the task helps you see whether activity tracks the symptom.' },
          { id: 'b', label: 'Check the drive capacity printed on the box.', correct: false, explanation: 'Total drive capacity gives no timing evidence about the export or the observed CPU activity.' },
        ],
      },
    ],
    parentAnchor: 'reading-symptoms-like-an-operator',
    parentSectionTitle: 'Reading Symptoms Like an Operator',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [RESOURCES, NODE_PRESSURE],
  },
  {
    id: 'ztt-0-1-filesystem-for-the-path',
    number: 3,
    title: 'Check the Filesystem That Holds the File',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When a save reports that there is no space left, start with the filesystem containing the destination. On Linux, pass its existing directory to df. Space on a different filesystem does not answer whether this destination can accept the write. Use an existing directory when the file itself could not be created.',
    workedExample: {
      title: 'Choose a path for the space check',
      language: 'text',
      code: 'Failed save: project/report.txt\nExisting directory: project\nSpace check: df -h project',
      takeaway:
        'This gives space information for the filesystem that contains the project directory. Keep the reported mount point with the result so you can explain which filesystem you checked.',
    },
    checks: [
      {
        id: 'ztt-0-1-filesystem-for-the-path-q1',
        prompt: 'The root filesystem has free space, but the project is on another mounted filesystem. Where should you look first?',
        options: [
          { id: 'a', label: 'The filesystem for the project directory.', correct: true, explanation: 'That is where the file would be written. Its capacity and available space describe the relevant resource.' },
          { id: 'b', label: 'The total RAM in the machine.', correct: false, explanation: 'RAM answers a different inventory question and does not tell you how much space the destination has.' },
        ],
      },
    ],
    parentAnchor: 'disk-ssd-and-files-permanent-storage',
    parentSectionTitle: 'Disk, SSD, and Files: Permanent Storage',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NODE_PRESSURE],
  },
  {
    id: 'ztt-0-1-laptop-and-cluster-os',
    number: 4,
    title: 'Name Where the Command Runs',
    estimatedMinutes: 3,
    reviewMinutes: 1,
    idea:
      'A laptop’s operating system may differ from the operating system on a cluster node. Read the exercise before choosing where to type. For example, a Windows learner can open a Linux environment for Linux shell commands. That choice does not determine the operating system of a Kubernetes worker, and the Kubernetes control plane runs on Linux.',
    workedExample: {
      title: 'Label three environments',
      language: 'text',
      code: 'Laptop: Windows\nShell for the Linux exercise: Linux under WSL\nCluster control plane: Linux',
      takeaway:
        'Label both the laptop and the shell in your notes. If a command fails, first check whether it was entered in the environment the exercise expects.',
    },
    checks: [
      {
        id: 'ztt-0-1-laptop-and-cluster-os-q1',
        prompt: 'A Linux command is missing in PowerShell. What does that tell you about the cluster control plane?',
        options: [
          { id: 'a', label: 'Check the local command environment first.', correct: true, explanation: 'The command was typed locally. Its availability there does not establish anything about the remote control plane.' },
          { id: 'b', label: 'The control plane must also be running Windows.', correct: false, explanation: 'The computer used to enter commands and the machine running the control plane have independent operating systems.' },
        ],
      },
    ],
    parentAnchor: 'operating-systems-and-programs-the-coordination-layer',
    parentSectionTitle: 'Operating Systems and Programs: The Coordination Layer',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WINDOWS_NODES],
  },
];

export const ZTT_MODULE_0_1_PACK: DailyPack = {
  id: 'ztt-module-0.1',
  title: 'What Is a Computer?',
  subtitle: 'Read your computer’s specs and choose the first check when work slows down.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.1: What is a Computer?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
