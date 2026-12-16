# Supervisor 0.5.0: confirmed native task run

- The preview is read-only. A workspace- and revision-bound, expiring token ties the displayed brief and model to one submission attempt. A durable reservation prevents a repeat dispatch after admission or ambiguity. No automatic replay, follow-up, or model substitution is performed by Supervisor.
- The linked chat is created or reused through Harness’s ordinary Session Controller. The run selects the approved provider/model for that Session only. The Harness global default is not changed. Before dispatch, a per-agent idle reservation rejects active or queued work, and the scoped pre-step guard checks the approved route for the tracked native turn.
- Queued, running and terminal status are distinct. A matching native `step/start` marks the turn running; the matching successful `turn/end` marks it Ready for review. It does not change manual task completion. Native cancellation is limited to the exact linked chat and cannot undo changes already made.
- A lost submission receipt or interrupted host is not silently retried. Review the linked chat to continue. One confirmed task run is supported; multi-task agent orchestration, restart rebinding of an unsettled turn, and independent verification are not implemented. Existing Harness permissions, configured automation, and provider billing still apply.

## Verification

- macOS arm64, Node 24.22.3: 57 tests passed, including a stale brief, stale token, route selection and absence, cancellation/review separation, successful correlating native turn events, no duplicate prompt, and the uncertain-admission guard. Six named original suites passed the W0 gate.
- Harness 0.3.0-rc.2 through Chromium: preview showed the stored brief and fixture Developer model; opening or cancelling the preview sent nothing. Confirmation sent one completed turn to that exact fixture model, left the unrelated Harness default intact, and surfaced Ready for review without marking Done. A second confirmed turn was held at a local fixture endpoint and stopped from the Supervisor dashboard. Settings, workspace isolation, manual tracking and mobile overflow were exercised.
- All model generation used localhost in a disposable profile; title-generation was disabled for the probe so it counted only the two task turns. No live deploy, real paid run, or production qualification.
