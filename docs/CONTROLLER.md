# Experimental AI controller

The controller selects an existing authorized target reference, builds an allowlisted context, receives a JSON proposal and validates its action and task eligibility. Supported proposals: develop, hold, request-decision. No shell commands, scope changes, release actions or budget changes are accepted. Developer instructions derive from a trusted approved task contract, not the model rationale.

The proposal carries the snapshot revision; a future application service must revalidate it transactionally before dispatch. The approved flag is a trusted internal input, not proof of owner authorization. Scope strings are descriptive, not filesystem enforcement. Context may still contain sensitive goal content; provider disclosure policy is pending. No real inference adapter, budget reservation, decision persistence, schema migration or instruction submission is implemented. Do not connect real agents. W0 remains pending.
