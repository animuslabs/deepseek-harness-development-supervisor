# Development Supervisor for DeepSeek Harness

Development Supervisor is a native Harness Web plugin for tracking work and preparing workspace-specific model assignments. Automated planning, dispatch and verification are future milestones.

**Status: Supervisor 0.4.1 for Harness Web.** The workspace dashboard tracks manual work and shows live activity for explicitly linked Harness chats. It can stop a linked chat’s active turn after confirmation. The user still sends the prompt in Harness; automated dispatch, independent verification, subscriptions and Electron Desktop are not qualified.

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

- **Dashboard:** see the next task, ready/in-progress/paused-or-waiting/done totals, and which linked chats have live agent turns. Use search and the status filter to find tasks.
- **Add a task:** enter a title, description, what counts as done, and optional prerequisites.
- **Start tracking → Pause tracking → Resume tracking:** update the task’s board status. These controls do not operate an agent. Use **Details** to edit the brief and progress notes, mark it done, or delete it. Deletion requires confirmation and is refused during active work or if another task depends on it.
- **Open chat draft:** create one dedicated, linked Harness chat in the selected workspace. The saved brief opens unsent. Review it, choose a model in Harness if needed, and send it yourself. **Open linked chat** returns to the same conversation without appending another brief.
- **Stop agent turn:** when the dashboard detects an active turn in that exact task chat, open its details and confirm **Stop current turn**. This requests native Harness cancellation; it does not undo work, touch other chats, or stop queued work. To continue, reopen the linked chat and send a follow-up.
- Open **Supervisor → Settings**. The card shows the current workspace, the read-only Harness default, and model preferences for Controller, Developer, Reviewer, and Verifier. Choices save immediately for this workspace. They do not route linked chats yet; choose the active model in the linked Harness chat. Use Harness Settings to configure providers or credentials.
- Under **Activity and refresh → Harness activity**, check reported agent turns, subagents, jobs and schedules in the selected workspace. These are native Harness signals, not Supervisor-owned runs. The snapshot reports how many sessions it checked.

The same board is available in chat. Open a chat in a registered workspace and use:

- `/supervisor` or `/supervisor list` shows the board and next unblocked task.
- `/supervisor add design Draft the design` adds a task.
- `/supervisor add review after:design Review the design` adds a dependency.
- `/supervisor done design` records manual completion. It does not claim verification.

The board is scoped to the owning Harness workspace and survives host restart. The command does not create agent turns, make provider calls, handle credentials or execute shell commands. The 0.4.1 package keeps the same storage schema and existing boards in the same profile. Older records open with empty detail fields. Test upgrades first in a disposable profile. See [Web panel evidence](docs/evidence/web-panel.md) and [0.4.0 dashboard and linked-chat checks](docs/evidence/web-dashboard.md). See the [0.4.1 settings check](docs/evidence/web-settings.md) for workspace and keyboard coverage for what was exercised.

### Complex goals

`/supervisor add` records one short task; it does not parse a brief or start work. The proposed next flow is **New Goal**: paste or import a Markdown brief with constraints and acceptance criteria, review a proposed dependency plan and role assignments, then explicitly approve a bounded run. Working sessions, independent verification, and stop conditions must be implemented and qualified before this can execute.
