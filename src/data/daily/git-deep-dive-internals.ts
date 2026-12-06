/**
 * Daily Dojo pack for Git Deep Dive Module 1 (Git Internals), written to docs/daily-dojo/pack-spec.md
 * (#2278, #4143) with CKA 2.1 as the model. One unit per lesson outcome, in lesson order.
 * Unit ids are new: no unit id of the withdrawn pack is reused. Every idea, example, correct option and
 * explanation rests on SUPPORTED claims of the accepted Git Internals claim set; the unit-to-claim map
 * travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-1-git-internals/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;

const SECTION_GIT_DIRECTORY = {
  anchor: 'the-git-directory-as-repository-state',
  title: 'The `.git` Directory as Repository State',
};
const SECTION_OBJECTS = {
  anchor: 'git-objects-blobs-trees-commits-and-tags',
  title: 'Git Objects: Blobs, Trees, Commits, and Tags',
};
const SECTION_INDEX = {
  anchor: 'the-index-staging-as-a-proposed-commit',
  title: 'The Index: Staging as a Proposed Commit',
};
const SECTION_STORAGE = {
  anchor: 'content-addressable-storage-and-the-dag',
  title: 'Content-Addressable Storage and the DAG',
};
const SECTION_REFS = {
  anchor: 'refs-head-and-recovery-thinking',
  title: 'Refs, `HEAD`, and Recovery Thinking',
};

const GIT_STATUS = { title: 'Git documentation: git-status', url: 'https://git-scm.com/docs/git-status' };
const GIT_RESET = { title: 'Git documentation: git-reset', url: 'https://git-scm.com/docs/git-reset' };
const BOOK_REFERENCES = {
  title: 'Pro Git: Git References',
  url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-References',
};
const GIT_REV_PARSE = { title: 'Git documentation: git-rev-parse', url: 'https://git-scm.com/docs/git-rev-parse' };
const BOOK_OBJECTS = {
  title: 'Pro Git: Git Objects',
  url: 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects',
};
const GIT_ADD = { title: 'Git documentation: git-add', url: 'https://git-scm.com/docs/git-add' };
const GIT_COMMIT = { title: 'Git documentation: git-commit', url: 'https://git-scm.com/docs/git-commit' };
const GIT_DIFF = { title: 'Git documentation: git-diff', url: 'https://git-scm.com/docs/git-diff' };
const INDEX_FORMAT = { title: 'Git documentation: gitformat-index', url: 'https://git-scm.com/docs/gitformat-index' };
const GIT_INIT = { title: 'Git documentation: git-init', url: 'https://git-scm.com/docs/git-init' };
const HASH_TRANSITION = {
  title: 'Git documentation: hash function transition',
  url: 'https://git-scm.com/docs/hash-function-transition',
};
const GLOSSARY = { title: 'Git documentation: gitglossary', url: 'https://git-scm.com/docs/gitglossary' };
const BOOK_PACKFILES = {
  title: 'Pro Git: Packfiles',
  url: 'https://git-scm.com/book/en/v2/Git-Internals-Packfiles',
};
const GIT_SWITCH = { title: 'Git documentation: git-switch', url: 'https://git-scm.com/docs/git-switch' };
const GIT_BRANCH = { title: 'Git documentation: git-branch', url: 'https://git-scm.com/docs/git-branch' };
const GIT_REV_LIST = { title: 'Git documentation: git-rev-list', url: 'https://git-scm.com/docs/git-rev-list' };
const GIT_HASH_OBJECT = { title: 'Git documentation: git-hash-object', url: 'https://git-scm.com/docs/git-hash-object' };

const units: readonly DailyUnit[] = [
  {
    id: 'gitdd-1-r2-find-the-layer',
    number: 1,
    title: 'Find the Layer Before You Fix It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When a repository looks wrong, your first decision is which part of Git is wrong. Git keeps separate layers: the working tree (the editable files on disk), the index (the proposed next commit), the object database (stored blobs, trees, commits and tags), refs (branch and tag names that point at commits) and `HEAD` (what you have checked out). Each layer has its own read-only check: `git status --short` for the working tree, `git ls-files --stage` for the index, `git cat-file -t <hash>` for an object, `git rev-parse main` for a branch and `git status --porcelain=v2 --branch` for `HEAD`. Reading is safe. Editing ref files by hand can bypass reflog entries, and running `git reset --hard` before you know the layer can erase the evidence you need.',
    workedExample: {
      title: 'One symptom, one layer',
      language: 'text',
      code:
        'Symptom: main seems to point at the wrong commit\n' +
        'Layer:   refs (branch names)\n' +
        'Read:    git rev-parse main\n' +
        'Compare: the printed commit ID with the one you expected',
      takeaway:
        'A branch pointing at the wrong commit is a refs problem, so you read the ref first instead of changing the working tree or the index.',
    },
    checks: [
      {
        id: 'gitdd-1-r2-find-the-layer-q1',
        prompt: 'A teammate says `main` now points at the wrong commit and wants it fixed quickly. What should you do first?',
        options: [
          {
            id: 'a',
            label: 'Edit the branch’s file under `.git/refs` to hold the right ID.',
            correct: false,
            explanation:
              'Overwriting a ref file by hand can bypass reflog entries and surprise collaborators. Read the state first, and make the change later with a Git command such as `git branch` or `git update-ref`.',
          },
          {
            id: 'b',
            label: 'Read the ref with `git rev-parse main` and compare the ID.',
            correct: true,
            explanation:
              'A wrong branch tip is a refs problem. `git rev-parse main` reads where the branch points without changing anything, so you know the layer before you repair it.',
          },
          {
            id: 'c',
            label: 'Run `git reset --hard` to the commit you think is right.',
            correct: false,
            explanation:
              '`git reset --hard` moves the branch tip and rewrites the index and working tree to match. Used before you have diagnosed a moved ref, it can erase useful evidence.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_GIT_DIRECTORY.anchor,
    parentSectionTitle: SECTION_GIT_DIRECTORY.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STATUS, GIT_RESET, BOOK_REFERENCES, GIT_REV_PARSE, BOOK_OBJECTS],
  },
  {
    id: 'gitdd-1-r2-blob-tree-commit',
    number: 2,
    title: 'A Blob Has Content, a Tree Has Names',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'When `git cat-file -p` prints an object, you need to know which kind of object it is before the output is useful. Git’s objects form a chain. A commit points at one root tree and records history metadata: its parents, the author and committer, and the message. It does not hold the files inline. A tree lists directory entries: each line has a mode, a type, an object ID and a name, and points to a blob for a file or to another tree for a subdirectory. A blob holds only file content: no filename, no path and no commit message. That is why two paths with identical bytes can share one blob, and why you look at a tree when you need the path.',
    workedExample: {
      title: 'Follow a commit down to the file',
      language: 'text',
      code:
        'git cat-file -p HEAD        -> tree <tree-id>, author, committer, message\n' +
        'git cat-file -p <tree-id>   -> 100644 blob <blob-id>  configmap.yaml\n' +
        'git cat-file -p <blob-id>   -> the YAML content, with no filename',
      takeaway:
        'The commit leads to the tree, the tree supplies the name `configmap.yaml`, and only the blob holds the content; no single object tells the whole story.',
    },
    checks: [
      {
        id: 'gitdd-1-r2-blob-tree-commit-q1',
        prompt:
          '`git cat-file -p` on an object prints `100644 blob a7c9... app.js` and `040000 tree b8d0... src`. What are you looking at?',
        options: [
          {
            id: 'a',
            label: 'A tree: a directory listing that names a file and a subdirectory.',
            correct: true,
            explanation:
              'Each line is a tree entry: mode, type, object ID and name. It names the blob for `app.js` and the tree for `src`, but holds neither the file content nor any commit metadata.',
          },
          {
            id: 'b',
            label: 'A blob: the file `app.js` stored together with its name.',
            correct: false,
            explanation:
              'A blob stores only file content, never the filename or path. The names you see come from the tree that points at the blob.',
          },
          {
            id: 'c',
            label: 'A commit: the list of files that changed in that commit.',
            correct: false,
            explanation:
              'A commit points at one root tree and records parents, author, committer and message. It does not list files itself; the tree it points at does.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_OBJECTS.anchor,
    parentSectionTitle: SECTION_OBJECTS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BOOK_OBJECTS, GIT_HASH_OBJECT],
  },
  {
    id: 'gitdd-1-r2-staged-then-edited',
    number: 3,
    title: 'Git Commits What You Staged',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You stage a fix with `git add`, keep editing the same file, and are about to commit. Which version goes in? The index, also called the staging area, is the proposed next commit. When you run `git add <file>`, Git stores the file’s content as a blob and points the index entry for that path at it. If you edit the file afterwards, the working tree changes but the index still points at the earlier blob until you add the file again. `git commit` builds the commit from the index, not from what your editor shows. So check the two differences separately: `git diff` compares the working tree with the index, and `git diff --staged` compares the index with `HEAD`.',
    workedExample: {
      title: 'Staged, then edited again',
      language: 'text',
      code:
        'git add deployment.yaml     (stage the first edit)\n' +
        '(edit deployment.yaml again)\n' +
        'git diff --staged           -> shows the first edit\n' +
        'git diff                    -> shows the second edit\n' +
        'git status --short          -> the file is staged and modified',
      takeaway:
        'Each command answers a different comparison, so together they show that the next commit holds the first edit and that the second edit is only in the working tree.',
    },
    checks: [
      {
        id: 'gitdd-1-r2-staged-then-edited-q1',
        prompt:
          'You ran `git add deployment.yaml`, then edited the file again. Before committing, how do you see exactly what the commit would record?',
        options: [
          {
            id: 'a',
            label: 'Run `git diff` and read its output.',
            correct: false,
            explanation:
              '`git diff` compares the working tree with the index, so here it shows only your second edit. It says nothing about the index versus `HEAD`, which is what the commit records.',
          },
          {
            id: 'b',
            label: 'Open the file in your editor and read it.',
            correct: false,
            explanation:
              'The editor shows the working tree, which now has both edits. The commit is built from the index, which still holds the version from your `git add`.',
          },
          {
            id: 'c',
            label: 'Run `git diff --staged` and read its output.',
            correct: true,
            explanation:
              '`git diff --staged` compares the index with `HEAD`, which is what `git commit` would record. Here it shows the first edit and not the second.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_INDEX.anchor,
    parentSectionTitle: SECTION_INDEX.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [INDEX_FORMAT, GIT_ADD, GIT_COMMIT, GIT_DIFF, BOOK_OBJECTS],
  },
  {
    id: 'gitdd-1-r2-content-names-objects',
    number: 4,
    title: 'Same Bytes, Same ID; New Parent, New Commit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'After a rebase, a commit you know well shows a new ID, even though its files look identical. To read that correctly, remember how Git names objects: the ID is computed from the stored content, not handed out by a server. Identical bytes give the same blob ID, so two paths with the same content share one blob, and a one-byte change is expected to give a new ID. A commit’s content is more than files: it includes its tree, its parent IDs, the author and committer with timestamps, and the message. A rebase replays commits on a new parent, so they get new IDs even when the files match. Git’s model is snapshots, not patches: packfiles may store deltas to save space, but each commit names a complete tree.',
    workedExample: {
      title: 'Hash the same file twice',
      language: 'text',
      code:
        'git hash-object configmap.yaml   -> ID A\n' +
        'git hash-object configmap.yaml   -> ID A again (file unchanged)\n' +
        '(change one byte in the file)\n' +
        'git hash-object configmap.yaml   -> a different ID',
      takeaway:
        'The ID follows the content: unchanged bytes give the same ID and a one-byte change is expected to give a new one, which lets Git detect stored content that no longer matches its ID.',
    },
    checks: [
      {
        id: 'gitdd-1-r2-content-names-objects-q1',
        prompt:
          'After a rebase, your commit has a new ID, but every file in it is byte-for-byte the same. Why did the ID change?',
        options: [
          {
            id: 'a',
            label: 'A new parent, and the parent link is part of the commit.',
            correct: true,
            explanation:
              'A commit’s ID covers its tree, parent IDs, author and committer data and message. A rebase replays it on a new parent, so the ID changes even though the files match.',
          },
          {
            id: 'b',
            label: 'The rebase stored the commit as a new patch on the old one.',
            correct: false,
            explanation:
              'Git’s model is snapshots: a commit names a complete tree. Packfiles may store deltas to save space, but that is a storage detail, not how commits are named.',
          },
          {
            id: 'c',
            label: 'The rebase rewrote the file blobs, which gave them new IDs.',
            correct: false,
            explanation:
              'Blob IDs come from content, so identical bytes keep the same blob ID. The files did not change; the commit’s own content did.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_STORAGE.anchor,
    parentSectionTitle: SECTION_STORAGE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_INIT, BOOK_OBJECTS, HASH_TRANSITION, GLOSSARY, BOOK_PACKFILES],
  },
  {
    id: 'gitdd-1-r2-name-detached-work',
    number: 5,
    title: 'Name Detached Work Before You Leave It',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You checked out a tag or an older commit, made a fix and committed it. Is the fix safe? Normally `HEAD` points at a branch, such as `ref: refs/heads/main`, and each new commit moves that branch forward. In detached `HEAD` state, `HEAD` points straight at a commit. That is not corruption, and Git still creates real commits there, but no branch name moves with them, so after you switch away nothing names that work and it can look lost. A branch is a lightweight name for a commit; deleting one removes the name, not necessarily the commits. Names keep commits reachable, so give detached work a branch or tag before you switch away.',
    workedExample: {
      title: 'Preserve a detached commit',
      language: 'text',
      code:
        'git switch --detach <commit>            (HEAD now points at a commit)\n' +
        '(edit, stage and commit)\n' +
        'git branch recovered-detached-work HEAD\n' +
        'git switch main\n' +
        'git rev-parse recovered-detached-work   -> the detached commit’s ID',
      takeaway:
        'Creating the branch before switching away gives the detached commit a name, so it stays reachable after you return to `main`.',
    },
    checks: [
      {
        id: 'gitdd-1-r2-name-detached-work-q1',
        prompt:
          'You checked out a tag to test it, made a small fix and committed it. `git status --porcelain=v2 --branch` reports a detached `HEAD`. What do you do before switching back to `main`?',
        options: [
          {
            id: 'a',
            label: 'Switch to `main`; your commit moved `main` forward.',
            correct: false,
            explanation:
              'In detached `HEAD`, no branch name moves with your commit, so `main` did not change. After you switch away, nothing would name the fix.',
          },
          {
            id: 'b',
            label: 'Re-clone the repository, since detached `HEAD` means damage.',
            correct: false,
            explanation:
              'Detached `HEAD` is a normal state you enter when you check out a tag or an older commit. It is not corruption; your commit is a real commit that only needs a name.',
          },
          {
            id: 'c',
            label: 'Create a branch at the current commit, then switch.',
            correct: true,
            explanation:
              'A branch is a lightweight name for a commit. Creating one at `HEAD` keeps the fix reachable after you switch, and gives you a name to merge or review later.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_REFS.anchor,
    parentSectionTitle: SECTION_REFS.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_STATUS, BOOK_REFERENCES, GIT_COMMIT, GIT_SWITCH, GIT_BRANCH, GIT_REV_LIST, BOOK_OBJECTS],
  },
];

export const GIT_DEEP_DIVE_INTERNALS_PACK: DailyPack = {
  id: 'git-deep-dive-internals',
  title: 'Git Internals',
  subtitle: 'Find the right Git layer, read objects, check what you staged and keep detached work safe.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1: The Ghost in the Machine — Git Internals',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
