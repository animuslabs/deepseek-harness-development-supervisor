# Development Supervisor for DeepSeek Harness

Development Supervisor is a native Harness Web plugin for tracking work and running one explicitly approved task turn in a linked Harness chat. Automated planning and independent verification are future milestones.

**Status: Supervisor 0.5.1 for Harness Web.** Run task previews the stored brief and approved model before sending one prompt. Supervisor reports native running, review and stop states without recording verification or sending follow-ups. Automatic planning, unattended dispatch, subscription integrations and Electron Desktop are not qualified.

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

- **Dashboard:** see the next task, agent runs, work ready for review, and manual tracking. Use search and the status filter to find tasks.
- **Add a task:** enter a title, description, what counts as done, and optional prerequisites.
- **Run task → Confirm and run:** review the exact brief and model first. Supervisor sends one prompt to the task’s linked Harness chat. Existing Harness permissions and provider charges still apply.
- **Agent running → Ready for review:** the state comes from the matching native turn. A successful turn is not proof of verification. Review the changes and acceptance checks, then mark the task done yourself.
- **Stop agent:** stop the linked active turn after confirming. It does not roll back file changes. **Continue in chat** opens the same conversation for a deliberate follow-up; Supervisor does not replay the brief automatically.
- **Concurrent work:** the same Harness home admits only one Supervisor Run per canonical checkout, including Git subdirectory aliases. This does not isolate manual chats, another Harness home, or another editor. A run with uncertain disposition keeps its lease until its linked chat is reconciled. Use Git on the host for canonical checkout discovery.
- **Manual tracking:** choose this for work you’re doing yourself. **Open chat draft** still works for an unsent handoff. Neither action runs an agent.
- **Supervisor → Settings:** save workspace role preferences and see the read-only Harness default. **Run task** uses the saved **Developer** model if it is available, otherwise uses the Harness default only when no Developer preference is set. An unavailable saved model is rejected; it is not silently replaced. Controller, Reviewer, and Verifier preferences are not applied to Run task. The plugin never changes the Harness default. Use the help icon beside a role for guidance on choosing a model.
- Under **Activity and refresh → Harness activity**, check reported agent turns, subagents, jobs and schedules in the selected workspace. These are native Harness signals, not Supervisor-owned runs. The snapshot reports how many sessions it checked.

The same board is available in chat. Open a chat in a registered workspace and use:

- `/supervisor` or `/supervisor list` shows the board and next unblocked task.
- `/supervisor add design Draft the design` adds a task.
- `/supervisor add review after:design Review the design` adds a dependency.
- `/supervisor done design` records manual completion. It does not claim verification.

The board is scoped to the owning Harness workspace and survives host restart. Slash commands remain manual. The 0.5.1 upgrade adds an idempotent checkout-lease table and retains existing boards and model preferences. Test upgrades first in a disposable profile. See the [run hardening evidence](docs/evidence/web-run-hardening.md), [run evidence](docs/evidence/web-run-task.md) and [Settings card checks](docs/evidence/web-settings.md).

### Complex goals

`/supervisor add` records one short task; it does not parse a brief or start work. The proposed next flow is **New Goal**: paste or import a Markdown brief with constraints and acceptance criteria, review a proposed dependency plan and role assignments, then explicitly approve a bounded run. Multi-task orchestration, bounded continuation, and independent verification must be qualified before offering a goal-level Run action.
