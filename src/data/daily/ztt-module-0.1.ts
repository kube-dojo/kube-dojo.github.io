/**
 * Daily Dojo pack for Zero to Terminal Module 0.1 (What is a Computer?), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143). Unit ids are new: no unit id of the withdrawn pack is reused.
 * Every idea, example, correct option and explanation rests on SUPPORTED claims of the accepted
 * ZTT 0.1 claim set; the unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/';
const LAB_ID = "Check your computer's specs";
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-check-your-computers-specs`;

const RAM_SECTION = {
  anchor: 'cpu-and-ram-active-work-and-temporary-space',
  title: 'CPU and RAM: Active Work and Temporary Space',
};
const STORAGE_SECTION = {
  anchor: 'disk-ssd-and-files-permanent-storage',
  title: 'Disk, SSD, and Files: Permanent Storage',
};

const WORKING_SET = {
  title: 'Microsoft Learn: Working set',
  url: 'https://learn.microsoft.com/en-us/windows/win32/memory/working-set',
};
const KERNEL_MEMORY = {
  title: 'Linux kernel documentation: Memory management concepts',
  url: 'https://docs.kernel.org/admin-guide/mm/concepts.html',
};
const FREE_MAN = {
  title: 'free(1) manual page',
  url: 'https://man7.org/linux/man-pages/man1/free.1.html',
};
const ACTIVITY_MONITOR_MEMORY = {
  title: 'Apple Support: View memory usage in Activity Monitor on Mac',
  url: 'https://support.apple.com/guide/activity-monitor/view-memory-usage-actmntr1004/mac',
};
const WINDOWS_PERFORMANCE_TIPS = {
  title: 'Microsoft Support: Tips to improve PC performance in Windows',
  url: 'https://support.microsoft.com/en-us/windows/tips-to-improve-pc-performance-in-windows-b3b3ef5b-5953-fb6a-2528-4bbed82fba96',
};
const WINDOWS_SUPPORT_TOOLS = {
  title: 'Microsoft Support: Navigate Windows support tools',
  url: 'https://support.microsoft.com/en-au/accessibility/windows/use-a-screen-reader-to-navigate-windows-support-tools',
};
const NIST_VOLATILE = {
  title: 'NIST glossary: volatile memory',
  url: 'https://csrc.nist.gov/glossary/term/volatile_memory',
};
const FSYNC_MAN = {
  title: 'fsync(2) manual page',
  url: 'https://man7.org/linux/man-pages/man2/fsync.2.html',
};
const AUTOSAVE = {
  title: 'Microsoft Support: What is AutoSave?',
  url: 'https://support.microsoft.com/en-us/office/collab-files/what-is-autosave',
};
const WRITE_MAN = {
  title: 'write(2) manual page',
  url: 'https://man7.org/linux/man-pages/man2/write.2.html',
};
const NIST_BINARY = {
  title: 'NIST: Prefixes for binary multiples',
  url: 'https://physics.nist.gov/cuu/Units/binary.html',
};
const LSCPU_MAN = {
  title: 'lscpu(1) manual page',
  url: 'https://man7.org/linux/man-pages/man1/lscpu.1.html',
};
const DF_MANUAL = {
  title: 'GNU coreutils manual: df invocation',
  url: 'https://www.gnu.org/software/coreutils/manual/html_node/df-invocation.html',
};

const units: readonly DailyUnit[] = [
  {
    id: 'ztt-0-1-r2-ram-runs-short',
    number: 1,
    title: 'A Full Desk Slows Everything Down',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You have a browser with many tabs, a video call and a document open, and every time you switch to the document the computer freezes for a few seconds. What you are feeling is RAM running short. Picture RAM as your desk: it holds the programs and files you are working on right now, its space is limited, and it is cleared when the power goes off. Storage is the filing cabinet that keeps your files. Every open program takes desk space. When the desk is full, the operating system moves less active papers into the cabinet and brings them back when you need them. That is called swapping, or paging, and it is why switching between programs slows down. The problem is a full desk, not a full cabinet, so free disk space does not help. You can see it as memory pressure in Activity Monitor on a Mac, or as memory usage in Task Manager on Windows.',
    workedExample: {
      title: 'Forty tabs, a video call and a document',
      language: 'text',
      code:
        'Open: 40 browser tabs, a video call, a document\n' +
        'Switch to the document: it freezes for a few seconds\n' +
        'Free disk space: plenty\n' +
        'Activity Monitor: memory pressure high, swap in use\n' +
        'After closing most of the tabs: switching no longer freezes',
      takeaway:
        'The freezes came from a full desk, not a full cabinet: the open programs needed more RAM than there was, so the computer was swapping, and closing tabs gave the desk its space back.',
    },
    checks: [
      {
        id: 'ztt-0-1-r2-ram-runs-short-q1',
        prompt:
          'Your computer stalls for a few seconds whenever you switch from a photo editor to a spreadsheet, while a music app and a chat app are also open. What should you check first?',
        options: [
          {
            id: 'a',
            label: 'How much free storage space is left on the disk.',
            correct: false,
            explanation:
              'This treats storage as working space. Free disk space does not show whether RAM can hold the active data of everything you have open, so it cannot explain pauses while you switch.',
          },
          {
            id: 'b',
            label: 'Memory pressure and swap activity during the pause.',
            correct: true,
            explanation:
              'Pauses when you switch between many open programs fit RAM running short. Memory pressure and swap activity, read while the pause happens, show whether the active data still fits in RAM.',
          },
          {
            id: 'c',
            label: 'How many programs you have open at the moment.',
            correct: false,
            explanation:
              'Counting is not measuring. The same number of programs can need very different amounts of memory; what matters is how much memory the programs actually need, and memory pressure shows that.',
          },
        ],
      },
    ],
    parentAnchor: RAM_SECTION.anchor,
    parentSectionTitle: RAM_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [
      WORKING_SET,
      KERNEL_MEMORY,
      FREE_MAN,
      ACTIVITY_MONITOR_MEMORY,
      NIST_VOLATILE,
      WINDOWS_SUPPORT_TOOLS,
      WINDOWS_PERFORMANCE_TIPS,
    ],
  },
  {
    id: 'ztt-0-1-r2-what-survives-power-loss',
    number: 2,
    title: 'What Survives a Power Cut',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are halfway through a document when the power goes out, and you wonder what will be left after the restart. The answer depends on where each part of your work was. RAM needs power to keep its contents. Storage, the disk, keeps files when the power is off. Saving is the step that copies your work from RAM onto storage. So when the power goes out, the version you saved before the cut should normally still be there after the restart, but changes that existed only in RAM are at risk. Saving often, and autosave, shrink the amount of work that lives only in RAM. Saved does not mean safe forever: an interrupted save or a failing drive can still damage a file, which is why backups matter too.',
    workedExample: {
      title: 'Follow one document through a power cut',
      language: 'text',
      code:
        '10:00  You save report.txt and the save finishes\n' +
        '10:05  You type a new paragraph\n' +
        '10:06  The power goes out',
      takeaway:
        'The 10:00 version was already on storage, so it should normally still be there after the restart, but the new paragraph was only in RAM, which needs power to keep its contents.',
    },
    checks: [
      {
        id: 'ztt-0-1-r2-what-survives-power-loss-q1',
        prompt:
          'You open a photo that is saved on your desktop computer’s disk and edit it for an hour without saving; the app has no autosave. Then the power goes out. After the restart, what should you normally expect to find?',
        options: [
          {
            id: 'a',
            label: 'The photo as it was before the hour of edits.',
            correct: true,
            explanation:
              'The photo was on storage before you started editing, and storage keeps files without power. The hour of edits lived only in RAM, which loses its contents when the power goes.',
          },
          {
            id: 'b',
            label: 'The photo with your edits, which the computer was holding.',
            correct: false,
            explanation:
              'This treats RAM like storage. RAM needs power to keep its contents, so edits that were never saved are at risk when the power goes out.',
          },
          {
            id: 'c',
            label: 'Neither version, since the power cut also erased the disk.',
            correct: false,
            explanation:
              'Storage is the part that keeps files when the power is off. A file saved before the cut should normally still be there; an interrupted save or a failing drive is the exception, which is why backups matter.',
          },
        ],
      },
    ],
    parentAnchor: STORAGE_SECTION.anchor,
    parentSectionTitle: STORAGE_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NIST_VOLATILE, FSYNC_MAN, AUTOSAVE],
  },
  {
    id: 'ztt-0-1-r2-full-disk',
    number: 3,
    title: 'A Full Disk Stops Saving',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You click Save and get an error, and a moment later a download fails too, although nothing else seems wrong. Programs need free space on the disk whenever they write something new. When the disk fills up, you may be unable to save files, install updates or download anything. The computer can still have a fast CPU and enough RAM for what you are doing, and yet these tasks fail, because there is no room left to write the data. That is why a full disk can break programs that seem to have nothing to do with storage. So when saving fails, the first thing to look at is whether there is room for the files that need to be written, before you suspect the processor or the memory.',
    workedExample: {
      title: 'Two failures with one cause',
      language: 'text',
      code:
        'Saving notes.txt: failed\n' +
        'Downloading a file: failed\n' +
        'Free storage left: 0 GB\n' +
        'RAM available: plenty',
      takeaway:
        'Saving and downloading both write data to storage, and the disk has no free space left, so both fail even though plenty of RAM is available.',
    },
    checks: [
      {
        id: 'ztt-0-1-r2-full-disk-q1',
        prompt: 'Saving a file fails, and an update will not install either. What should you check first?',
        options: [
          {
            id: 'a',
            label: 'How much RAM your open apps are using.',
            correct: false,
            explanation:
              'This mixes up RAM and storage. RAM is working space for running programs; saving and installing write to storage, and a full disk makes them fail even when there is enough RAM.',
          },
          {
            id: 'b',
            label: 'How busy the CPU is while you save.',
            correct: false,
            explanation:
              'A full disk breaks saving even when the CPU is fast and has time to spare. These failures are about room to write the data, not about processing speed.',
          },
          {
            id: 'c',
            label: 'How much free storage space is left.',
            correct: true,
            explanation:
              'Saving a file and installing an update both write data to storage. If the disk is full, there is no room for that data, so both fail.',
          },
        ],
      },
    ],
    parentAnchor: STORAGE_SECTION.anchor,
    parentSectionTitle: STORAGE_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [WRITE_MAN],
  },
  {
    id: 'ztt-0-1-r2-gb-and-gib',
    number: 4,
    title: 'Same Space, Two Ways of Counting',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You check your disk in two tools and they report two different sizes, and it looks as if space has disappeared. A size on your screen only means something together with its unit, because tools count in different ways. In decimal units, one gigabyte (GB) is one billion bytes. A gibibyte (GiB) is 1,073,741,824 bytes, so it is a little larger than a GB. On Linux, `df -h` and `free -h` count in powers of 1024, the GiB way, while `df -H` counts in powers of 1000, the GB way. The same amount of space therefore shows up as a smaller number when it is counted in GiB. A different number on the screen does not mean that storage has gone missing.',
    workedExample: {
      title: 'Count one disk both ways',
      language: 'text',
      code:
        'Disk size in GB:   1,000 GB = 1,000,000,000,000 bytes\n' +
        'Bytes in one GiB:  1,073,741,824\n' +
        'Same disk in GiB:  1,000,000,000,000 / 1,073,741,824 = about 931 GiB',
      takeaway:
        'The bytes are the same; counting them in larger GiB steps gives a smaller number, so 1,000 GB and about 931 GiB describe the same space.',
    },
    checks: [
      {
        id: 'ztt-0-1-r2-gb-and-gib-q1',
        prompt:
          'On a Linux computer, `df -H` shows a disk as 500G, but `df -h` shows the same disk as about 466G. What explains the difference?',
        options: [
          {
            id: 'a',
            label: '`df -h` counts in GiB steps, which are larger than GB.',
            correct: true,
            explanation:
              '`df -h` counts in powers of 1024 and `df -H` in powers of 1000. A GiB holds more bytes than a GB, so the same space gives a smaller number with `df -h`.',
          },
          {
            id: 'b',
            label: 'Part of the disk, about 34 GB, has gone missing.',
            correct: false,
            explanation:
              'Both commands describe the same disk with different units. A different displayed number does not mean storage disappeared; nothing was lost between the two commands.',
          },
          {
            id: 'c',
            label: '`df -h` is reporting RAM here rather than storage.',
            correct: false,
            explanation:
              'This mixes up RAM and storage. `df -h` summarizes space on the disk; it is `free -h` that summarizes memory.',
          },
        ],
      },
    ],
    parentAnchor: STORAGE_SECTION.anchor,
    parentSectionTitle: STORAGE_SECTION.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [NIST_BINARY, FREE_MAN, LSCPU_MAN, DF_MANUAL],
  },
];

export const ZTT_MODULE_0_1_PACK: DailyPack = {
  id: 'ztt-module-0.1',
  title: 'What Is a Computer?',
  subtitle: 'Tell RAM from storage, and pick the first check when something goes wrong.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 0.1: What is a Computer?',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
