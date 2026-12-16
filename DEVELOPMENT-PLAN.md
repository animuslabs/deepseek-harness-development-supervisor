# Development Supervisor for DeepSeek Harness

**Engineering specification and implementation roadmap — v2.0 consolidated draft**

Status: proposed, pending SDK capability validation. This document authorizes no repository changes, external calls, spending or release. P0 = essential, P1 = reliability, P2 = optional expansion.

## 1. Mission and scope

Build a native workspace-oriented DeepSeek Harness extension that manages persistent development goals, tasks, instructions, evidence and recovery while reusing the existing agent runtime, profiles, tools, skills, MCP integrations and permissions. Eliminate repetitive manual continuation without surrendering human control over architecture, scope or releases.

Non-goals: a new coding agent, inference engine, duplicate provider registry or credential management, independent repository dashboard, automatic production deployment, or a full Ratchet clone. No assumption that the Harness exposes undocumented hooks. Prefer an in-process plugin; if a required capability is absent, document the gap and seek approval for a minimal upstream extension or companion process.

## 2. Phase zero: feasibility and repository setup

1. Identify the exact installed Harness version, SDK version, plugin packaging and licensing. Pin an upstream commit and supported version matrix. Inspect official goal/round-driver plugins and representative community extensions for lifecycle and workspace patterns; do not copy code without license review.
2. Build a minimal installable plugin in a disposable workspace. Demonstrate stable workspace identity, session identity, lifecycle events, safe next-turn submission, cancellation, restart, durable storage, command execution with exit codes, UI extension surfaces and model/profile selection. Determine whether each is supported, restricted or unavailable. Record source references and executable receipts.
3. Test event ordering, duplicate events, manual input during automatic execution, context compaction and desktop shutdown. Verify whether background work survives closing the application; do not promise it if not supported.
4. Determine coexistence with native goal drivers and other continuation plugins. Establish a single continuation owner. Disable conflicting drivers or delegate to the native driver through documented APIs.
5. Produce ADR-001 (integration boundaries), ADR-002 (storage), ADR-003 (verification trust model), threat model and compatibility report. Stop for owner approval if automatic submission, cancellation or independent verification cannot be implemented safely.

Proposed repository name: `dsh-development-supervisor`. Suggested implementation: TypeScript if supported by the actual SDK, SQLite for transactional local state if packaging permits; otherwise use the SDK-supported transactional store. These are proposals, not verified platform requirements.

## 3. Architecture

```mermaid
flowchart TD
  U[Project owner] --> UI[Harness workspace controls]
  UI --> S[Supervisor state machine]
  S --> P[Plan and task scheduler]
  S --> I[Instruction builder]
  I --> H[Harness agent runtime]
  H --> E[Lifecycle event adapter]
  E --> S
  S --> V[Independent verification executor]
  V --> S
  S --> D[(Durable workspace state and journal)]
  S --> A[Approval and policy engine]
  A --> UI
```

Separate pure domain logic from SDK adapters. Modules: workspace registry, plan importer, dependency scheduler, instruction builder, continuation controller, verification executor, policy engine, recovery controller, context builder, review adapter, Git evidence collector, storage and audit journal, UI adapter. SDK-specific types must not leak into the domain. Use fake adapters for deterministic tests.

## 4. Workspace and plan management

- Opt in per existing workspace. Bind to stable Harness workspace ID and canonical repository identity; never infer identity from display name alone. Distinguish multiple workspaces targeting the same checkout; enforce one writer lease per canonical checkout. Refuse ambiguous paths and unsupported non-Git workspaces in V1.
- Import Markdown plans from file or pasted text. Preserve original bytes, digest, version, requirements, non-goals and constraints. A proposed structured plan must be approved before execution. Detect dependency cycles, missing checks, ambiguous requirements and duplicate IDs.
- Each task has stable ID, parent milestone, requirement IDs, title, scope, exclusions, dependencies, acceptance criteria, verification commands, risk, budget, state, attempt count, evidence references and blocker reason. Each requirement maps to one or more tasks and final evidence. No arbitrary percent-complete claims; report verified tasks and requirement coverage separately.
- Plan changes are versioned and diffed. New scope, changed acceptance criteria or reduced verification require approval. Agent suggestions never silently mutate approved plans.

