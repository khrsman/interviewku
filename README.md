# InterviewKu

AI-powered Interview Simulator built with React, Express, Supabase, and OpenAI.

## Tech Stack

- **Frontend**: React + TypeScript + TailwindCSS (Vite)
- **Backend**: Node.js + Express + TypeScript (Vercel Serverless)
- **Database & Auth**: Supabase (PostgreSQL + Supabase Auth)
- **AI**: OpenAI GPT-4o-mini + Whisper
- **Deployment**: Vercel

## Project Structure

```
/
├── api/                    → Express backend (Vercel Serverless Function)
│   ├── index.ts            → App entry point (exported as default)
│   ├── routes/sessions.ts  → Interview session CRUD + answer flow
│   ├── services/interviewEngine.ts → OpenAI integration
│   ├── middleware/auth.ts  → Supabase JWT verification
│   └── lib/supabase.ts     → Supabase admin client
├── src/                    → React frontend
│   ├── main.tsx
│   ├── App.tsx             → Router setup
│   ├── pages/              → LoginPage, DashboardPage, NewSessionPage, SessionPage, ReportPage
│   ├── components/         → Navbar
│   └── lib/                → supabase.ts, auth.ts, api.ts
├── public/
├── vercel.json
├── vite.config.ts
└── package.json
```

## Setup

### 1. Clone and install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in your values:
- **Supabase**: Get URL, anon key, and service role key from your Supabase project settings
- **OpenAI**: API key from platform.openai.com

### 3. Set up Supabase database

Run this SQL in your Supabase SQL editor:

```sql
create table interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  job_role text not null,
  experience_level text not null check (experience_level in ('junior', 'mid', 'senior')),
  focus_area text,
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  messages jsonb not null default '[]',
  score integer check (score >= 0 and score <= 100),
  report text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row-level security
alter table interview_sessions enable row level security;

create policy "Users can manage their own sessions"
  on interview_sessions
  for all
  using (auth.uid() = user_id);
```

### 4. Run locally

```bash
npm run dev
```

The Vite dev server proxies `/api/*` to `localhost:3000`. To run the API locally alongside Vite, you can use `ts-node api/index.ts` or install `vercel-cli` and run `vercel dev`.

### 5. Deploy to Vercel

```bash
vercel deploy
```

Set the same environment variables from `.env` in your Vercel project settings.

## How it works

1. User signs in via Supabase Auth
2. Creates a new session (chooses job role, level, and optional focus area)
3. AI interviewer asks questions via GPT-4o-mini
4. User types answers; AI provides feedback + follow-up questions
5. After ~5 exchanges, a final report with score is generated
6. Report is stored in Supabase and viewable on the dashboard
