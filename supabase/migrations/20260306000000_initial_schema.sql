-- ============================================================
-- InterviewKu — Supabase Migration
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. profiles
-- ─────────────────────────────────────────────
create table public.profiles (
  id          uuid        primary key references auth.users (id) on delete cascade,
  full_name   text        not null default '',
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);


-- ─────────────────────────────────────────────
-- 2. interview_sessions
-- ─────────────────────────────────────────────
create table public.interview_sessions (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null references public.profiles (id) on delete cascade,
  job_role      text        not null,
  category      text        not null check (category in ('behavioral', 'technical')),
  language      text        not null check (language in ('id', 'en')),
  status        text        not null default 'ongoing' check (status in ('ongoing', 'completed')),
  overall_score integer     check (overall_score between 0 and 100),
  ai_summary    text,
  created_at    timestamptz not null default now()
);

alter table public.interview_sessions enable row level security;

create policy "Users can view their own sessions"
  on public.interview_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own sessions"
  on public.interview_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own sessions"
  on public.interview_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own sessions"
  on public.interview_sessions for delete
  using (auth.uid() = user_id);


-- ─────────────────────────────────────────────
-- 3. session_questions
-- ─────────────────────────────────────────────
create table public.session_questions (
  id            uuid    primary key default gen_random_uuid(),
  session_id    uuid    not null references public.interview_sessions (id) on delete cascade,
  question_text text    not null,
  order_number  integer not null,
  unique (session_id, order_number)
);

alter table public.session_questions enable row level security;

create policy "Users can view questions of their own sessions"
  on public.session_questions for select
  using (
    exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );

create policy "Users can insert questions into their own sessions"
  on public.session_questions for insert
  with check (
    exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );


-- ─────────────────────────────────────────────
-- 4. session_answers
-- ─────────────────────────────────────────────
create table public.session_answers (
  id                    uuid        primary key default gen_random_uuid(),
  session_id            uuid        not null references public.interview_sessions (id) on delete cascade,
  question_id           uuid        not null references public.session_questions (id) on delete cascade,
  answer_text           text        not null,
  score                 integer     check (score between 0 and 100),
  feedback_strengths    text[],
  feedback_improvements text[],
  sample_answer         text,
  created_at            timestamptz not null default now()
);

alter table public.session_answers enable row level security;

create policy "Users can view answers of their own sessions"
  on public.session_answers for select
  using (
    exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );

create policy "Users can insert answers into their own sessions"
  on public.session_answers for insert
  with check (
    exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );

create policy "Users can update answers in their own sessions"
  on public.session_answers for update
  using (
    exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );


-- ─────────────────────────────────────────────
-- 5. Auto-create profile on signup trigger
-- ─────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- ─────────────────────────────────────────────
-- 6. Grant table permissions to Supabase roles
-- ─────────────────────────────────────────────
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant all on all tables    in schema public to authenticated;
grant all on all sequences in schema public to authenticated;

-- Default privileges for future tables
alter default privileges in schema public
  grant all on tables    to service_role, authenticated;
alter default privileges in schema public
  grant all on sequences to service_role, authenticated;