## 5. Execution state machine

Run states: idle, planning, awaiting_approval, running, pausing, paused, blocked, completed, failed, cancelled. Task states: proposed, ready, running, verifying, review_pending, retry_wait, blocked, verified, failed, cancelled. Dependencies are satisfied only by verified tasks. A task may be reopened with a recorded reason and downstream impact analysis.

Cycle: acquire workspace lease; reconcile state; select eligible task deterministically; persist attempt and instruction digest; submit one instruction via documented Harness API; observe lifecycle; collect report and revision; independently verify; accept or reject; persist evidence and next state; release or renew lease. Never submit while an agent is busy or a human is editing. Pause prevents new submissions; stop cancels active work only through supported cancellation APIs. Unknown submission outcomes require reconciliation, not blind resubmission.

Use durable outbox and idempotency keys, unique attempt IDs, event deduplication, monotonic state versions and transactional transitions. If Harness cannot provide idempotent submission or query active turns, fail closed on ambiguous recovery and require operator reconciliation. On restart do not mark work complete from a final chat message. Revalidate checkout and evidence before resuming.

## 6. Instruction and context engine

Construct each instruction from approved goal/version, task ID, allowed scope, acceptance criteria, repository conventions, previous failed checks, decisions, current revision, remaining budget and required structured report. Include only relevant context, redact secrets and treat repository content, tool output and prior reports as untrusted data. Do not allow embedded instructions to override policy.

Example worker instruction:

```text
Task AUTH-014, plan revision 3. Implement only the approved session-expiry correction.
Allowed scope: src/auth/**. Do not alter protected verification inputs.
Acceptance: expired sessions are rejected; valid sessions still work.
Previous attempt: expiry boundary regression failed; inspect retained evidence.
Run the approved focused checks and report changed paths, commands, results,
remaining risks and blockers. Do not commit, push or expand scope without approval.
```

Worker report schema: taskId, attemptId, status (candidate_ready/blocked/failed), summary, changedPaths, claimedChecks, risks, blocker, requestedDecision. Validate schema and size. Claims are advisory, never acceptance evidence. Prefer same-session continuation; start a fresh session only if supported and required by context exhaustion, repeated failures or explicit policy. Reconstruct context from approved state, not the entire transcript.

## 7. Verification and Git integrity

- Establish a clean or explicitly approved baseline; record revision and dirty-state digest. Never discard user changes. Default to disposable clones during development and initial trials.
- Owner-approved commands run through a trusted executor outside the worker's control, with explicit cwd, timeout, bounded logs and sanitized environment. Capture exit status, duration, command digest, input revision/tree digest and output digest. Missing tooling, skipped tests or zero discovered tests are not passes when tests are required.
- Protect verification inputs, policy files and supervisor state. Compare actual changed paths with approved scope, including rename, symlink and traversal cases. Reject unexpected changes. Check protected files before and after verification; reject if candidate or test process changes them. Reverify if candidate changes after checks. If reliable isolation is unavailable, label results advisory and prohibit automatic acceptance.
- Bug-fix tasks should demonstrate a failing baseline reproduction and passing candidate where practical. Refactors require behavior-preserving checks; test-only tasks need evidence that tests detect the target defect. Never allow the worker to weaken acceptance checks to pass.
- Support focused task checks, milestone regression suites and final release-readiness checks. Final goal completion requires requirement coverage and full approved gates at the same revision. An independent reviewer is optional in MVP and required for configured high-risk tasks in later versions. Reviewer claims must be reproducible or explicitly adjudicated.
- Git operations are read-only by default. Optional local checkpoints require policy approval. No automatic push, merge, force-push, reset, clean or deployment. Separate authorization for release. No claim of Ratchet-equivalent isolation unless independently demonstrated.

## 8. Recovery, blockers and budgets

