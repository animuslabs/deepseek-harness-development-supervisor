# Architecture decisions (proposed)

- ADR-001: Harness-native first; adapters only for proven gaps.
- ADR-002: deterministic controller owns state transitions, budgets, authorization and acceptance; AI controller proposes typed actions.
- ADR-003: role assignments reference existing execution targets, not duplicated credentials or model definitions. Fail closed if a target disappears.
- ADR-004: transactional workspace-scoped persistence; SQLite preferred subject to W0.
- ADR-005: one active writer per canonical checkout, idempotent dispatch, reconcile unknown outcomes before retry.
- ADR-006: independent verification bound to exact candidate content and approved commands; agent reports cannot certify work.
- ADR-007: same-session continuation by default; fresh session for target changes or context recovery.
- ADR-008: no automatic push, merge, deployment or paid fallback.
- ADR-009: TypeScript preferred subject to actual SDK/runtime. No production dependency choices before W0.

See the full specification for detailed requirements. These are design proposals, not validated platform capabilities.
