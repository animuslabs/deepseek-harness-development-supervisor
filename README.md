# Development Supervisor for DeepSeek Harness

Native workspace-aware development supervision: persistent goals, task dependencies, automatic continuation, independent verification, recovery and model routing.

**Status: bootstrap / W0 pending. Not an installable plugin yet.**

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