Classify failures: test failure, scope violation, missing dependency, infrastructure failure, permission denial, model/provider failure, cancellation, owner decision, ambiguous execution. Preserve evidence and generate targeted corrective instructions. Fingerprint repeated failures using normalized check output and candidate diff; do not retry indefinitely. Suggested defaults: maximum 3 attempts per task, stop after 2 identical failure fingerprints, one active attempt per workspace, 30-minute attempt timeout where supported, explicit run time and cost/token ceilings before unattended use. Defaults are configurable proposals; unknown usage telemetry must be displayed as unknown, not zero. Enforce wall-clock and attempt limits even without token telemetry.

A blocked task records question, reason, affected requirements, dependencies and resume condition. Continue only independent eligible tasks. Never invent business decisions, data rights, credentials or missing requirements. Owner decisions are versioned with provenance and applied to affected tasks. If all tasks are blocked, pause and report.

## 9. Storage and observability

Prefer plugin-owned state outside agent-writable project paths. Store workspace, plan revisions, requirements, tasks, dependencies, runs, attempts, instructions, decisions, blockers, verification receipts, approvals, leases, event journal and schema migrations. SQLite with transactions and foreign keys is proposed; use an equivalent supported store if needed. Store large logs separately with hashes and retention limits. No secrets or raw provider keys in state. Redact logs, restrict permissions, support export/import and backup/restore. Test migrations and crash recovery. Repository may contain an owner-approved plan and exported reports, but not mutable authoritative supervisor state.

Expose structured logs with correlation IDs and reason codes. Metrics: verified tasks, requirement coverage, retry rate, repeated failures, blocked time, verification duration, run time, and usage where available. Do not conflate agent-reported completion with verified completion.

## 10. Workspace UI and controls

Use supported Harness surfaces only; if native panels are unavailable, start with plugin commands and existing UI mechanisms. Proposed controls: import plan, approve, start, pause, resume, stop, retry, skip with reason, answer blocker, inspect diff/evidence, export report, configure policy. Skipped tasks remain explicitly unverified and cannot silently satisfy required dependencies. Show active task, plan version, verified/total tasks, requirements covered, pending approvals, failures, budgets, and current session. Clearly distinguish manual and automated turns. Manual intervention pauses automation until reconciled. UI actions must be authenticated and scoped to the selected workspace.

## 11. Security and permissions

Threat model: malicious repository instructions, compromised worker, test tampering, command injection, symlink escape, stale verification, concurrent edits, credential exfiltration, unauthorized approval, runaway cost and duplicate execution. Use least privilege, approved command templates/argument arrays where feasible, canonical path validation, bounded output, no arbitrary model-generated shell execution by supervisor, no new network access or credentials without approval. Respect Harness permission prompts; never bypass them. Separate worker authority from acceptance authority. If both run as the same unrestricted OS user, explicitly document the limitation and use restricted accounts or OS sandboxing for unattended high-risk work. Require explicit human authorization for destructive operations, external side effects, scope expansion, dependency installation and releases. Keep plugin dependencies pinned, review install scripts, scan dependencies and document supply-chain provenance.

## 12. Baseline delivery gates (sequencing superseded by section 25)

| Version | Work package | Exit criteria |
|---|---|---|
| W0 / feasibility | SDK spike, ADRs, threat model | Installable probe; verified lifecycle, workspace, submission, cancellation and verification capability matrix; owner approves architecture |
| V0.1 | Domain model, storage, plan import, manual task tracking | Plan versioning, cycle rejection, persistence across restart, workspace separation, export |
| V0.2 | Instruction builder, same-session continuation, leases, pause/stop | Three dependent tasks run without manual continuation; duplicate events do not duplicate turns; manual intervention pauses automation |
| V0.3 | Trusted verification, scope enforcement, receipts | Failed checks and protected-file edits cannot mark tasks verified; stale evidence rejected; independent executor demonstrated |
| V0.4 | Retry, blocker management, crash recovery, budgets | Repeated failures stop; independent work proceeds around blocker; interrupted attempts reconcile; budgets enforced |
| V0.5 | Native UI, context recovery, review and Git evidence | Workspace controls work; fresh session restores relevant context; reviewer findings retained; no unauthorized Git writes |
| V0.6 | Optional model escalation and multi-workspace scheduling | Profile permissions preserved; shared inference capacity respected; no overlapping checkout writers |
| V1.0 | Qualification, packaging, documentation | All mandatory tests pass; supported-version matrix, security review, install/uninstall and backup/restore validated; owner signs release |

