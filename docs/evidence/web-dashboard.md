# Supervisor 0.4.0 dashboard and linked-chat controls

## Contract

- The workspace dashboard shows manual-task totals, search and status filters, next work, and live status for linked Harness chats. Manual tracking is independent of native agent execution.
- A task chat is created once through the native Session Controller and recorded only after exact workspace membership is verified. The saved brief is staged as an unsent draft. Existing linked chats reopen without inserting or sending another prompt. Never change the profile model or execute a prompt automatically.
- Reading status and stopping a live turn are limited to the exact linked chat in the same workspace. Stop is explicit and requests native cancellation; it neither revokes already accepted work nor rolls back changes. An archived, reassigned, missing, or idle chat is not stopped. The user's next message is the way to continue, not a restored checkpoint.
- Task removal does not delete a chat. Active linked turns must be stopped before task deletion, and task dependency and revision checks remain in effect. A crash during blank chat creation can leave a blank native chat without a task link; no prompt was sent.

## Evidence

- macOS arm64, Node 24.22.3: `node --test` passed 51 tests without skips; `node probes/w0-baseline.mjs` passed all six named prototype suites. Unit tests include concurrent chat creation, rejecting a caller-supplied chat ID, and refusing to stop a moved or unrelated chat.
- Harness 0.3.0-rc.2, local offline install, Chromium through Playwright 1.66.0: tested desktop and 390px mobile, filtering, task lifecycle, workspace isolation, persistent paused tasks, unsent draft, and reopening the same chat without duplicating text.
- The browser then used Harness Send once against a held localhost fixture response. Supervisor reported the linked agent running. Cancelling the confirmation left it running; confirming Stop changed the native linked status back to idle. Only one task-model request reached the fixture. The test disabled the unrelated automatic title-generation plugin in its disposable profile to isolate this assertion.
- No production profile, paid model, unattended dispatch, repository verification, or Electron path was exercised.
