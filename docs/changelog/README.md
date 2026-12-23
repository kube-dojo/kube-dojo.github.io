# Change notes, one file per change

Each change that needs a detailed note adds one new file here and edits no
shared list, so two pull requests never conflict over their notes.

- Name the file `<pull request number>.md`, with your own number. Open the pull
  request first, then push the note before its review. Only this number is
  certain to be unique.
- Start with the date and a title in bold, then say what changed for the learner.
  Use absolute `https://kube-dojo.github.io/` links.

  ```markdown
  **2026-12-23: Linux Module 1.2, commands checked and corrected.** [Processes & systemd](https://kube-dojo.github.io/linux/foundations/system-essentials/module-1.2-processes-systemd/) now ...
  ```

List the notes, newest pull request first, with `ls -rv docs/changelog`. Notes from
before this directory existed are in the closed archive,
[changelog-history.md](../changelog-history.md).
`tests/test_shared_lists.py` checks these rules.