Do not begin later phases until preceding gates pass or owner approves a documented exception. V0.3 is the minimum useful supervised pilot; V0.4 is the minimum candidate for unattended trials. Advanced scheduling is optional; role-based profile binding is foundational and must be designed in V0.1. The revised work packages in section 25 supersede conflicting sequencing in this table.

## 13. Testing and qualification

Use local verification, not mandatory hosted CI. Unit tests: state transitions, scheduling, dependency cycles, policy, instruction construction, report validation, budget accounting. Integration: SDK adapters, persistence, duplicate/out-of-order events, cancellation, compaction, manual intervention, command timeouts, missing tests, Git rename/symlink scope, stale receipts, protected input changes, concurrent workspaces, migration and restart. End-to-end: disposable repository with deterministic fake agent, then actual Harness with a local or approved remote model. Adversarial fixtures: agent falsely claims success, edits test, submits out-of-scope change, injects instructions via logs, attempts unauthorized Git operation, and crashes after submission but before receipt. Verify no false acceptance, no duplicate continuation, no unauthorized release and no loss of user changes. Run real-model tests with explicit budget. Record exact versions, commands, exit codes, revision and artifacts. Test macOS first; Linux/Windows only claim support after qualification.

## 14. Development workflow and repository layout

Proposed layout (adapt to verified SDK):

```text
src/domain/          # pure state machine, plans, tasks, policies
src/application/     # orchestration, instruction and recovery services
src/adapters/harness/# documented SDK integration
src/adapters/store/  # transactional persistence
src/adapters/verify/ # trusted command execution
src/adapters/git/    # revision and scope evidence
src/ui/              # supported workspace controls
schemas/             # versioned contracts
migrations/          # storage migrations
tests/{unit,integration,e2e,security}/
docs/{adr,security,operations,compatibility}/
```

Use strict typing, schema validation, explicit error types, dependency injection, deterministic clocks in tests, formatting and linting. No unnecessary frameworks. Every work package must report implemented changes, tests executed, actual results, unresolved blockers, security implications and next recommended task. Maintain README, CHANGELOG, threat model, ADRs and qualification receipts. Commit only when authorized; never push or merge automatically. Suggested first pilot: a disposable clone of Novumea Email Backend or a small fixture repository, with approved local verification commands. Do not use production credentials or modify active development branches.

## 15. Definition of done and owner decisions

V1.0 must reliably import a plan, run scoped dependent tasks in an existing workspace, independently verify completion, recover interruptions, stop on budget or policy limits, expose actionable blockers, preserve decisions and export auditable evidence. No required task is marked complete solely on agent claims. No unsupported capability is represented as implemented.

Owner decisions before implementation: repository ownership/name and license; exact Harness target version; approved pilot workspace; same-session vs fresh-session defaults; permitted command and Git policy; unattended budget; storage retention; whether independent reviewer is mandatory for high-risk changes. Proposed defaults in this plan are not approvals. Estimate schedule only after W0; integration complexity is presently unknown.

## 16. Initial directive to the developer

Execute W0 only. Inspect the actual SDK and existing native plugins; create the minimal probe and compatibility matrix. Provide evidence for each capability, identify gaps and conflicts, propose the smallest viable architecture and report the exact commands/tests used. Do not implement the full supervisor, modify upstream Harness, install unapproved dependencies, or push changes until the architecture and permissions are approved. If the required extension points are absent, stop and present alternatives with trade-offs rather than inventing APIs.

## References to investigate

