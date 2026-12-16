# W0: prototype baseline and native integration blockers

Source: GitHub main `ad27e8e6aca6c6143a2d67940e6db13464aa8a51d34294592aa3ad7af39f6960`.

## Executed on a clean, disposable Linux source snapshot

- Node 24.24.0, Git 2.56.1. No dependency installation, inference, credentials, or live workspaces.
- `node --test` on the unmodified snapshot: exit 0, 33 passed, 0 failed or skipped.
- `node probes/w0-baseline.mjs`: runs the six original suites directly, records a count per named file, and rejects a successful process that reports a skipped or incomplete suite. This probe trusts the fixed, reviewed Node tests; it is not the eventual independent verifier for candidate-controlled code.
- `node --test` also exercises the probe’s acceptance and negative cases.

## Not verified: native Harness

The cloud environment has no `dsh` executable, nor access to the owner’s installed Harness. Node/SQLite results qualify the mock only, not plugin packaging or session APIs. No real SDK calls or Codex runs were attempted.

For W0 on the target installation, pin the installed version first. Using a disposable profile and a synthetic workspace, prove two existing routes using session-local selection. Verify the effective target after restart and that a separate new session retains the original default. Do not copy the Web picker setter: the reference release’s [setter saves the profile default](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/api/session-controller/src/commands.ts#L165-L186). Use mock responses for failure/cancellation first; there must be no automatic paid route substitution.

The reference release’s [Codex adapter](https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/packages/subagent/subagent-codex/README.md) is a one-turn reviewer, not a resumable controller. Installed-version support and subscription entitlement remain unverified. Keep all other W0 capabilities unverified until individual executable evidence is recorded. Do not proceed to W1 until the repository’s W0 exit gate is met.
