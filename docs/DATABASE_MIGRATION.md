# PostgreSQL migration runbook (staging only)

The live application still uses MongoDB with JWT cookies. `server/migrations/001_foundation.sql` is an additive initial Supabase schema, **not an active migration or an automatic data copy**. The remaining tables and backend PostgreSQL repository adapters will be added alongside the feature phases.

1. Back up MongoDB to a private, encrypted location and record collection counts; verify restore on an isolated local instance. Never use production secrets in CI.
2. Create an isolated free Supabase staging project only after verifying its current plan. Apply the SQL migration using an authorized database connection. Verify schema, constraints, grants and pgvector extension in staging.
3. Map legacy user IDs to Supabase Auth UUIDs through an approved migration or user-initiated reset. Do not copy password hashes into public tables, email users without consent, or set arbitrary default passwords. Preserve existing MongoDB access during migration.
4. Normalize company names, validate actual application URLs and source IDs, exclude illustrative seed jobs from the live dataset, and retain source provenance. Upsert by stable provider ID and fingerprint; reconcile counts, rejected rows and representative records.
5. Implement and test scoped PostgreSQL repositories and transactional stage/event updates. Test RLS with two independent accounts, including direct REST calls and cross-owner references. Resume deletion currently requires disassociating applications transactionally first.
6. Verify current functionality and data exports against a staging deployment; compare results with legacy read paths. Switch via explicit deployment configuration only with owner approval and a tested rollback plan. Never delete the source database as part of migration.
7. Add private Storage bucket policies before storing any resume files. Do not create public URLs for resumes.

The SQL has not been applied to a real Supabase project. No cloud resources or charges have been incurred.
