# Change notes, one file per change

Each change that needs a detailed note adds one new file here and edits no
shared list, so two pull requests never conflict over their notes.

- Name the file `<date>/<branch>.md`, with your branch name unchanged. The branch
  `claude/linux-1.2` gives `2026-12-23/claude/linux-1.2.md`. Two open changes can
  share a topic and a date, but not a branch.
- Start with one bold title, then say what changed for the learner. Use absolute
  `https://kube-dojo.github.io/` links.

  ```markdown
  **Linux Module 1.2: commands checked and corrected.** [Processes & systemd](https://kube-dojo.github.io/linux/foundations/system-essentials/module-1.2-processes-systemd/) now ...
  ```

List the notes, newest first, with `git ls-files docs/changelog | sort -r`. Notes
from before this directory existed are in the closed archive,
[changelog-history.md](../changelog-history.md).
`tests/test_shared_lists.py` checks these rules.
