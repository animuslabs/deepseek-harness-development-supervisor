# Project status

Date: 2026-12-16

- Bootstrap and experimental core integrated into main by owner authorization.
- Experimental modules: dependency validation, scheduling, retries, target routing, budget admission, execution reducer, structural receipt binding, mock adapter, revisioned SQLite storage, durable dispatch coordination and AI controller proposal/context/instruction contracts.
- macOS Node 24.22.3: 65 tests passed without skips, and the [named prototype-suite gate](docs/evidence/w0-prototype-baseline.md) passed for all six original suites. The packaged 0.1.0 Web command and restart checks passed in a disposable profile.
- W0: pending full qualification; native ACP, mock routes and packaged Web workspace checks ran on Harness 0.3.0-rc.2; full qualification is still open.
- W1–W7: not started; experimental core is not production implementation.
- Harness Web pilot: workspace dashboard, task briefs, tracking, and one confirmed native turn per task using an exact prompt/model preview. Native Stop works on the linked active turn; a matching completed turn becomes Ready for review, not Done. No unattended dispatch or independent verification.
- Settings: a dedicated card per workspace with live catalog, read-only host default, and role preferences. Explicit runs use the configured Developer preference when set; the other roles are not routed.
- 0.5.1 audit corrections: one writer among Supervisor-managed runs sharing a Harness home, exact-turn Stop confirmation, native prerequisite freezes, restored-input veto and matching discard handling. Compact role insights are on the Settings help icons.
- SDK compatibility and subscription integrations: unverified.
- License: owner decision pending.

Next action: try the task workflow in a nonproduction workspace. Build goal intake, approval, and orchestration separately; full W0 qualification is still open.
