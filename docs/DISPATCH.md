# Experimental durable dispatch coordination

A transaction records the dispatch intent before the coordinator calls an adapter. Duplicate event IDs cannot obtain another launch claim. A transport failure or crash between claim and launch leaves the active attempt held. Reconciliation is observational only; it never resends, releases or accepts an attempt.

This favors safety over liveness. An unknown session requires a trusted resolution procedure. There is no expiring lease or automatic recovery yet. The adapter must eventually provide workspace-scoped session identity and trustworthy observations; the mock does not prove that capability. The claim is local to one database, not a distributed lock. No real adapter is connected. Direct store access is trusted internal code only. Tests authored, execution pending.