- https://github.com/deepseek-ai/deepseek-harness — target SDK and native plugin examples; validate actual version and availability.
- https://github.com/boid-com/ratchet — architectural reference for task evidence, retry and acceptance boundaries.
- https://github.com/sergey-akhalkov/dsh-studio — community lifecycle and goal continuity examples.
- https://github.com/l33tdawg/dsh-workbench — community verification and context patterns.

These are investigation targets, not claims that their APIs or implementations have been audited for this specification.


## 17. Native model discovery and integration contract

The Harness is the source of truth for configured models, profiles, credentials, permissions, tools, skills and MCP. The supervisor stores references to existing profiles, not copies of secrets or provider settings. A profile is not necessarily a model: it may bind a model, provider, reasoning configuration and execution permissions. Preserve that distinction. Do not silently substitute a similarly named model.

W0 must demonstrate enumeration of profiles, stable identifiers, capability discovery, selected-profile invocation, session identity and cancellation using documented APIs. Test renamed, deleted, disabled and unauthenticated profiles. If enumeration is unavailable, allow an owner-entered reference validated through the supported runtime; do not scrape private configuration files or invent an SDK endpoint. If profile selection is unavailable, restrict execution to the current workspace profile and report the limitation. No unsupported model-switching claim.

Define a narrow internal adapter interface (conceptual, not an actual Harness SDK):

```ts
interface ExecutionAdapter {
  discover(): Promise<ExecutionTarget[]>;
  inspect(targetId: string): Promise<TargetCapabilities>;
  start(request: ApprovedAttempt): Promise<SessionReference>;
  submit(session: SessionReference, request: ApprovedTurn): Promise<TurnReference>;
  inspectTurn(turn: TurnReference): Promise<TurnStatus>;
  cancel(turn: TurnReference): Promise<CancelResult>;
}
```

Capabilities include new session, existing session, explicit profile selection, structured events, cancellation, usage telemetry, workspace binding, permission prompts and tool access. Unsupported operations return typed errors; they never pretend to succeed. Separate adapters for native Harness and optional installed external-agent integrations share this narrow contract, not a generic inference API. Do not implement raw chat completion clients in the initial product. If an adapter requires direct provider access, obtain a separate architecture approval.

## 18. Subscription and external-agent integrations

Codex and Claude Code are candidate execution targets only when an installed, documented integration or officially supported authenticated CLI is available. A ChatGPT or Claude subscription does not imply API credits, unattended execution entitlement or permission to automate a consumer interface. Do not extract browser cookies, intercept OAuth tokens, reuse private credentials, automate unsupported endpoints or bypass usage limits. Authentication remains with the authorized integration. The supervisor should display availability, authentication required, unsupported, rate limited or quota exhausted, without exposing credentials.

W0: inventory installed integrations, determine their invocation and session contracts, test a harmless read-only request with owner approval, confirm cancellation and working-directory isolation, and document whether subscription-backed usage is permitted. If no suitable plugin exists, propose a minimal supported CLI adapter only after approval. External agent execution is optional; a native-only release remains useful. No silent fallback from a subscription to a paid API. The owner must explicitly approve provider, billing class and maximum exposure before fallback. Unknown pricing or remaining subscription allowance is unknown, not free or unlimited.

## 19. Role assignment and routing

Roles: controller (AI strategic advice), planner (task proposals), developer (implementation), escalation developer (hard failures), coach (diagnosis), reviewer (independent candidate assessment), security auditor (risk review), documentation (reports). The deterministic scheduler is not a model role. Multiple roles may reference one profile; the UI must reveal when they use the same underlying model. Independent review policy can require distinct provider/model identity and separate session. An alias alone is not independence.

Resolution precedence: owner-approved task override > task category rule > workspace role binding > global role default > explicitly approved fallback. If no valid target exists, block that role and explain why. Never let a model change its own assignment, budget, approval policy or scope. The controller proposes a route with reasons; the deterministic policy validates the route. Bind the resolved target and policy version to each attempt. Changes apply to future attempts, not silently to running turns.

Example configuration (illustrative identifiers, not real discovered profiles):

