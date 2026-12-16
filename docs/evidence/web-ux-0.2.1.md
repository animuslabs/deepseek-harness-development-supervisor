# Supervisor 0.2.1 usability update

## What we fixed, ranked by user impact

1. Creating a task required a system identifier before the first useful action. The board now starts with one primary **Add task** button and a title field. It generates an ID within the existing board transaction; explicit IDs and slash commands remain compatible.
2. Progress used one raw identifier and separate counters. The task title now appears in **Up next**. **Ready to work on**, **Waiting**, and **Done** match the user's decisions; waiting tasks name unfinished prerequisites. The completion action still does not verify a task.
3. Task creation competed with model settings and activity controls. Secondary controls now appear under **Models and activity**; prerequisites and completed tasks are disclosed separately. Selecting another workspace keeps the details area open but clears its old activity.

## Implementation and validation

- `src/web/client.js`: Harness Button primitive, theme tokens, semantic form and disclosure controls, explicit focus visibility, Escape/focus return, single-column narrow layout. No new runtime dependency or animation.
- `src/web/board.mjs`, `src/web/api.mjs`: optional generated task IDs; same storage, permission checks, dependency rules and explicit-ID contract. Duplicate titles within a workspace get separate IDs.
- macOS Node 24.22.3: `node --test` passed 46 tests; all six suites passed the named W0 baseline; syntax and whitespace checks passed.
- Harness 0.3.0-rc.2 browser probe: title-only creation, keyboard open and Escape, dependency blocking, completion/reopen, secondary controls, no data leakage between two synthetic boards, owner API admission, and persistence after host restart. Checked the panel at 1250px and 390px. Used local fixture model metadata only.
- Browser checks and keyboard walkthrough are not a full WCAG audit, screen-reader validation, or Electron qualification.

The remaining first-run gap is goal intake and planning. This release intentionally does not suggest that adding a task will run an agent.
