# Triage code-scanning and secret-scanning alerts

Fix the finding first. Dismiss an alert only when the recorded reason and the evidence below show it is not a defect to fix. Do not dismiss an alert to silence a real bug, and do not put secret values, account names, or host details in this file.

A secret-scanning alert is fixed by removing the exposed value and rotating it. Dismissal is not a substitute for that.

A code-scanning dismissal uses one row in the table. The four cells are the alert number, the rule id in backticks, `` `path:line` ``, and a note. The note starts with `False positive.` (including a test-only finding, whose location cell starts with `` `tests/ ``) or `Won't fix.` One row per alert. The row has to match the open alert's rule and location.

## Triage

| Alert | Rule | Location | Evidence |
| --- | --- | --- | --- |
| 54 | `js/file-access-to-http` | `tests/timeline-render-e2e.mjs:193` | False positive. Used in tests. On main 745784472c28c85013166519a89c8440703ec397 the send at line 193 writes CDP JSON to a WebSocket. That socket URL is the DevTools address of the headless Chrome this test launches with --remote-debugging-port=0 (lines 411, 141, 158, and 421). The file data on that path is a page route read from lesson sources (line 79) and sent as Page.navigate (line 366). The peer is that local browser process. |
| 67 | `actions/untrusted-checkout/medium` | `.github/workflows/design-preview.yml:205` | Won't fix. The checkout is intended: the job has to run the code of a design pull request to check it, and that code gets no secret and no right to write. On main b3d67c7debb86562105817a682b202ba95d63e3c the workflow starts only on pull_request and on push to main (lines 20 to 27). For a pull request the job runs only when the label design-card is set (lines 42 and 197). The token has contents: read (lines 29 and 30), the job adds no permission and names no secret, and the checkout does not keep the token (line 210). The job runs on ubuntu-latest (line 198), turns the package cache off (step at line 165, used at line 213) and has no step that saves a cache. It merges the head into main in its own checkout, unpacks the sites built earlier in the same run, and runs two comparison scripts from the checkout (lines 246 to 257). It uploads nothing and has no outputs, and no other job needs it: people read its exit status and the run summary. The job Check the preview uses the same checkout step (line 272) and runs npm ci and the browser checks. The same limits hold there: contents: read, no secret, ubuntu-latest, no saved cache, no upload, no outputs, and no job needs it. |
