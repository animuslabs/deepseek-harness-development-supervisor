# Harness Web manual Supervisor pilot

**Candidate:** 0.1.0, developed against repository main `ad27e8e6aca6c6143a2d67940e6db13464aa8a51d34294592aa3ad7af39f6960`.

Native check: `python3 probes/web-manual/check.py` on macOS 27.2.1 arm64, Node 24.22.3 and DeepSeek Harness 0.3.0-rc.2. This calls the actual Web host command registry, not a model or the browser UI. It packages and installs offline into a temporary profile, with two synthetic registered workspaces and one unregistered directory. Built-in remote providers are disabled. The Web listener is loopback-only.

- The packed plugin registers `/supervisor`. Native commands added tasks, rejected premature manual completion, recorded completion and identified the newly unblocked task.
- Commands in an unregistered directory were refused. Equal task IDs in two workspaces retained different records. After a clean host restart and new sessions, the original task statuses and separation were intact.
- Unit checks include dependency validation, duplicate IDs, workspace binding, reopening SQLite and cancellation before mutation. Manual completion is deliberately labeled unverified and is never propagated to the experimental worker, verifier or dispatcher.
- This is not a hosted service, Electron qualification, browser walkthrough, autonomous controller, or approval for unattended execution. Activity may appear in the native command log; never put secrets in task titles.

To opt in manually, first create a separate Harness Web profile. With the local archive and a matching installed Harness, install into that named profile with `dsh plugin --profile <pilot-profile> add --offline --ignore-scripts /absolute/path/to/archive.tgz`. Use a registered disposable workspace; do not install into the normal profile until reviewed. The plugin registers no shell or agent tools and it does not transmit the board to a provider. The board sits in the named `development-supervisor` directory under the selected Harness home, with each record keyed by native workspace ID. For stricter isolation use a separate `DSH_HOME` as the probe does.
