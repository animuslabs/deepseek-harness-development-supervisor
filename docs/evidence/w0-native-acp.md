# W0 native ACP evidence (partial)

Host: macOS 27.2.1 / arm64, Node 24.22.3, DeepSeek Harness 0.3.0-rc.2.
Supervisor baseline: GitHub main `ad27e8e6aca6c6143a2d67940e6db13464aa8a51d34294592aa3ad7af39f6960`.

Reproduce with `python3 probes/w0-native-acp.py`. The probe starts the installed ACP executable with a new temporary home, profile, config, data, and two empty workspace directories. It does not read the user's Harness profiles, install plugins, open an HTTP listener, submit a prompt, or use credentials. It stops both ACP processes and deletes that temporary directory.

- `node --test` on the unmodified Supervisor GitHub source snapshot: 33 passed, 0 failed, 0 skipped.
- `python3 probes/w0-native-acp.py`: exit 0. ACP initialized, two distinct sessions were created and closed, and each persisted session appeared only under its own workspace filter after restart. Resuming the wrong workspace was rejected.
- The probe changed the reasoning effort in one session, restarted ACP, resumed that session, and observed the chosen effort. A new session retained the original profile default. An unknown model selection was rejected with invalid-parameters; no prompt or fallback call was made.
- The shipped clean ACP profile advertised one model. This does **not** prove two different working model routes, effective inference identity, live Desktop workspace control, plugin lifecycle, prompt cancellation, or subscription use. The original CLI probe attempted cancellation as a request and received method-not-found; that is not a cancellation test.

Next W0 boundary: load an inert plugin in a disposable profile and use two synthetic provider routes with an instrumented local responder to prove selection, effective route and completion/cancellation. The reference version’s [ACP implementation](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/acp/acp/README.md) is not proof of Desktop workspace integration. Do not start W1 on this evidence alone.
