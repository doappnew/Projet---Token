-- Schéma initial du quiz. RLS activé sans politique : seul le serveur (clé service) accède aux données.

create extension if not exists pgcrypto;

create table public.players (
  id uuid primary key default gen_random_uuid(),
  pi_uid text not null unique,
  username text not null,
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('culture', 'afrique', 'sciences', 'sport', 'histoire', 'crypto')),
  level text not null check (level in ('debutant', 'intermediaire', 'avance', 'expert')),
  country text,
  region text,
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null,
  source_url text not null,
  verified_at date,
  status text not null default 'brouillon' check (status in ('brouillon', 'verifiee', 'publiee', 'retiree')),
  expires_at date,
  created_at timestamptz not null default now()
);
create index questions_pick_idx on public.questions (category, level) where status = 'publiee';

create table public.games (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  category text,
  level text,
  mode text not null default 'libre' check (mode in ('libre', 'defi_jour', 'duel')),
  question_ids uuid[] not null default '{}',
  score integer not null default 0 check (score >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index games_player_idx on public.games (player_id, started_at desc);

create table public.points_ledger (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  delta integer not null,
  reason text not null,
  game_id uuid references public.games (id) on delete set null,
  created_at timestamptz not null default now()
);
create index points_ledger_player_idx on public.points_ledger (player_id, created_at desc);

create table public.daily_challenges (
  challenge_date date primary key,
  question_ids uuid[] not null
);

alter table public.players enable row level security;
alter table public.questions enable row level security;
alter table public.games enable row level security;
alter table public.points_ledger enable row level security;
alter table public.daily_challenges enable row level security;