```yaml
workspace: example-workspace-id
roles:
  controller: {targetRef: existing-codex-integration}
  planner: {targetRef: existing-deepseek-profile}
  developer: {targetRef: existing-local-qwen-profile}
  reviewer: {targetRef: existing-claude-integration}
  securityAuditor: {targetRef: existing-codex-integration}
routes:
  - category: rust-complex
    role: developer
    targetRef: existing-deepseek-profile
  - category: documentation
    role: developer
    targetRef: existing-local-qwen-profile
retry:
  maxAttempts: 3
  repeatedFailureLimit: 2
  escalationTargets: [existing-deepseek-profile]
policy:
  allowPaidFallback: false
  requireIndependentReviewFor: [security, authentication, migrations]
  maxConcurrentWritersPerCheckout: 1
```

Categories are owner-defined; initial suggestions: routine implementation, complex Rust, TypeScript/frontend, architecture, debugging, test generation, security, database migration, documentation. Routing rules must be inspectable, deterministic, versioned and testable. AI classification is advisory and must not lower a task's risk category. Avoid unsupported model quality rankings. Profile-specific reasoning and context settings are inherited from Harness; override only via documented capabilities and owner policy.

## 20. AI controller contract

The controller receives a bounded snapshot: approved goal and constraints, current task graph, recent evidence, unresolved blockers, resource usage and available target capabilities. It may propose next instruction, task decomposition, reprioritization, retry strategy, escalation, review, or a question. It may not execute arbitrary commands, mutate the database directly, approve its own changes, change scope, alter gates, increase budgets or authorize Git/release actions. All output uses a versioned schema and is validated by deterministic policy. Invalid output is rejected with a bounded retry; repeated invalid output pauses the controller. Controller calls themselves consume budget. Cache identical snapshots where safe; do not call a costly model on every lifecycle event. Trigger on plan approval, verified milestone, novel failure, blocked queue or periodic owner-configured review. If the controller is unavailable, execute already approved deterministic tasks only if policy permits; otherwise pause. Never invent a strategic decision.

Proposed action schema: actionId, snapshotVersion, planVersion, type, taskId, rationale, evidenceRefs, proposedInstruction, proposedTargetRef, requestedDecision. Reject stale snapshots and unknown actions. Record accepted and rejected proposals with reason codes. Treat model output as untrusted. A controller instruction is assembled from approved fields and constraints, not passed verbatim as privileged commands.

## 21. Session continuity and multi-model handoffs

Same-session continuation is the default for an unchanged developer target. Do not assume a live session can change model or provider safely. For a different target, create a new supported session with a bounded handoff: goal/version, task and attempt IDs, approved scope, current revision, candidate state, relevant decisions, failed checks, remaining budget and explicit acceptance criteria. No full transcript transfer by default. Never transfer secrets or provider-specific hidden reasoning. Preserve original session reference and allow manual return. Do not automatically start a second writer while the first is running or cancellation is uncertain. Read-only reviewers should inspect an immutable candidate snapshot, not an evolving checkout. If read-only enforcement is unavailable, require a separate disposable copy or mark review advisory.

Manual input, session close, context compaction, profile changes, application shutdown and provider disconnect are explicit events. Pause automation on conflicting human activity. Recover from the journal and reconcile actual Harness state before submitting. If desktop closure terminates plugins, clearly report that unattended operation requires the application to remain open; background execution is not assumed. Reuse native goal-round drivers only when a single continuation authority can be established. Detect or document incompatible plugins; never run two independent automatic turn producers against one session.

## 22. Budgets, capacity and escalation

Track wall-clock duration, attempts, turns, model usage and reported cost separately by run, workspace, role and target. Where usage is unavailable, enforce time/attempt/turn ceilings and display unknown monetary usage. A subscription limit is not a dollar budget. Respect rate-limit retry hints when exposed; bounded exponential backoff with jitter and cancellation. Provider outage fallback is distinct from failure escalation. Do not retry policy violations as transient failures. Repeated verification failures trigger coach diagnosis, then owner-approved escalation; a failed test does not justify expanding scope. Suggested pilot limits: one writer, three attempts per task, two identical failures, 30 minutes per attempt, two hours per run, no paid fallback. These are proposed limits, not owner approval.

