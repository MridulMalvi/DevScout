# DevScout AI 2.0 — implementation plan

## Baseline and audit (2026-12-31)

Repository: MridulMalvi/DevScout; feature branch: feature/devscout-ai-v2. Baseline main tree: 28254d2b13ea8f064e803c5b6a152801b4227d56. Reviewed tracked source, configuration, models, scripts and repository structure through the GitHub API. The audit is static; no live MongoDB, hosting, JSearch or auth session was available. Lockfiles are tracked but dependency security/runtime verification remains pending.

### Existing architecture

```mermaid
flowchart LR
  Browser[React / Vite / Tailwind] --> API[Express API]
  API --> Mongo[(MongoDB)]
  API --> Auth[JWT cookie / bcrypt]
  Cron[node-cron] --> JSearch[JSearch / RapidAPI]
  Cron --> Mongo
  Vercel[Vercel adapter] --> Mongo
```

Existing intended behaviors: register/login/logout/session check, authenticated job discovery, filters for six categories, employment type and remote work, pagination, seed and JSearch ingestion. Preserve endpoint and response contracts while expanding functionality. No claim of live verification.

| Priority | Finding | Remediation |
|---|---|---|
| Critical | api/index.js permits any *.vercel.app origin, while production cookies allow cross-site use | Explicit origins; reject cross-origin state-changing browser requests; consolidate HTTP bootstrap |
| High | server/routes/jobs.js accepts raw query fields, unbounded and negative pagination | Validate allowlisted scalar filters and bound pagination |
| High | server/routes/auth.js assumes string credentials, accepts six-character passwords; JWT has no explicit algorithm/issuer | Validate credentials, rate-limit auth, explicit verification policy; migrate existing sessions deliberately |
| High | server/config/db.js exits process on database failure; serverless adapter caches boolean, not connection promise | Central connection lifecycle and readiness; avoid duplicate connections |
| High | server/cron/fetchJobs.js may make 60 requests/day, has no timeout/quota/overlap guard; missing date/type replaced with made-up defaults | Opt-in provider budget, bounded retries, source metadata, honest unknowns and idempotent batch upserts |
| High | seed script inserts real company names with illustrative openings into the same collection and UI as live jobs | Separate sample workspace/data and exclude legacy seed records from live search; no data deletion |
| Medium | duplicate root/server package manifests and HTTP setup | Keep compatible Vercel and local entrypoints; converge to shared TypeScript modules |
| Medium | no readiness, request IDs, central sanitized error mapping or tests/CI | Establish infrastructure and regression tests |
| Medium | no unique canonical cross-provider fingerprint or expiry policy | Add incremental pipeline and job provenance |
| Medium | no resume/profile/application/alert entities or analytics | Versioned private resources with ownership and migrations |
| Low | README calls license MIT; tracked license text is Apache-style (confirm exact edition before relabeling) | Correct documentation without changing license ownership |

## Target architecture

```mermaid
flowchart LR
  Web[React + TypeScript] --> API[Versioned Express modular monolith]
  API --> Auth[Authentication / ownership]
  API --> Jobs[Search & recommendations]
  API --> Career[Profiles / resumes / applications / analytics]
  Jobs --> DB[(Supabase PostgreSQL + pgvector)]
  Career --> DB
  API --> AI[Consent-gated OpenRouter free router]
  Scheduler[Scheduled GitHub Actions] --> Pipeline[Provider adapters / quotas / normalization]
  Pipeline --> DB
  Embed[Versioned offline embeddings] --> DB
```

Keep MongoDB/JWT and client contracts during transition. PostgreSQL migration is additive; do not delete existing records. Use a staging copy, map legacy ids and password hashes safely, reconcile record counts and representative records, verify login and per-user ownership, then switch via configuration with rollback to Mongo. Adopt Supabase Auth only after a verified password migration or opt-in password reset flow.

## Phases and acceptance gates

