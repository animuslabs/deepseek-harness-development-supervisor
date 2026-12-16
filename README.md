# Development Supervisor for DeepSeek Harness

Development Supervisor is a native Harness Web plugin for tracking work and preparing workspace-specific model assignments. Automated planning, dispatch and verification are future milestones.

**Status: the 0.2.1 Harness Web pilot has a native Supervisor panel.** Work tracking is manual. Automatic dispatch, independent verification, subscriptions and Electron Desktop are not qualified.

## Start here
- [Engineering specification v2](DEVELOPMENT-PLAN.md)
- [Agent instructions](AGENTS.md)
- [W0 feasibility work package](docs/W0.md)
- [Compatibility matrix](docs/COMPATIBILITY.md)
- [Architecture decisions](docs/ARCHITECTURE.md)
- [Security policy](SECURITY.md)
- [Progress](STATUS.md)

Reuse existing Harness profiles, credentials, sessions, tools and authorized external-agent integrations. No duplicate model registry or authentication. No autonomous release actions.

## Local checks
Run `node --test` with Node.js 22.13+ for the dependency-free bootstrap checks. These are not SDK qualification. No GitHub Actions configured.

## Harness Web pilot

Open **Supervisor** in the Harness Web sidebar and select a registered workspace.

- **Task board:** choose **Add task**, enter a title, and save. The board creates the ID for you. Use **Wait for another task** only when you need a dependency. **Up next** shows the next ready task by title. Mark work done manually; reopen finished tasks from **Done**. A completed dependent must be reopened before its prerequisite.
- Under **Models and activity → Model settings**, load the live Harness model catalog, and save Controller, Developer, Reviewer, and Verifier preferences for this workspace. Saving is configuration only: no model is started and the Harness default is unchanged.
- Under **Models and activity → Harness activity**, check reported agent turns, subagents, jobs and schedules in the selected workspace. These are native Harness signals, not Supervisor-owned runs. The snapshot reports how many sessions it checked.

The same board is available in chat. Open a chat in a registered workspace and use:

- `/supervisor` or `/supervisor list` shows the board and next unblocked task.
- `/supervisor add design Draft the design` adds a task.
- `/supervisor add review after:design Review the design` adds a dependency.
- `/supervisor done design` records manual completion. It does not claim verification.

The board is scoped to the owning Harness workspace and survives host restart. The command does not create agent turns, make provider calls, handle credentials or execute shell commands. The 0.2.1 package uses the same storage schema as 0.2.0 and preserves compatible 0.1.0 boards in the same profile. Test upgrades first in a disposable profile. See [Web panel evidence](docs/evidence/web-panel.md) and [0.2.1 usability checks](docs/evidence/web-ux-0.2.1.md) for what was exercised.

### Complex goals

`/supervisor add` records one short task; it does not parse a brief or start work. The proposed next flow is **New Goal**: paste or import a Markdown brief with constraints and acceptance criteria, review a proposed dependency plan and role assignments, then explicitly approve a bounded run. Working sessions, independent verification, and stop conditions must be implemented and qualified before this can execute.
