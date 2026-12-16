# Supervisor 0.3.0 task lifecycle

## Delivered

- **Details** stores a brief, acceptance criteria, and a progress note. It can edit task prerequisites; cyclic dependencies and introducing unfinished prerequisites to active or completed work are rejected.
- **Start tracking, Pause tracking, Resume tracking, Mark done, Reopen** update persisted board state. They do not execute or cancel Harness work. The board distinguishes inferred waiting from a manually paused task.
- **Open chat draft** uses native workspace navigation and draft initialization. It appends the stored task brief to the existing unsent draft if there is one. The user reviews and sends it in Harness; the plugin never submits a turn or selects a paid fallback. The board returns to the selected workspace after chat navigation in the same tab.
- **Delete task** is confirmed separately and refused if the task is currently in progress or still referenced. This does not delete any Harness session. Optimistic revision tokens protect tasks against stale edits and removals.

## Verification

- Node 24.22.3 on macOS arm64: `node --test` passed 48 tests, zero skipped; `node probes/w0-baseline.mjs` passed six named prototype suites. Syntax and whitespace checks passed.
- Native local Harness 0.3.0-rc.2, offline installed tarball, Chromium 1.66.0 Playwright: dependency admission, start/pause/resume, saving brief and notes, rejecting in-progress removal, confirmed deletion and cancel, and isolation across two registered synthetic workspaces.
- Browser restart preserved the paused state and saved task brief. The browser displayed the brief in the native unsent composer, then returned to the same board. The test did not submit the draft. Verified the narrow panel at 390px.
- No live workspace, production profile, real credential, model generation, actual cancel or agent execution was used. This is not qualification of automated Supervisor execution.
