# Experimental SQLite storage

Uses Node built-in node:sqlite (provisional Node >=22.13). Stores one revisioned state snapshot per workspace with unique supplied checkout key. BEGIN IMMEDIATE serializes writes in one database. Compare-and-set revision prevents stale updates; duplicate identical events return current state. Active attempt survives reopen.

Limitations: checkout keys are caller-supplied, not canonicalized; no cross-database or process execution lock. No durable dispatch outbox, lease expiry, external session reconciliation, schema migration, authenticated receipt, budget ledger, encryption or event compaction. Persisted state is not authorization to resume an unknown external attempt. Do not use real workspace data. W0 must establish runtime compatibility and storage location. Tests authored, execution pending.
