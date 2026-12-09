/**
 * Daily Dojo pack for Git Deep Dive Module 8 (Efficiency at Scale - Sparse Checkout and LFS), written to
 * docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised lesson
 * outcome, in lesson section order; each unit has one original item and one variant that takes the same
 * decision from the same idea sentences in a different situation (Q9). Every idea, example, correct option
 * and explanation rests on SUPPORTED claims of the accepted Efficiency at Scale claim set; the unit-to-claim
 * map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-8-scale/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_SPARSE = {
  anchor: 'core-content-the-working-tree-and-sparse-checkout',
  title: 'Core Content: The Working Tree and Sparse Checkout',
};
const SECTION_CLONES = {
  anchor: 'core-content-shallow-and-partial-clones',
  title: 'Core Content: Shallow and Partial Clones',
};
const SECTION_LFS = {
  anchor: 'core-content-git-lfs-for-large-binary-files',
  title: 'Core Content: Git LFS for Large Binary Files',
};
const SECTION_SUBMODULES = {
  anchor: 'core-content-submodules-and-subtrees',
  title: 'Core Content: Submodules and Subtrees',
};
const SECTION_MAINTENANCE = {
  anchor: 'core-content-maintenance-and-performance',
  title: 'Core Content: Maintenance and Performance',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';
const LFS_SOURCE = 'https://raw.githubusercontent.com/git-lfs/git-lfs/v3.8.1';

const GITMODULES = {
  title: 'Git 2.56.1 documentation: gitmodules',
  url: `${GIT_SOURCE}/Documentation/gitmodules.adoc`,
};
const GITSUBMODULES = {
  title: 'Git 2.56.1 documentation: gitsubmodules',
  url: `${GIT_SOURCE}/Documentation/gitsubmodules.adoc`,
};
const GIT_BLAME = {
  title: 'Git 2.56.1 documentation: git-blame',
  url: `${GIT_SOURCE}/Documentation/git-blame.adoc`,
};
const GIT_CLONE = {
  title: 'Git 2.56.1 documentation: git-clone',
  url: `${GIT_SOURCE}/Documentation/git-clone.adoc`,
};
const GIT_COMMIT_GRAPH = {
  title: 'Git 2.56.1 documentation: git-commit-graph',
  url: `${GIT_SOURCE}/Documentation/git-commit-graph.adoc`,
};
const GIT_CONFIG_GC = {
  title: 'Git 2.56.1 documentation: gc configuration',
  url: `${GIT_SOURCE}/Documentation/config/gc.adoc`,
};
const GIT_GC = {
  title: 'Git 2.56.1 documentation: git-gc',
  url: `${GIT_SOURCE}/Documentation/git-gc.adoc`,
};
const GIT_GLOSSARY = {
  title: 'Git 2.56.1 documentation: gitglossary',
  url: `${GIT_SOURCE}/Documentation/glossary-content.adoc`,
};
const GIT_LS_TREE = {
  title: 'Git 2.56.1 documentation: git-ls-tree',
  url: `${GIT_SOURCE}/Documentation/git-ls-tree.adoc`,
};
const GIT_MAINTENANCE = {
  title: 'Git 2.56.1 documentation: git-maintenance',
  url: `${GIT_SOURCE}/Documentation/git-maintenance.adoc`,
};
const GIT_MERGE_BASE = {
  title: 'Git 2.56.1 documentation: git-merge-base',
  url: `${GIT_SOURCE}/Documentation/git-merge-base.adoc`,
};
const GIT_PARTIAL_CLONE = {
  title: 'Git 2.56.1 design notes: partial clone',
  url: `${GIT_SOURCE}/Documentation/technical/partial-clone.adoc`,
};
const GIT_REV_LIST = {
  title: 'Git 2.56.1 documentation: git-rev-list',
  url: `${GIT_SOURCE}/Documentation/git-rev-list.adoc`,
};
const GIT_REV_LIST_OPTIONS = {
  title: 'Git 2.56.1 documentation: rev-list options',
  url: `${GIT_SOURCE}/Documentation/rev-list-options.adoc`,
};
const GIT_SPARSE_CHECKOUT = {
  title: 'Git 2.56.1 documentation: git-sparse-checkout',
  url: `${GIT_SOURCE}/Documentation/git-sparse-checkout.adoc`,
};
const GIT_SUBMODULE = {
  title: 'Git 2.56.1 documentation: git-submodule',
  url: `${GIT_SOURCE}/Documentation/git-submodule.adoc`,
};
const GIT_SUBTREE = {
  title: 'Git 2.56.1 documentation: git-subtree',
  url: `${GIT_SOURCE}/contrib/subtree/git-subtree.adoc`,
};
const LFS_INSTALL = {
  title: 'Git LFS 3.8.1 documentation: git-lfs-install',
  url: `${LFS_SOURCE}/docs/man/git-lfs-install.adoc`,
};
const LFS_MIGRATE = {
  title: 'Git LFS 3.8.1 documentation: git-lfs-migrate',
  url: `${LFS_SOURCE}/docs/man/git-lfs-migrate.adoc`,
};
const LFS_SPEC = {
  title: 'Git LFS 3.8.1 specification',
  url: `${LFS_SOURCE}/docs/spec.md`,
};
const LFS_TRACK = {
  title: 'Git LFS 3.8.1 documentation: git-lfs-track',
  url: `${LFS_SOURCE}/docs/man/git-lfs-track.adoc`,
};
const LFS_TRACK_COMMAND = {
  title: 'Git LFS 3.8.1 source: commands/command_track.go',
  url: `${LFS_SOURCE}/commands/command_track.go`,
};

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-8-r1-read-the-cone',
    number: 1,
    title: 'Predict a Cone-Mode Checkout',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You work on one service in a large repository, and you want only the files you need in your working tree. Sparse checkout changes the working tree from having all tracked files present to only having a subset of those files. In cone mode, the default, naming a directory includes all files under it at any depth, the files immediately inside each of its parent directories and the files at the top level. The repository itself is unchanged: commits, trees and file contents for every path stay in .git, and git ls-tree -r HEAD still lists files that are absent from your working tree.',
    workedExample: {
      title: 'One service directory in the cone',
      language: 'text',
      code:
        'git sparse-checkout set services/payment-gateway\n' +
        'services/payment-gateway/app.yaml   in the working tree\n' +
        'README.md                           in the working tree (top level)\n' +
        'services/inventory-api/             not in the working tree\n' +
        'cluster-addons/                     not in the working tree',
      takeaway:
        'Naming one service directory keeps that directory and the top-level files in your working tree and leaves the other directories out, while their files stay in the repository’s commits.',
    },
    checks: [
      {
        id: 'gdd-8-r1-read-the-cone-q1',
        prompt:
          'Your repository has README.md at the top level, a file services/index.yaml directly inside services/, and the directories services/billing/ and services/auth/, each with files in subdirectories. You run git sparse-checkout set services/billing in cone mode. Which files are in your working tree?',
        options: [
          {
            id: 'a',
            label: 'Everything under services/billing, plus services/index.yaml and README.md',
            correct: true,
            explanation:
              'In cone mode, naming a directory includes all files under it at any depth, the files immediately inside each of its parent directories and the files at the top level, so your working tree has those three groups.',
          },
          {
            id: 'b',
            label: 'Everything under services/billing, without services/index.yaml or README.md',
            correct: false,
            explanation:
              'Cone mode also includes the files immediately inside each parent directory of the directory you name and the files at the top level, so services/index.yaml and README.md are in your working tree too.',
          },
          {
            id: 'c',
            label: 'Everything under services/, including services/auth, plus README.md',
            correct: false,
            explanation:
              'For a parent directory, cone mode includes the files immediately inside it, not the files under its other subdirectories, so services/auth stays out of your working tree.',
          },
        ],
      },
      {
        id: 'gdd-8-r1-read-the-cone-q2',
        variantOf: 'gdd-8-r1-read-the-cone-q1',
        prompt:
          'Your repository has README.md at the top level, a file apps/team.yaml directly inside apps/, a file apps/shop/owners.yaml directly inside apps/shop/, and the directories apps/shop/api/ and apps/shop/web/. You run git sparse-checkout set apps/shop/api in cone mode. Which files are in your working tree?',
        options: [
          {
            id: 'a',
            label: 'Everything under apps/shop/api, plus apps/shop/owners.yaml and README.md, not apps/team.yaml',
            correct: false,
            explanation:
              'Cone mode includes the files immediately inside each of the parent directories of the directory you name, so apps/team.yaml in apps/ is in your working tree as well as apps/shop/owners.yaml.',
          },
          {
            id: 'b',
            label: 'Everything under apps/shop, including apps/shop/web, plus README.md',
            correct: false,
            explanation:
              'For a parent directory, cone mode includes the files immediately inside it, not the files under its other subdirectories, so apps/shop/web stays out of your working tree.',
          },
          {
            id: 'c',
            label: 'Everything under apps/shop/api, plus apps/team.yaml, apps/shop/owners.yaml and README.md',
            correct: true,
            explanation:
              'In cone mode, naming a directory includes all files under it at any depth, the files immediately inside each of its parent directories and the files at the top level, so your working tree has those three groups.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SPARSE.anchor,
    parentSectionTitle: SECTION_SPARSE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CLONE, GIT_LS_TREE, GIT_PARTIAL_CLONE, GIT_SPARSE_CHECKOUT],
  },
  {
    id: 'gdd-8-r1-keep-the-commits-a-job-reads',
    number: 2,
    title: 'Pick a Clone Shape for a Job',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are choosing how an automated job clones a large repository, and the job reads the repository’s history. A shallow clone truncates history, so commands that read older history see only the fetched commits. A partial clone keeps all commits but leaves some objects out: git clone --filter=blob:none filters out all file contents until Git needs them, and later commands fetch missing objects on demand, which requires the remote to be available. Sparse checkout limits the working tree, not the download. So a job that reads history needs the commits, and you prefer a blobless clone to a depth-one clone.',
    workedExample: {
      title: 'Two clone shapes for a release-notes job',
      language: 'text',
      code:
        'previous release tag            v2.0, many commits behind the tip of main\n' +
        'job                             lists the commits from v2.0 to the tip\n' +
        'git clone --depth=1             the tip commit only: no v2.0, no commits in between\n' +
        'git clone --filter=blob:none    every commit and tree and the v2.0 tag; file contents on demand',
      takeaway:
        'The blobless clone keeps the v2.0 tag and every commit the job lists and fetches file contents on demand when a step needs them, while the depth-one clone has only the tip commit.',
    },
    checks: [
      {
        id: 'gdd-8-r1-keep-the-commits-a-job-reads-q1',
        prompt:
          'A release job writes release notes from the commits between the previous release tag and the newest commit on main, and the tag points to a commit far back in main’s history. The job reads no old file contents, and your Git server supports clone filters. You want a clone that downloads less than a full clone and still has every commit the job lists. Which do you choose?',
        options: [
          {
            id: 'a',
            label: 'A depth-one shallow clone of the main branch',
            correct: false,
            explanation:
              'A depth-one clone has only the newest commit, so it lacks the tagged commit and the other commits your job lists.',
          },
          {
            id: 'b',
            label: 'A blobless partial clone of the whole repository',
            correct: true,
            explanation:
              'A blobless partial clone keeps every commit and clones tags by default, and it leaves file contents out until Git needs them, so it has the commits your job lists while downloading less.',
          },
          {
            id: 'c',
            label: 'A full clone with a sparse checkout of one directory',
            correct: false,
            explanation:
              'Sparse checkout limits the working tree, not the download, so your full clone still downloads the complete contents and history of the repository.',
          },
        ],
      },
      {
        id: 'gdd-8-r1-keep-the-commits-a-job-reads-q2',
        variantOf: 'gdd-8-r1-keep-the-commits-a-job-reads-q1',
        prompt:
          'A security scanner compares access rules across the last six months of history, reading old versions of the rule files. Your Git server supports clone filters, and the remote stays reachable while the scan runs. You want a clone that keeps the commits the scanner reads and downloads old file contents when the scanner asks for them rather than up front. Which do you choose?',
        options: [
          {
            id: 'a',
            label: 'A full clone with a sparse checkout of the rules directory',
            correct: false,
            explanation:
              'Sparse checkout limits the working tree, not the download, so your full clone downloads the complete contents and history up front.',
          },
          {
            id: 'b',
            label: 'A depth-one shallow clone of the main branch',
            correct: false,
            explanation:
              'A depth-one clone has only the newest commit, so it lacks the six months of history your scanner compares.',
          },
          {
            id: 'c',
            label: 'A blobless partial clone of the whole repository',
            correct: true,
            explanation:
              'A blobless partial clone keeps all commits and trees and fetches old file contents on demand when your scanner reads them, which works because the remote stays reachable.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_CLONES.anchor,
    parentSectionTitle: SECTION_CLONES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_BLAME, GIT_CLONE, GIT_GLOSSARY, GIT_MERGE_BASE, GIT_PARTIAL_CLONE, GIT_REV_LIST, GIT_REV_LIST_OPTIONS, GIT_SPARSE_CHECKOUT],
  },
  {
    id: 'gdd-8-r1-track-before-the-first-archive',
    number: 3,
    title: 'Predict What LFS Tracking Changes',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your repository has a chart archive that was committed as an ordinary file and updated several times, and your team now wants Git LFS for archives. Git stores every committed version of a file as a blob, a full clone transfers the blobs of every commit it fetches, and each committed version stays in history even after a later commit deletes the file. With Git LFS set up, git lfs install configures its clean and smudge filters and git lfs track writes the pattern to .gitattributes; staging a matching non-empty file then stores its content locally and gives Git a small pointer file to commit instead of the large blob. A tracking rule applies to files you add from then on: versions committed earlier stay in history as ordinary blobs. Converting them takes git lfs migrate import, which rewrites history.',
    workedExample: {
      title: 'A tracking rule added after the first archive',
      language: 'text',
      code:
        'six months ago   chart-0.1.0.tgz committed as an ordinary blob\n' +
        'today            git lfs install, then git lfs track "*.tgz", which writes\n' +
        '                 *.tgz filter=lfs diff=lfs merge=lfs -text\n' +
        'next commit      chart-0.2.0.tgz staged and committed as a pointer file\n' +
        'history          chart-0.1.0.tgz is still an ordinary blob',
      takeaway:
        'The tracking rule changes how the next archive version is stored, while the version committed before the rule stays in history as an ordinary blob.',
    },
    checks: [
      {
        id: 'gdd-8-r1-track-before-the-first-archive-q1',
        prompt:
          'A chart archive was committed six months ago, before the repository used Git LFS, and updated several times since. Today your team runs git lfs install and git lfs track "*.tgz" and commits .gitattributes. Does a fresh full clone still download the earlier archive versions?',
        options: [
          {
            id: 'a',
            label: 'Yes, because the earlier versions stay in history as ordinary blobs',
            correct: true,
            explanation:
              'A tracking rule applies to files you add from then on, so the earlier versions stay in history as ordinary blobs, and a full clone transfers the blobs of every commit it fetches.',
          },
          {
            id: 'b',
            label: 'No, because the new rule turns the earlier versions into pointer files',
            correct: false,
            explanation:
              'A tracking rule applies to files you add from then on, so the earlier versions stay in history as ordinary blobs instead of becoming pointer files.',
          },
          {
            id: 'c',
            label: 'No, because a full clone transfers the archive as it is in the newest commit',
            correct: false,
            explanation:
              'A full clone transfers the blobs of every commit it fetches, not just the newest version, so the earlier archive blobs in your history come with it.',
          },
        ],
      },
      {
        id: 'gdd-8-r1-track-before-the-first-archive-q2',
        variantOf: 'gdd-8-r1-track-before-the-first-archive-q1',
        prompt:
          'A disk image was committed last year, before the repository used Git LFS, then updated twice and deleted by a commit last month. Today your team runs git lfs install and git lfs track "*.img" and commits .gitattributes. Does a fresh full clone still download the old image versions?',
        options: [
          {
            id: 'a',
            label: 'No, because the deleting commit removed those versions from history',
            correct: false,
            explanation:
              'Each committed version stays in history even after a later commit deletes the file, so your full clone still transfers the old image versions.',
          },
          {
            id: 'b',
            label: 'Yes, because the old versions stay in history as ordinary blobs',
            correct: true,
            explanation:
              'A tracking rule applies to files you add from then on, and each committed version stays in history after a deletion, so a full clone transfers the old image blobs.',
          },
          {
            id: 'c',
            label: 'No, because the new rule turns the old versions into pointer files',
            correct: false,
            explanation:
              'A tracking rule applies to files you add from then on, so the old versions stay in history as ordinary blobs instead of becoming pointer files.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_LFS.anchor,
    parentSectionTitle: SECTION_LFS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_CLONE, GIT_GLOSSARY, LFS_INSTALL, LFS_MIGRATE, LFS_SPEC, LFS_TRACK, LFS_TRACK_COMMAND],
  },
  {
    id: 'gdd-8-r1-choose-submodule-or-subtree',
    number: 4,
    title: 'Include Another Repository’s Content',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your repository needs files that another repository owns, and you are choosing between a submodule and a subtree. A submodule is a repository inside another repository: the parent records its URL in .gitmodules and the exact commit it uses, the submodule’s files are not part of the parent’s history, and an ordinary clone of the parent does not populate it. A subtree copies the other repository’s files into a directory of the parent, so an ordinary clone of the parent contains them. A subtree suits files that every clone should contain if the parent can carry them; a submodule keeps the files out of the parent, but every clone and job that needs them must populate it.',
    workedExample: {
      title: 'What an ordinary clone of the parent gets',
      language: 'text',
      code:
        '                       submodule                     subtree\n' +
        'parent stores          its URL and one commit ID     the files themselves\n' +
        'after ordinary clone   not populated                 files present',
      takeaway:
        'The parent of a subtree carries the files, so an ordinary clone has them, while the parent of a submodule carries a commit ID, so a clone gets the files when it populates the submodule.',
    },
    checks: [
      {
        id: 'gdd-8-r1-choose-submodule-or-subtree-q1',
        prompt:
          'Your team includes a small shared policy bundle that another repository owns. Every clone, including your automated jobs’ ordinary git clone, should contain the bundle’s files, and the parent repository can carry them. Which do you choose?',
        options: [
          {
            id: 'a',
            label: 'A subtree, which copies the bundle into the parent’s own tree',
            correct: true,
            explanation:
              'A subtree copies the other repository’s files into a directory of your parent, so an ordinary clone of the parent contains them, as every clone should.',
          },
          {
            id: 'b',
            label: 'A submodule, which an ordinary clone of the parent populates',
            correct: false,
            explanation:
              'An ordinary clone of the parent does not populate a submodule, so your jobs’ plain clones would not contain the bundle’s files.',
          },
          {
            id: 'c',
            label: 'A submodule, which follows the bundle’s newest commit by itself',
            correct: false,
            explanation:
              'The parent records the exact commit a submodule uses, so it stays at that commit until someone records a new one, and an ordinary clone of your parent still does not populate it.',
          },
        ],
      },
      {
        id: 'gdd-8-r1-choose-submodule-or-subtree-q2',
        variantOf: 'gdd-8-r1-choose-submodule-or-subtree-q1',
        prompt:
          'Your parent repository includes a set of shared policy files from another repository as a subtree, and the parent can carry them. A teammate proposes switching that directory to a submodule. Your build job runs an ordinary git clone with no extra steps and needs those files. Which setup should the parent use?',
        options: [
          {
            id: 'a',
            label: 'Switch to a submodule, whose files an ordinary clone of the parent fetches',
            correct: false,
            explanation:
              'An ordinary clone of the parent does not populate a submodule, so after the switch your job’s plain clone would find that directory empty.',
          },
          {
            id: 'b',
            label: 'Switch to a submodule, which follows the other repository’s newest commit',
            correct: false,
            explanation:
              'The parent records the exact commit a submodule uses, so it stays at that commit until someone records a new one, and an ordinary clone of your parent still does not populate it.',
          },
          {
            id: 'c',
            label: 'Stay with the subtree, so an ordinary clone of the parent has the files',
            correct: true,
            explanation:
              'A subtree copies the other repository’s files into a directory of your parent, so the ordinary clone your job runs contains them, which a submodule would not give it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_SUBMODULES.anchor,
    parentSectionTitle: SECTION_SUBMODULES.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GITMODULES, GITSUBMODULES, GIT_CLONE, GIT_SUBMODULE, GIT_SUBTREE],
  },
  {
    id: 'gdd-8-r1-pack-and-write-the-graph',
    number: 5,
    title: 'Clean Up a Slow Long-Lived Clone',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Your long-lived clone has slowed down, and you are choosing a maintenance command. git gc packs loose objects, and because gc.writeCommitGraph defaults to true, it also writes the commit-graph file. git gc --aggressive throws away existing deltas and recomputes them, which takes much more time, and without tailored performance benchmarks it is probably not worth it. git commit-graph write --reachable writes a commit-graph from the commits reachable from all refs, without the rest of git gc.',
    workedExample: {
      title: 'One git gc on a clone with no commit-graph',
      language: 'text',
      code:
        'before    many loose objects, no commit-graph file\n' +
        'git gc    packs the loose objects and writes the commit-graph\n' +
        'after     no separate commit-graph write needed',
      takeaway:
        'One git gc packs the loose objects and writes the commit-graph, because gc.writeCommitGraph defaults to true, so a separate commit-graph write is not needed after it.',
    },
    checks: [
      {
        id: 'gdd-8-r1-pack-and-write-the-graph-q1',
        prompt:
          'A long-lived clone with default settings has tens of thousands of loose objects and no commit-graph file, and no one has run performance benchmarks on it. You want one command that packs the loose objects and writes a commit-graph without extra maintenance time. Which do you run?',
        options: [
          {
            id: 'a',
            label: 'Run git gc --aggressive once on the clone',
            correct: false,
            explanation:
              '--aggressive throws away the existing deltas and recomputes them, which takes much more time, and without tailored performance benchmarks on your clone it is probably not worth it.',
          },
          {
            id: 'b',
            label: 'Run git commit-graph write --reachable once',
            correct: false,
            explanation:
              'git commit-graph write --reachable writes a commit-graph without the rest of git gc, so it leaves your loose objects as they are.',
          },
          {
            id: 'c',
            label: 'Run plain git gc once on the clone',
            correct: true,
            explanation:
              'git gc packs loose objects, and because gc.writeCommitGraph defaults to true it also writes the commit-graph, so your one command does both.',
          },
        ],
      },
      {
        id: 'gdd-8-r1-pack-and-write-the-graph-q2',
        variantOf: 'gdd-8-r1-pack-and-write-the-graph-q1',
        prompt:
          'Yesterday a teammate ran git commit-graph write --reachable in a long-lived clone with default settings, and the clone still has tens of thousands of loose objects; no one has run performance benchmarks on it. You want one command that packs those loose objects and refreshes the commit-graph without extra maintenance time. Which do you run?',
        options: [
          {
            id: 'a',
            label: 'Run plain git gc once on the clone',
            correct: true,
            explanation:
              'git gc packs loose objects, and because gc.writeCommitGraph defaults to true it also rewrites the commit-graph your teammate wrote, so your one command handles both.',
          },
          {
            id: 'b',
            label: 'Run git commit-graph write --reachable again',
            correct: false,
            explanation:
              'git commit-graph write --reachable writes a commit-graph without the rest of git gc, so it leaves your loose objects as they are.',
          },
          {
            id: 'c',
            label: 'Run git gc --aggressive once on the clone',
            correct: false,
            explanation:
              '--aggressive throws away the existing deltas and recomputes them, which takes much more time, and without tailored performance benchmarks on your clone it is probably not worth it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_MAINTENANCE.anchor,
    parentSectionTitle: SECTION_MAINTENANCE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_COMMIT_GRAPH, GIT_CONFIG_GC, GIT_GC, GIT_MAINTENANCE],
  },
];

export const GIT_DEEP_DIVE_SCALE_PACK: DailyPack = {
  id: 'git-deep-dive-scale',
  title: 'Efficiency at Scale',
  subtitle: 'Practice choosing sparse checkouts, clone shapes, LFS tracking, submodules and maintenance.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 8: Efficiency at Scale — Sparse Checkout and LFS',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
