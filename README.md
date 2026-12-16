# Development Supervisor for DeepSeek Harness

Native workspace-aware development supervision: persistent goals, task dependencies, automatic continuation, independent verification, recovery and model routing.

**Status: installable Harness Web pilot for manual task tracking only.** Automatic agent execution, independent verification, subscriptions and Electron Desktop are not qualified.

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
Run `node --test` with Node.js 22+ for the dependency-free bootstrap checks. These are not SDK qualification. No GitHub Actions configured.

## Harness Web pilot

Open a chat in a registered workspace and use:

- `/supervisor` or `/supervisor list` shows the board and next unblocked task.
- `/supervisor add design Draft the design` adds a task.
- `/supervisor add review after:design Review the design` adds a dependency.
- `/supervisor done design` records manual completion. It does not claim verification.

The board is scoped to the owning Harness workspace and survives host restart. The command does not create agent turns, make provider calls, handle credentials or execute shell commands. Package installation was tested in a separate disposable Web profile only. See [pilot evidence](docs/evidence/web-manual-pilot.md) before installing.
