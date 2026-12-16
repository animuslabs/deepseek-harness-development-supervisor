# Supervisor 0.2.0 Web panel evidence

Tested on macOS arm64 with Node 24.22.3, DeepSeek Harness 0.3.0-rc.2 and Playwright 1.66.0 Chromium. Fresh, disposable DSH_HOME, local loopback listener, synthetic registered workspaces, synthetic activity, and a fixture model catalog. No actual model execution, personal workspace data, production profile edits or credential reuse.

- `node --test`: 45 tests passed, zero failed or skipped; includes exact workspace access, input bounds, dependency transitions, source status gate, and opening a 0.1.0 board unchanged.
- `node probes/w0-baseline.mjs`: all six named prototype suites passed.
- `python3 probes/web-panel/check.py`: installed an offline packaged tarball and used the actual Web sidebar, owner-only Fetch route and browser-host session. Anonymous requests and unmarked owner requests were rejected. Created a dependency, observed the dependent task blocked and then ready, saved a model preference against the native fixture catalog, and confirmed preference and activity isolation between workspaces. Restarted the host and opened a new browser session, checked task and preference persistence, cleared the preference, and checked a 410px viewport.
- The observed activity fixture simulates a native subagent signal; the plugin reads existing live-host activity when asked but does not launch agents. Model preferences do not change defaults or authorize spending.

To repeat the browser test, use an installed dsh, Node, npm, cached pnpm, and a locally installed Playwright module and Chromium. Set PLAYWRIGHT_MODULE to the Playwright index.mjs path and PLAYWRIGHT_BROWSERS_PATH to the Chromium cache directory. The script refuses to install registry dependencies and never targets the user's running profile.
