# Experimental execution core

The reducer separates worker completion from acceptance. Events bind to attempt IDs, candidate and policy digests. Duplicate identical events are ignored; conflicting IDs and stale attempts are rejected. Only confirmed stop events release active state. The mock adapter exercises the lifecycle without external calls.

Limitations: event equality uses serialized JSON and assumes canonical producer ordering; events are retained in memory without compaction. No transactional persistence, authenticated verification, actual digest computation, crash reconciliation, cancellation confirmation, process locking or trusted event ingestion exists yet. The receipt validator is structural only and must never be exposed as an acceptance authority to a worker. Retry and budget helpers are not yet wired into dispatch. The mock is not a Harness SDK adapter.

W0 remains pending. Run node --test locally before review. No production activation.
