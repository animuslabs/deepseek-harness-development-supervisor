# Capability matrix

W0 partial evidence: macOS arm64, Harness 0.3.0-rc.2. Success in a disposable host does not qualify the existing Electron Desktop profile, paid providers, or production Supervisor runtime.

| Capability | Status | Evidence |
|---|---|---|
| Plugin packaging and lifecycle | Partial | Offline local bundle installed, loaded and removed in disposable Web; Supervisor runtime and Electron unverified. |
| Workspace discovery and identity | Partial | Web fixture resolved two existing registry records by exact ID and canonical path. Live Desktop workspace unverified. |
| Profile discovery and selection | Partial | Two synthetic model routes advertised and observed at independent loopback paths in ACP; existing user profile discovery unverified. |
| Session completion events | Partial | ACP returned terminal results for success, rate limit and cancellation; Desktop events and compaction unverified. |
| Same-session continuation | Partial | Explicit ACP follow-up succeeded; Supervisor-driven exactly-once continuation unverified. |
| Separate controller/reviewer sessions | Partial | Independent ACP sessions on separate fixture routes; review privileges and composition unverified. |
| Cancellation and restart recovery | Partial | ACP cancellation settled without retry; model selection survived restart. Recovery of in-flight work unverified. |
| Codex subscription integration | Unverified | Pending W0 |
| Claude Code subscription integration | Unverified | Pending W0 |
| Independent verification | Partial | Prototype tests executed on macOS and Linux; candidate isolation and authenticated receipts unverified. |
| Native UI extensions | Partial | Native Web dashboard, per-task chat links, confirmed Run with the selected model, and owner-confirmed stop tested in disposable Web; Electron and reverse-proxy installs not qualified. |
| Background scheduling | Unverified | Pending W0 |
| Persistence and SQLite compatibility | Partial | Prototype SQLite passed local tests; native ACP persistence independently exercised. Full Supervisor integration unverified. |

Record exact versions, probe IDs, results and limitations. Unsupported features require owner review.

Evidence: [Native ACP](evidence/w0-native-acp.md), [Native routes](evidence/w0-native-routes.md), [Packaged workspace probe](evidence/w0-packaged-workspaces.md). W0 remains open.
