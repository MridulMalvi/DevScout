-- Additive Supabase staging schema. Do not run against production until reviewed.
-- Supabase Auth is the identity authority for these new tables.
begin;
create extension if not exists vector with schema extensions;
create table public.candidate_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_roles text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  work_modes text[] not null default '{}',
  graduation_year int check (graduation_year between 1900 and 2200),
  experience_months int check (experience_months >= 0),
  external_ai_consent boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  original_filename text not null,
  storage_path text,
  extracted_profile jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique(user_id, content_hash), unique(user_id,id)
);
create table public.skills (
  id bigint generated always as identity primary key,
  name text not null unique check (name = lower(name))
);
create table public.user_skills (
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id bigint not null references public.skills(id),
  evidence text,
  primary key(user_id,skill_id)
);
create table public.companies (
  id bigint generated always as identity primary key,
  name text not null,
  normalized_name text not null unique
);
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id bigint not null references public.companies(id),
  title text not null,
  description text not null default '',
  location text,
  employment_type text,
  work_mode text check (work_mode in ('remote','hybrid','on-site','unknown')),
  experience_requirements text,
  education_requirements text,
  apply_url text not null check (apply_url ~ '^https?://'),
  source_provider text not null,
  provider_job_id text not null,
  requisition_id text,
  canonical_fingerprint text not null unique,
  posted_at timestamptz,
  deadline timestamptz,
  verified_at timestamptz not null default now(),
  expired boolean not null default false,
  is_demo boolean not null default false,
  search_document tsvector generated always as (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,''))) stored,
  unique(source_provider,provider_job_id)
);
create index jobs_search_idx on public.jobs using gin(search_document);
create index jobs_fresh_idx on public.jobs(expired,is_demo,posted_at desc);
create table public.job_skills (
  job_id uuid not null references public.jobs(id) on delete cascade,
  skill_id bigint not null references public.skills(id),
  requirement text not null check(requirement in ('required','preferred','unknown')),
  primary key(job_id,skill_id)
);
create table public.job_embeddings (
  job_id uuid not null references public.jobs(id) on delete cascade,
  model_revision text not null,
  preprocessing_version text not null,
  embedding extensions.vector(384) not null,
  created_at timestamptz not null default now(),
  primary key(job_id,model_revision,preprocessing_version)
);
create table public.saved_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,job_id)
);
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  resume_id uuid,
  title text not null,
  company text not null,
  stage text not null default 'saved' check(stage in ('saved','preparing','applied','assessment','interview','offer','rejected','withdrawn')),
  notes text,
  applied_at timestamptz,
  follow_up_at timestamptz,
  interview_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,id),
  foreign key(user_id,resume_id) references public.resumes(user_id,id) on delete no action
);
create index applications_user_stage_idx on public.applications(user_id,stage);
create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  application_id uuid not null,
  from_stage text,
  to_stage text not null,
  created_at timestamptz not null default now(),
  foreign key(user_id,application_id) references public.applications(user_id,id) on delete cascade
);
create table public.pipeline_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check(status in ('running','completed','failed','partial')),
  requests int not null default 0 check(requests >= 0),
  accepted int not null default 0 check(accepted >= 0),
  rejected int not null default 0 check(rejected >= 0)
);
-- Explicitly protect every table, including server-maintained tables.
do $$
declare name text;
begin
  foreach name in array array['candidate_profiles','resumes','skills','user_skills','companies','jobs','job_skills','job_embeddings','saved_jobs','applications','application_events','pipeline_runs']
  loop
    execute format('alter table public.%I enable row level security', name);
    execute format('revoke all on public.%I from anon, authenticated', name);
  end loop;
  foreach name in array array['candidate_profiles','resumes','user_skills','saved_jobs','applications']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', name);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', name);
  end loop;
end $$;
grant select on public.skills, public.companies, public.jobs, public.job_skills, public.application_events to authenticated;
create policy read_skills on public.skills for select to authenticated using(true);
create policy read_companies on public.companies for select to authenticated using(true);
create policy read_live_jobs on public.jobs for select to authenticated using(not is_demo and not expired);
create policy read_live_job_skills on public.job_skills for select to authenticated using(exists(select 1 from public.jobs j where j.id = job_id));
create policy own_events on public.application_events for select to authenticated using((select auth.uid()) = user_id);
-- Do not expose embeddings or pipeline telemetry through public APIs.
-- Stage changes/events will be written transactionally by an authenticated server service.
commit;
