/**
 * Daily Dojo pack for Git Deep Dive Module 6 (The Digital Detective - Troubleshooting and Search), written
 * to docs/daily-dojo/pack-spec.md (#2278, #4143) with CKA 2.1 as the model. One unit per practised lesson
 * outcome, in lesson section order; each unit has one original item and one variant that takes the same
 * decision from the same idea sentences in a different situation (Q9). Every idea, example, correct option
 * and explanation rests on SUPPORTED claims of the accepted Troubleshooting and Search claim set; the
 * unit-to-claim map travels with the pack review, not in this file.
 */

import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/git-deep-dive/module-6-troubleshooting/';
const LAB_ID = 'Hands-On Exercise: The Case of the Broken Manifest';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise-the-case-of-the-broken-manifest`;

const SECTION_BISECT_RUN = {
  anchor: 'section-2-automate-the-classifier-with-git-bisect-run',
  title: 'Section 2. Automate the classifier with `git bisect run`',
};
const SECTION_BLAME = {
  anchor: 'section-3-read-line-history-with-git-blame',
  title: 'Section 3. Read line history with `git blame`',
};
const SECTION_PICKAXE = {
  anchor: 'section-4-search-changes-with-pickaxe-queries',
  title: 'Section 4. Search changes with pickaxe queries',
};
const SECTION_AUDIT = {
  anchor: 'section-6-build-a-filtered-audit-trail',
  title: 'Section 6. Build a filtered audit trail',
};

const GIT_SOURCE = 'https://raw.githubusercontent.com/git/git/v2.56.1';

const GIT_BISECT = { title: 'Git 2.56.1 documentation: git-bisect', url: `${GIT_SOURCE}/Documentation/git-bisect.adoc` };
const GIT_BISECT_SOURCE = { title: 'Git 2.56.1 source: builtin/bisect.c', url: `${GIT_SOURCE}/builtin/bisect.c` };
const GIT_BLAME = { title: 'Git 2.56.1 documentation: git-blame', url: `${GIT_SOURCE}/Documentation/git-blame.adoc` };
const GIT_BLAME_OPTIONS = {
  title: 'Git 2.56.1 documentation: blame options',
  url: `${GIT_SOURCE}/Documentation/blame-options.adoc`,
};
const GIT_BLAME_SOURCE = { title: 'Git 2.56.1 source: builtin/blame.c', url: `${GIT_SOURCE}/builtin/blame.c` };
const GIT_SHOW = { title: 'Git 2.56.1 documentation: git-show', url: `${GIT_SOURCE}/Documentation/git-show.adoc` };
const GIT_DIFFCORE = {
  title: 'Git 2.56.1 documentation: gitdiffcore',
  url: `${GIT_SOURCE}/Documentation/gitdiffcore.adoc`,
};
const GIT_PICKAXE_SOURCE = { title: 'Git 2.56.1 source: diffcore-pickaxe.c', url: `${GIT_SOURCE}/diffcore-pickaxe.c` };
const GIT_DIFF_OPTIONS = {
  title: 'Git 2.56.1 documentation: diff options',
  url: `${GIT_SOURCE}/Documentation/diff-options.adoc`,
};
const GIT_GREP = { title: 'Git 2.56.1 documentation: git-grep', url: `${GIT_SOURCE}/Documentation/git-grep.adoc` };
const GIT_GLOSSARY = {
  title: 'Git 2.56.1 documentation: glossary',
  url: `${GIT_SOURCE}/Documentation/glossary-content.adoc`,
};
const GIT_FETCH = { title: 'Git 2.56.1 documentation: git-fetch', url: `${GIT_SOURCE}/Documentation/git-fetch.adoc` };
const GIT_LOG = { title: 'Git 2.56.1 documentation: git-log', url: `${GIT_SOURCE}/Documentation/git-log.adoc` };
const GIT_REV_LIST_OPTIONS = {
  title: 'Git 2.56.1 documentation: revision list options',
  url: `${GIT_SOURCE}/Documentation/rev-list-options.adoc`,
};
const GIT_PRETTY_FORMATS = {
  title: 'Git 2.56.1 documentation: pretty formats',
  url: `${GIT_SOURCE}/Documentation/pretty-formats.adoc`,
};
const GIT_PRETTY_SOURCE = { title: 'Git 2.56.1 source: pretty.c', url: `${GIT_SOURCE}/pretty.c` };
const GIT_COMMIT_SOURCE = { title: 'Git 2.56.1 source: commit.c', url: `${GIT_SOURCE}/commit.c` };
const GIT_REVISION_SOURCE = { title: 'Git 2.56.1 source: revision.c', url: `${GIT_SOURCE}/revision.c` };
const BASH_MANUAL = { title: 'bash(1) manual page', url: 'https://man7.org/linux/man-pages/man1/bash.1.html' };
const GREP_MANUAL = { title: 'grep(1) manual page', url: 'https://man7.org/linux/man-pages/man1/grep.1.html' };
const REGEX_MANUAL = { title: 'regex(7) manual page', url: 'https://man7.org/linux/man-pages/man7/regex.7.html' };

const units: readonly DailyUnit[] = [
  {
    id: 'gdd-6-r1-choose-the-classifier-status',
    number: 1,
    title: 'Choose the Classifier’s Exit Status',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are writing a classifier for git bisect run, and some revisions in the range cannot run your test at all. When git bisect run reads your command’s exit status, 0 means good, 1 means bad, 125 means skip, and 128 or higher aborts the run. Suppose a historical build fails before it runs a routing test: returning 1 would classify that revision as bad for routing, while returning 125 records the lack of a routing result. So you map a confirmed target failure to bad and a revision that cannot run the target test to skip, and you keep an abort for a test environment that becomes unusable for the whole run.',
    workedExample: {
      title: 'A port classifier’s three answers',
      language: 'text',
      code:
        'port declaration is exactly 80           exit 0     good\n' +
        'port declaration has another value       exit 1     bad\n' +
        'deployment.yaml missing at this revision exit 125   skip',
      takeaway:
        'A result about the port declaration becomes good or bad, while a revision whose manifest is missing is skipped instead of being counted as a port failure.',
    },
    checks: [
      {
        id: 'gdd-6-r1-choose-the-classifier-status-q1',
        prompt:
          'Your classifier for git bisect run checks the port declaration in deployment.yaml. At one older revision in the range, deployment.yaml does not exist, so the check cannot run there; the other revisions have the file and run the check normally. Which exit status do you return for that revision?',
        options: [
          {
            id: 'a',
            label: '125, so Git skips that revision',
            correct: true,
            explanation:
              'Status 125 means skip, and that revision has no port result for you, so skipping it records the missing result instead of a port failure.',
          },
          {
            id: 'b',
            label: '1, so Git marks that revision bad',
            correct: false,
            explanation:
              'Status 1 means bad, so your missing file would count as a failure of the port rule at a revision where the check did not run.',
          },
          {
            id: 'c',
            label: '128, so Git aborts the whole run',
            correct: false,
            explanation:
              'Status 128 or higher aborts the run, and an abort suits a test environment that becomes unusable for the whole run; your other revisions can still run the check.',
          },
        ],
      },
      {
        id: 'gdd-6-r1-choose-the-classifier-status-q2',
        variantOf: 'gdd-6-r1-choose-the-classifier-status-q1',
        prompt:
          'Your classifier for git bisect run builds each revision and then runs a routing test on that build. At one older revision the build fails before the routing test starts; the other revisions build and run the test normally. Which exit status do you return for that revision?',
        options: [
          {
            id: 'a',
            label: '128, so Git aborts the whole run',
            correct: false,
            explanation:
              'Status 128 or higher aborts the run, and an abort suits a test environment that becomes unusable for the whole run; your other revisions can still run the routing test.',
          },
          {
            id: 'b',
            label: '1, so Git marks that revision bad',
            correct: false,
            explanation:
              'Status 1 means bad, so the failed build would count as a routing failure at a revision where your routing test did not run.',
          },
          {
            id: 'c',
            label: '125, so Git skips that revision',
            correct: true,
            explanation:
              'Status 125 means skip, and that revision has no routing result for you, so skipping it records the missing result instead of a routing failure.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_BISECT_RUN.anchor,
    parentSectionTitle: SECTION_BISECT_RUN.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [BASH_MANUAL, GIT_BISECT, GIT_BISECT_SOURCE, GREP_MANUAL],
  },
  {
    id: 'gdd-6-r1-trace-a-line-behind-an-edit',
    number: 2,
    title: 'Trace a Line Behind a Later Edit',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You want the commit behind a line, but git blame names a later commit that re-indented the line without changing its text. git blame annotates each line with the revision and author that last modified it, and that attribution gives you a commit to inspect for context. With -w, blame ignores whitespace differences when it compares a parent’s version with a child’s, so a commit that changed a line’s whitespace and nothing else no longer counts as modifying it. -M looks for lines moved or copied within the file, and -C also looks for moves or copies from other files modified in the same commit.',
    workedExample: {
      title: 'Plain blame and -w on one line',
      language: 'text',
      code:
        'commit A   adds timeout=5000 as line 2 of prod.env\n' +
        'commit B   indents all lines of prod.env\n' +
        'git blame -L 2,2 -- prod.env      names commit B\n' +
        'git blame -w -L 2,2 -- prod.env   names commit A',
      takeaway:
        'Because commit B changed the line’s whitespace and nothing else, blame with -w passes over it and names commit A, the last commit that changed the line’s text.',
    },
    checks: [
      {
        id: 'gdd-6-r1-trace-a-line-behind-an-edit-q1',
        prompt:
          'In your prod.env, one commit added the new line timeout=5000 as line 2, typed there rather than copied from another file, and a later commit indented all lines of the file and changed nothing else. No other commit changed that line, and it is still line 2. Plain git blame -L 2,2 names the indenting commit. Which command names the commit that added the line?',
        options: [
          {
            id: 'a',
            label: 'git blame -M -L 2,2 -- prod.env',
            correct: false,
            explanation:
              '-M looks for lines moved or copied within your file, but the line stayed where it was and the later commit changed its indentation, not its text, so ignoring whitespace is what passes over that commit.',
          },
          {
            id: 'b',
            label: 'git blame -w -L 2,2 -- prod.env',
            correct: true,
            explanation:
              'With -w, blame ignores whitespace differences between a parent’s version and a child’s, so the indenting commit no longer counts as modifying your line and the adding commit is named.',
          },
          {
            id: 'c',
            label: 'git blame -C -L 2,2 -- prod.env',
            correct: false,
            explanation:
              '-C looks for lines moved or copied from other files modified in the same commit, but your line came from no other file, and the later commit changed its indentation, not its text.',
          },
        ],
      },
      {
        id: 'gdd-6-r1-trace-a-line-behind-an-edit-q2',
        variantOf: 'gdd-6-r1-trace-a-line-behind-an-edit-q1',
        prompt:
          'In your deployment.yaml, one commit set line 14 to image: web:1.2 by editing it in place, a later formatter commit changed the indentation of all lines and nothing else, and after that other commits edited different lines. No other commit changed that line’s text, and it is still line 14. Plain git blame -L 14,14 names the formatter commit. Which command names the commit that set the image?',
        options: [
          {
            id: 'a',
            label: 'git blame -w -L 14,14 -- deployment.yaml',
            correct: true,
            explanation:
              'With -w, blame ignores whitespace differences between a parent’s version and a child’s, so the formatter commit no longer counts as modifying your line, and the later commits did not touch it.',
          },
          {
            id: 'b',
            label: 'git blame -C -L 14,14 -- deployment.yaml',
            correct: false,
            explanation:
              '-C looks for lines moved or copied from other files modified in the same commit, but your image line came from no other file, and the formatter changed its indentation, not its text.',
          },
          {
            id: 'c',
            label: 'git blame -M -L 14,14 -- deployment.yaml',
            correct: false,
            explanation:
              '-M looks for lines moved or copied within your file, but the image line stayed where it was and the formatter changed its indentation, not its text, so ignoring whitespace is what passes over that commit.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_BLAME.anchor,
    parentSectionTitle: SECTION_BLAME.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_BLAME, GIT_BLAME_OPTIONS, GIT_BLAME_SOURCE, GIT_SHOW],
  },
  {
    id: 'gdd-6-r1-find-a-changed-value',
    number: 3,
    title: 'Find the Commit That Changed a Value',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You need the commit that changed a setting’s value, and the setting’s line exists both before and after that change. git log -S selects changes that alter the number of occurrences of a string in a file, and git log -G selects changes whose added or removed lines match an extended regular expression. If a patch replaces timeout=5 with timeout=8, a -S query for timeout= sees one occurrence on each side, while a -G pattern such as timeout=[0-9]+ matches the removed and added lines. git grep, given a tag or branch, searches that stored snapshot, so it tells you whether text is present in a release; the pickaxe queries -S and -G find the commit that introduced or removed it.',
    workedExample: {
      title: 'One value change, three queries',
      language: 'text',
      code:
        'patch in app.env:  - timeout=5   + timeout=8\n' +
        "git log -S'timeout=' -- app.env          one occurrence before and after: not selected\n" +
        "git log -G'timeout=[0-9]+' -- app.env    removed and added lines match: selected\n" +
        "git grep -n 'timeout=' v1.0 -- app.env   prints the line stored in the v1.0 snapshot",
      takeaway:
        'The count of timeout= stays the same, so the count query passes over the patch while the line-pattern query selects it, and the snapshot search shows what one release contains.',
    },
    checks: [
      {
        id: 'gdd-6-r1-find-a-changed-value-q1',
        prompt:
          'In app.env on your current branch, one regular, non-merge commit changed the line timeout=5 to timeout=8, and no other commit changed that line. The file has kept its name, and the string timeout= occurs exactly once in it in all its revisions. Which query selects the commit?',
        options: [
          {
            id: 'a',
            label: "git log -S'timeout=' -- app.env",
            correct: false,
            explanation:
              '-S selects changes that alter how many times the string occurs, and timeout= occurs once in your file before and after the change, so the count does not change.',
          },
          {
            id: 'b',
            label: "git grep -n 'timeout=8' HEAD -- app.env",
            correct: false,
            explanation:
              'git grep searches the snapshot you name, so it can tell you whether your HEAD contains timeout=8, not which commit introduced it.',
          },
          {
            id: 'c',
            label: "git log -G'timeout=[0-9]+' -- app.env",
            correct: true,
            explanation:
              '-G selects changes whose removed or added lines match the pattern, and your patch removed timeout=5 and added timeout=8, which both match.',
          },
        ],
      },
      {
        id: 'gdd-6-r1-find-a-changed-value-q2',
        variantOf: 'gdd-6-r1-find-a-changed-value-q1',
        prompt:
          'Since the v1.0 tag, deployment.yaml has kept its name, and the string containerPort occurs exactly once in it in all its revisions, in a line such as - containerPort: 80 with one space after the colon. One regular, non-merge commit after v1.0 changed that value, no other commit changed the line, and all you know is that the value is 8080 now. Which query selects that commit?',
        options: [
          {
            id: 'a',
            label: "git log -G'containerPort: [0-9]+' v1.0..HEAD -- deployment.yaml",
            correct: true,
            explanation:
              '-G selects changes whose removed or added lines match the pattern, and the commit removed your old containerPort line and added the 8080 one, which both match.',
          },
          {
            id: 'b',
            label: "git log -ScontainerPort v1.0..HEAD -- deployment.yaml",
            correct: false,
            explanation:
              '-S selects changes that alter how many times the string occurs, and containerPort occurs once in your file before and after the change, so the count does not change.',
          },
          {
            id: 'c',
            label: "git grep -n 'containerPort: 8080' HEAD -- deployment.yaml",
            correct: false,
            explanation:
              'git grep searches the snapshot you name, so it can tell you whether your HEAD contains the 8080 line, not which commit introduced it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_PICKAXE.anchor,
    parentSectionTitle: SECTION_PICKAXE.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_DIFFCORE, GIT_DIFF_OPTIONS, GIT_FETCH, GIT_GLOSSARY, GIT_GREP, GIT_PICKAXE_SOURCE, REGEX_MANUAL],
  },
  {
    id: 'gdd-6-r1-check-a-commit-against-the-window',
    number: 4,
    title: 'Check a Commit Against an Audit Window',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You are auditing manifest changes in a time window, and a commit’s two recorded dates fall on different days. git log can combine a revision range, an author pattern, date limits and a pathspec, and --name-status adds the paths and change types. Git’s log date filters use the committer date, and --format=fuller displays both the author date and the committer date for inspection. The placeholders %aI and %cI print the author date and the committer date, so an audit line can show both.',
    workedExample: {
      title: 'Two dates, one window',
      language: 'text',
      code:
        'commit             author date 2025-01-01, committer date 2025-01-05\n' +
        'audit window       2025-01-04 to 2025-01-06, UTC\n' +
        'date filter reads  the committer date: inside the window',
      takeaway:
        'The commit’s author date is before the window, but its committer date is inside it, and the committer date is the one the date filter reads.',
    },
    checks: [
      {
        id: 'gdd-6-r1-check-a-commit-against-the-window-q1',
        prompt:
          'Your git log audit of deployment.yaml checks all commits in its range. Without date limits it lists one regular, non-merge commit that changed deployment.yaml, with an author date of January 5, 2025 and a committer date of January 9, 2025, both in UTC. You add date limits for January 4 to January 6, 2025, UTC. Does your query list that commit now?',
        options: [
          {
            id: 'a',
            label: 'Yes, because its author date is inside the window',
            correct: false,
            explanation:
              'Git’s log date filters use the committer date, so your commit’s January 5 author date does not bring it into the window.',
          },
          {
            id: 'b',
            label: 'No, because its committer date is outside the window',
            correct: true,
            explanation:
              'Git’s log date filters use the committer date, and your commit’s January 9 committer date is after the window, so the query leaves it out.',
          },
          {
            id: 'c',
            label: 'Yes, because either date inside the window is enough',
            correct: false,
            explanation:
              'Git’s log date filters use the committer date, so your commit’s January 5 author date does not count toward the window.',
          },
        ],
      },
      {
        id: 'gdd-6-r1-check-a-commit-against-the-window-q2',
        variantOf: 'gdd-6-r1-check-a-commit-against-the-window-q1',
        prompt:
          'Your git log audit of deployment.yaml checks all commits in its range. Without date limits it lists one regular, non-merge commit that changed deployment.yaml, with an author date of January 1, 2025 and a committer date of January 5, 2025, both in UTC. You add date limits for January 4 to January 6, 2025, UTC. Does your query list that commit now?',
        options: [
          {
            id: 'a',
            label: 'No, because it needs both of its dates in the window',
            correct: false,
            explanation:
              'Git’s log date filters use the committer date, so your commit’s January 1 author date does not keep it out.',
          },
          {
            id: 'b',
            label: 'No, because its author date is outside the window',
            correct: false,
            explanation:
              'Git’s log date filters use the committer date, so your commit’s January 1 author date does not decide whether it is listed.',
          },
          {
            id: 'c',
            label: 'Yes, because its committer date is inside the window',
            correct: true,
            explanation:
              'Git’s log date filters use the committer date, and your commit’s January 5 committer date is inside the window, so the query lists it.',
          },
        ],
      },
    ],
    parentAnchor: SECTION_AUDIT.anchor,
    parentSectionTitle: SECTION_AUDIT.title,
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [GIT_COMMIT_SOURCE, GIT_DIFF_OPTIONS, GIT_LOG, GIT_PRETTY_FORMATS, GIT_PRETTY_SOURCE, GIT_REVISION_SOURCE, GIT_REV_LIST_OPTIONS, GIT_SHOW],
  },
];

export const GIT_DEEP_DIVE_TROUBLESHOOTING_PACK: DailyPack = {
  id: 'git-deep-dive-troubleshooting',
  title: 'Troubleshooting and Search',
  subtitle: 'Practice investigating history with Git bisect, blame, log and grep.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 6: The Digital Detective — Troubleshooting and Search',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