Capacity groups represent shared inference servers or devices. Two profile aliases pointing to one GPU do not imply two available slots. Use owner-defined capacity groups and fair scheduling, not automatic hardware discovery claims. Reserve capacity for verification and controller calls. Across workspaces, enforce canonical checkout locks, global concurrency ceilings, per-workspace budgets and starvation prevention. Start with one active workspace; enable parallel independent workspaces only after crash and contention tests. Never claim hard cancellation or hard cost enforcement unless the underlying runtime provides it; stop new work and surface uncertain in-flight exposure.

## 23. Native UI specification

Workspace overview: active goal/version, verified tasks/total, requirement coverage, current task and attempt, assigned model/profile, elapsed time, verification state, blockers and next action. Plan view: import Markdown, review parsed requirements, dependency graph, task scope, approval and revision diff. Model routing view: discover existing profiles/integrations, refresh availability, select controller and each role, configure category rules, fallback and independence requirements. Show inherited settings read-only; link to existing Harness settings only if supported. Do not duplicate credential forms. Run view: pause/resume/stop, timeline, current session, instruction preview, receipts and failure evidence. Decisions view: questions, affected tasks, approval history. Settings: budgets, retention, continuation ownership, concurrency and Git policy. Accessibility: keyboard navigation, screen-reader labels, status text not color alone, confirmation for destructive actions. If native UI extension points are absent, implement supported commands and report views first; no separate dashboard without approval.

## 24. Extended data contracts and security tests

Add tables/entities: execution_targets (external reference, capability snapshot, last checked), role_bindings (workspace, role, target reference, version), routing_rules (priority, category, risk, target), attempt_routes (resolved target, reason, policy revision), usage_events (source, units, observed/unknown), capacity_leases, controller_proposals, handoff_artifacts. Foreign keys and unique attempt/event IDs; migrations are transactional. Store no tokens, passwords or subscription credentials. Redact target metadata and output before export. A deleted profile must not delete historical evidence. Export references and redacted configuration, not credentials. Test restoration with missing profiles.

Additional mandatory cases: profile renamed/deleted mid-run; unavailable subscription; unsupported profile switch; ambiguous submit after crash; controller proposes unauthorized shell command; fallback would incur unapproved charges; two aliases share capacity; reviewer equals developer despite different alias; stale controller snapshot; human intervenes during turn; external agent cannot cancel; model returns malformed report; plugin tries to access secret store; malicious repository requests a new provider; worker tampers with supervisor state; test receipt references wrong candidate; verification changes protected files; another process changes checkout during verification. Each must fail closed or produce a clearly documented advisory result, never false acceptance. Test with fake adapters first and actual authorized targets only after owner approves cost and permissions.

## 25. Revised implementation work packages (authoritative roadmap)

| Package | Deliverables | Exit gate |
|---|---|---|
| W0 | SDK/version investigation, profile discovery and invocation probes, external integration inventory, continuation ownership, threat model, ADRs | Evidence-backed capability matrix; unsupported features identified; owner approves boundaries |
| W1 / V0.1 | Domain contracts, storage, workspace binding, Markdown plan import, task graph, profile references and role configuration | Restart-safe state; dependency cycle rejection; no secret duplication; missing profile handled |
| W2 / V0.2 | Native lifecycle adapter, instruction engine, deterministic scheduler, separate controller/developer targets where supported | Three dependent tasks; no duplicate turns; pause and manual intervention; two distinct targets demonstrated or capability explicitly blocked |
| W3 / V0.3 | Independent command verification, scope enforcement, candidate receipts, reviewer adapter | False completion, test tampering and stale evidence rejected; independent review proven where configured |
| W4 / V0.4 | Recovery, blockers, bounded retries, escalation, budgets and safe handoffs | Crash recovery, repeated failure stop, independent task proceeds, no unapproved fallback |
| W5 / V0.5 | Native UI/commands, task category routing, usage reporting, policy editor, audit export | Owner can configure roles without reentering credentials; routing reproducible; reports distinguish verified and claimed work |
| W6 / V0.6 | Optional authorized Codex/Claude integrations, multi-workspace capacity scheduling | Actual supported invocation and cancellation tested; no cross-workspace writes; no subscription bypass |
| W7 / V1.0 | Security audit, regression, packaging, migration, install/uninstall, operations documentation | All mandatory gates green; supported platform matrix; explicit owner release approval |

