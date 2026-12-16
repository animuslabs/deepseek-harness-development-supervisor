# Supervisor 0.5.1: pilot hardening

Targets the concrete findings from the 0.5.0 review. The broader W0–W7 roadmap and qualification gates remain open.

| Finding | Correction |
|---|---|
| An active native task could gain unfinished prerequisites or have a prerequisite reopened | Effective native start/running state is checked transactionally for both operations. |
| Two Supervisor runs could target the same checkout | A persistent SQLite writer lease covers canonical Git worktree roots and overlapping workspace paths in the same Harness home. Git discovery is local and fail-closed on ambiguous errors. A settled run releases its lease; uncertain runs hold it. External programs, manual native chats, and separate Harness homes are not controlled. |
| Interrupted input could lose the in-memory route guard | The pre-step gate looks up the durable Supervisor request on claim and rejects a restored input rather than replaying it. Reconciliation checks the exact linked native agent and queue before freeing an uncertain lease. A known unfinished pre-lease run blocks new managed writers until reconciled. No automatic replay or crash rebind is promised. |
| Stop could cancel a replacement turn | The UI captures the snapshot's exact native turn token at the moment confirmation opens. The server requires that same token for the same registered chat to still be current. A turn already underway when the plugin loaded lacks a token and must be stopped in the native chat. |
| Empty completion could appear ready for review; a removed prompt could stay Starting | A correlated step must have entered before a completion can be offered for review. A matching pre-claim discard settles Starting. A discard after claim cannot release the writer lease while the native step still runs. |
| Historical probe failed on a newer package version | The offline manual Web probe obtains the filename from the package command output. |

**Settings.** The compact rows put role guidance behind a small, keyboard- and touch-operable help control next to each name. Guidance covers planning intelligence and long context, dependable code/tool use, independent diff review, and careful evidence interpretation. Deterministic tests remain separate from any verifier model.

**Verification.** Node 24.22.3: 65 local tests plus the six original named suites. Includes canonical alias/subdirectory matching, overlapping-workspace refusal, durable lease retention and release, stale Stop tokens, dependency freeze, restored-input veto, and empty/discarded turn transitions. Native Harness 0.3.0-rc.2 Chromium exercised the compact help UI, preference isolation, correct model and review state, a competing checkout run rejected before model dispatch, and exact linked Stop with a held localhost fixture response. The legacy package probe ran through install, commands, and restart without model calls. Synthetic restored-input tests do not amount to a production crash qualification.
