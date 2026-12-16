# Ratchet reference review

Reviewed upstream boid-com/ratchet at ee9abe23e3aa97cd6b7464ab0edbc38124bf84e2. MIT license verified (Copyright 2026 Ratchet contributors).

References:
- https://github.com/boid-com/ratchet/blob/ee9abe23e3aa97cd6b7464ab0edbc38124bf84e2/vendor/dsh-plugins/ratchet/src/task-outcomes.mjs
- https://github.com/boid-com/ratchet/blob/ee9abe23e3aa97cd6b7464ab0edbc38124bf84e2/vendor/dsh-plugins/ratchet/src/budget.mjs

Initial code is original, inspired by pure outcome decisions, bounded retry tiers and pre-dispatch budget admission. No upstream source copied or runtime dependency introduced. If later copying code, preserve the upstream MIT notice and record source revision, modifications and security review. Do not import Git replay, process execution or credential handling without independent audit.

The prototype is deliberately pure and inert. It does not enforce durable budgets, process isolation, real model identity or cross-process writer locks. W0 remains mandatory. JavaScript ESM is provisional to match the dependency-free bootstrap; migrate to TypeScript if SDK investigation supports it.
