# W0: native plugin lifecycle and two-route fixture

Tested on macOS 27.2.1 (arm64), Node 24.22.3, DeepSeek Harness 0.3.0-rc.2. Supervisor source baseline: GitHub main `ad27e8e6aca6c6143a2d67940e6db13464aa8a51d34294592aa3ad7af39f6960`.

Run `python3 probes/w0-native-routes.py` with that Harness on PATH. The test needs permission to open an ephemeral server bound only to 127.0.0.1. It boots ACP with a fresh temporary home and profile, passes an explicit environment with a fake credential, and disables the bundled DeepSeek providers. Its synthetic OpenAI-compatible responder observes requests; it does not call an upstream endpoint or run a model. The probe closes the child processes and server and removes the temporary profile.

Observed in the native run:

- A local, inert Cordis fixture loaded and disposed on clean shutdown. Booting without the overlay did not reload it. This validates the overlay lifecycle, not packaging or installing the Supervisor.
- Both synthetic provider/model pairs appeared in ACP. Separate controller and developer sessions reached their assigned endpoint and sent the expected model ID.
- The developer route survived restart and resume. Unrelated new sessions kept the controller route as their original profile default.
- A simulated 429 ended the turn with no second request or fallback. A separate in-flight request settled as cancelled with no retry. An explicit follow-up used the same session and route successfully.

Not verified: a packaged Supervisor plugin, reusing an existing Desktop workspace from a plugin, paid or subscription model calls, and unattended deployment. No normal Harness profile or Git branch was changed. Do not treat this partial W0 evidence as production approval.
