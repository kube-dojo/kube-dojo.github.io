# Triage code-scanning and secret-scanning alerts

Fix the finding first. Dismiss an alert only when the recorded reason and the evidence below show it is not a defect to fix. Do not dismiss an alert to silence a real bug, and do not put secret values, account names, or host details in this file.

A secret-scanning alert is fixed by removing the exposed value and rotating it. Dismissal is not a substitute for that.

A code-scanning dismissal uses one row in the table. The four cells are the alert number, the rule id in backticks, `` `path:line` ``, and a note. The note starts with `False positive.` (including a test-only finding, whose location cell starts with `` `tests/ ``) or `Won't fix.` One row per alert. The row has to match the open alert's rule and location.

## Triage

| Alert | Rule | Location | Evidence |
| --- | --- | --- | --- |
| 54 | `js/file-access-to-http` | `tests/timeline-render-e2e.mjs:193` | False positive. Used in tests. On main 745784472c28c85013166519a89c8440703ec397 the send at line 193 writes CDP JSON to a WebSocket. That socket URL is the DevTools address of the headless Chrome this test launches with --remote-debugging-port=0 (lines 411, 141, 158, and 421). The file data on that path is a page route read from lesson sources (line 79) and sent as Page.navigate (line 366). The peer is that local browser process. |