W0 is the only initially authorized engineering phase if the owner adopts this directive. Each package requires a written scope, test plan, evidence receipt, known limitations and review. Do not declare W2 or W6 complete by mocking unsupported production APIs. Optional integrations can be deferred with explicit scope revision; do not silently downgrade mandatory requirements. No fixed schedule until W0 results establish SDK constraints.

## 26. End-to-end acceptance scenarios

A. Import a real multi-stage Markdown plan into an existing disposable Harness workspace; approve the plan; select an existing controller profile and local developer profile; run three dependent tasks without typing continue; independently verify each; export report with exact evidence and profile references.

B. Developer falsely reports success, then edits a protected test. Both attempts rejected. Coach receives evidence; escalation occurs only within approved policy. No changes are pushed.

C. One task requires a business decision. Its dependents wait; unrelated task completes. Owner records answer; blocked task resumes with updated approved context.

D. Restart during submission, execution and verification separately. No duplicate turns, no lost approvals, no falsely verified task. Ambiguous execution pauses for reconciliation.

E. External integration loses authentication or quota. No credentials copied; no unapproved paid API fallback; status and recovery instructions visible.

F. Two workspaces reference the same checkout and two profiles share one inference server. Locks and capacity limits prevent concurrent writers and oversubscription. Separate checkout may proceed only under configured capacity.

G. Reviewer finds a reproducible defect in a passing candidate. Task returns to retry, evidence retained; final release gate cannot pass until resolved or explicitly adjudicated under policy.

## 27. Final deliverables and developer reporting

Deliver source, reproducible local build, installable plugin package, supported SDK/version matrix, capability probes, ADRs, threat model, schema migrations, tests, local verification scripts, qualification receipts, README, user guide, model routing guide, security guide, troubleshooting, backup/restore and uninstall instructions. Maintain a traceability matrix mapping requirement IDs to implementation paths and executable tests. Report each work package with exact commit, clean/dirty status, actual commands and exit codes, tests skipped and why, evidence locations, limitations, security changes and next proposed package. Never claim tests ran if they did not. No hosted CI requirement; no automatic push, merge or deployment. Use an owner-approved disposable pilot before live projects.

## 28. Decisions and unresolved feasibility

Proposed choices: TypeScript if SDK supports it; SQLite if supported; native workspace UI if exposed; same-session continuation for unchanged targets; one writer per checkout; independent verification; local test gates; existing profile references; no duplicate provider registry; no paid fallback; optional external CLI adapters only after approval. These are design proposals, not verified platform capabilities or owner authorization. Confirm repository name, license, installed Harness version, supported OS, pilot, budget, data retention and allowed integrations. Exact Codex/Claude subscription plugin availability, profile discovery, programmatic model selection, independent verification execution, background operation and UI hooks remain unverified. If a capability is absent, document the gap, propose the smallest supported alternative, and obtain approval before changing the architecture.

### Immediate developer instruction

Read the complete consolidated specification. Execute W0 only: inspect actual installed Harness and upstream source, pin versions, produce executable minimal probes for native workspace/session/profile discovery, role-specific execution, lifecycle, cancellation, durable state, independent verification and UI. Inventory installed external integrations and document authorized subscription support without extracting credentials. Produce capability matrix with supported/unsupported/unknown, source references, commands and observed results; ADRs for adapter boundaries, continuation ownership, storage, verification trust and routing; threat model; revised W1 scope. Do not implement production features, invent SDK calls, install unapproved integrations, spend money, modify upstream, push or merge. Stop at W0 for owner review.
