# Job ingestion — staged rollout

The provider adapter, normalizer, runner and MongoDB persistence are separate modules. JSearch is the only implemented provider. Other ATS adapters must be reviewed for permitted access and redistribution before implementation.

- Disabled by default. No live provider calls are made by CI or application startup.
- Before enabling, verify the API subscription is free, hard-capped without overages, and permits retention and display of listings. Set the verified daily and monthly quotas (UTC) as positive integers; this project does not assume any provider allowance.
- Configure `ENABLE_JSEARCH=true`, `JSEARCH_API_KEY`, `JSEARCH_DAILY_LIMIT`, `JSEARCH_MONTHLY_LIMIT` and `MONGO_URI`. Keep credentials in environment secrets, not Git.
- Run `node cron/run-ingestion.js` from server/, or authorize the scheduled GitHub Actions workflow by configuring its matching repository variables and secrets on main after review. The local legacy cron should remain disabled when Actions is configured.
- Every request, including a retry, reserves both durable Mongo quota counters before issuing the request. Quotas are deliberately conservative under races. External clients using the same API key are not counted; allocate a dedicated key or subtract their usage.
- Maximum one page per domain per run by default; rotating domains improves coverage when quotas are small. 401/403/429 stops the entire run. Network timeouts and 5xx get at most one retry.
- Job IDs and normalized URL/company/title/location fingerprints support idempotent upserts. Broad generic URLs can still merge distinct openings, and different provider URLs can leave duplicates; no inference of unique requisition is made.
- Last verification means that the provider returned the listing, not that DevScout opened or validated an application destination. Unknown dates and employment types remain unknown. Explicit passed deadlines mark jobs expired; absence in search results is not proof of closure.
- Legacy sample IDs and expired listings are not shown in live search. No existing listing is deleted.
- Pipeline logs count requests, accepted records (including updates), rejected records and failures; they do not contain credentials or job descriptions. Live database index behavior, quota contention and provider terms still need integration verification. Tests use mocked provider responses and an in-memory store.

This implementation uses MongoDB until the staged PostgreSQL transition is verified. Provider quota and run records are not yet exposed to the frontend.