1. **Audit + backend foundation/database migration design.** Shared app, config, middleware, request validation, readiness, versioned API aliases and regression tests. Define PostgreSQL migrations and migration reconciliation; do not switch production data prematurely.
2. **Ingestion.** Provider-neutral adapters, permitted sources, canonical fingerprints, bounded requests, explicit quotas and failure/freshness records. Scheduled workflow only after provider terms are verified. Test duplicates, missing fields, invalid links and failure handling.
3. **Resume/profile.** Bounded file parsing (PDF/DOCX/text), type checks, hash/versioning, correction and deletion; no external AI without consent. Test data isolation.
4. **Matching/recommendations.** Deterministic skill and eligibility checks with clear uncertain status; semantic model/version alignment and FTS fallback. Evaluate against labeled synthetic/consented samples; no ATS or shortlisting claims.
5. **Tracker/analytics.** Private applications, persisted transitions, history, reminders, export; funnel denominators and date ranges.
6. **Skill gaps/roadmap.** Prioritize by mandatory status and actual prevalence; cite official learning resources and separate estimates from measured skills.
7. **Alerts/assistant.** In-app opt-in alerts, deduplication; server-only OpenRouter free model allowlist, fixed endpoint, durable quota accounting, consent and input/output limits. No external sending or auto-application.
8. **Frontend.** Professional navy/indigo/teal responsive dashboard with working API-backed views, accessible loading/errors/empty states and clearly labeled demo samples.
9. **Security/testing/performance.** CI, integration and ownership checks, prompt injection tests, benchmarks with actual measurements and environment details.
10. **Deployment/evaluation/documentation.** Verify current free provider terms and quotas from official sources, deploy only with authorized credentials; document results, screenshots and actual limitations.

## Cost and release gates

Budget ₹0; no paid services or upgrades. Free tiers are candidate services, not verified deployment commitments. Default FREE_ONLY_MODE=true; deny paid AI calls, disable optional providers until configured with verified quotas, limit storage and ingestion. Deployment credentials remain server-side. No direct pushes to main, destructive migration, or purchases without explicit approval.

Each phase must name its observable result, run available tests, report unresolved work and use a scoped commit. Production readiness requires actual service integration, privacy and performance verification, not merely this plan.

## Progress

- Audit: tracked source and configuration reviewed; Apache 2.0 license confirmed.
- Phase 1 foundation: shared Express app, exact CORS, cookie-write origin guard, bounded query/credential validation, request IDs, liveness/readiness, connection pooling, sanitized error response, process-local auth throttle, legacy seed hiding and versioned aliases implemented. Eight Node tests passed against locked dependencies; Vite production build passed. No live MongoDB/JSearch/auth service was available.
- Phase 1 migration: initial additive PostgreSQL schema and staging migration runbook committed; not executed on Supabase. TypeScript migration, OpenAPI, complete DB adapters, durable distributed limiting and production integration are still pending. Existing JS runtime remains compatible.
- Phase 2 initial ingestion: JSearch adapter, safe normalization, canonical fingerprints, MongoDB quota reservations and execution records, bounded retries, expiry handling, opt-in scheduled workflow and seven mocked pipeline tests implemented. Fifteen total automated tests passed. Remaining: live/index/concurrency verification, provider terms, additional adapters, richer freshness and source health UI.
- Phase 3 initial resume workspace: TypeScript skill-vocabulary extraction, plain-text import and validation, hash deduplication, owner-scoped resume operations, editable confirmed skills/project evidence/eligibility fields, deletion and a working React workspace. Raw document text is not persisted; no external AI is invoked. Full PDF/DOCX parsing, dedicated candidate profiles, version comparison and real Mongo integration remain pending. Twenty local tests passed (including mocked route ownership); Vite build passed.
- Phase 4 compatibility baseline: TypeScript explicit skill extraction, required/preferred coverage, project evidence, separate eligibility checks, score breakdown, authenticated API and real React job/paste workspace. Five scoring tests added (25 total); frontend production build passed. Semantic retrieval, hybrid ranking, full eligibility model, cached analyses, evaluation dataset and metrics remain pending.
- Phase 5 initial tracker: owner-scoped Mongo application records, manual and listing entry, eight-stage board, version-guarded stage/history persistence, notes/date fields, CSV export with formula defense, search and actual-record conversion summaries. Four tests added (29 total); frontend build passed. Calendar, reminders, contacts, resume associations, detailed date/company/category analytics and actual Mongo persistence testing remain pending.
- Phases 6–10: pending. No cloud deployment or free-tier verification yet.
