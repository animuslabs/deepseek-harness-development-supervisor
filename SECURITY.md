# Security and trust boundaries

Pre-release project; do not run against production workspaces. Report vulnerabilities privately to the repository owner.

Treat model output, project files and plugin responses as untrusted data. Validate typed proposals against deterministic policy. Never store or export provider credentials, subscription tokens, secrets or raw private transcripts. Use existing authorized authentication only.

Default deny network expansion, paid fallback, protected-path changes, unauthorized commands and release operations. Verification commands are owner-approved and run outside worker authority; bind receipts to exact candidate content. Git checkouts alone are not sandboxes. Document actual isolation and permission limitations.

Require explicit authorization for external integrations and dependencies. Test prompt injection, path traversal, symlink escapes, stale receipts, duplicate events, cross-workspace leakage, concurrent writers, crash recovery and budget bypass before unattended use.
