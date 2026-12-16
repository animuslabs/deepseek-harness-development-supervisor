# W0: packaged, read-only workspace discovery

**Result:** passed on macOS 27.2.1 arm64, Node 24.22.3, DeepSeek Harness 0.3.0-rc.2, pnpm 10.11.0. Repository baseline: GitHub main `ad27e8e6aca6c6143a2d67940e6db13464aa8a51d34294592aa3ad7af39f6960`.

Run `python3 probes/w0-workspace-bundle/check.py`. This requires loopback bind permission, installed DSH/Node/npm, and the already cached Corepack pnpm 10.11.0. The probe copies only package-manager code, packs a dependency-free local W0 bundle, installs it through the native plugin CLI with network and package scripts disabled, and reboots the temporary Web profile. It does not open a browser, call a model, inspect session contents, or modify the normal profile.

1. With the new bundle disabled, a fixture created two native registry entries in distinct temporary folders.
2. On restart with the bundle enabled, the packaged service saw both existing workspaces by their exact IDs and returned their canonical directory bindings. It rejected a path submitted in place of an ID and an unknown ID. The workspace and session projections did not change.
3. Native removal succeeded. On restart the service was gone and both pre-existing workspaces were intact.
4. The temporary profile and child processes are cleaned up by the verifier. Corepack discovery and pnpm store spelling were handled by using one canonical temp root and the cached package-manager executable throughout.

**Boundary:** this proves packaging and native Web registry integration for the small read-only probe, not the finished Supervisor. The installed CLI explicitly refuses `--profile desktop` because that profile belongs to the Electron app. Existing Electron workspaces, Desktop events/UI, uninterrupted continuation ownership, worker verification, and subscription use remain unverified. Do not install the package in the regular profile or proceed to W1 solely on this result.
