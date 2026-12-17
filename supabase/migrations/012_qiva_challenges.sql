-- Registre QIVA (token d'essai testnet), retraits et défis du jour. Accès uniquement par le serveur (clé de service) : RLS activée sans politique.

create table public.qiva_ledger (
  id bigserial primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  delta bigint not null check (delta <> 0),
  kind text not null check (kind in ('challenge', 'withdraw', 'refund', 'adjust')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (player_id, ref)
);
create index qiva_ledger_player_idx on public.qiva_ledger (player_id);

create table public.qiva_wallets (
  player_id uuid primary key references public.players(id) on delete cascade,
  address text not null unique check (address ~ '^G[A-Z2-7]{55}$'),
  updated_at timestamptz not null default now()
);

create table public.qiva_withdrawals (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  amount bigint not null check (amount > 0),
  address text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  tx_hash text,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index qiva_withdrawals_player_idx on public.qiva_withdrawals (player_id, created_at desc);

create table public.challenge_runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  day date not null,
  challenge_id text not null,
  seed bigint not null,
  level smallint not null,
  status text not null default 'active' check (status in ('active', 'finished', 'rejected')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ticks int, won boolean, lives smallint, hits smallint
);
create index challenge_runs_player_day_idx on public.challenge_runs (player_id, day, challenge_id);

create table public.challenge_results (
  day date not null,
  challenge_id text not null,
  player_id uuid not null references public.players(id) on delete cascade,
  best_ticks int not null check (best_ticks > 0),
  completed_at timestamptz not null default now(),
  primary key (day, challenge_id, player_id)
);

create table public.qiva_settlements (
  day date not null,
  challenge_id text not null,
  pool bigint not null,
  winners int,
  settled_at timestamptz not null default now(),
  primary key (day, challenge_id)
);

alter table public.qiva_ledger enable row level security;
alter table public.qiva_wallets enable row level security;
alter table public.qiva_withdrawals enable row level security;
alter table public.challenge_runs enable row level security;
alter table public.challenge_results enable row level security;
alter table public.qiva_settlements enable row level security;

-- Début de retrait : contrôles et débit du registre en une seule opération atomique.
create or replace function public.qiva_withdraw_begin(p_player uuid, p_amount bigint, p_address text, p_min bigint, p_daily_cap bigint)
returns table (ok boolean, reason text, wid uuid, balance bigint)
language plpgsql set search_path = public, pg_temp as $$
declare bal bigint; spent bigint; new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('qiva:' || p_player::text));
  select coalesce(sum(l.delta), 0) into bal from public.qiva_ledger l where l.player_id = p_player;
  if p_amount < p_min then return query select false, 'below_min'::text, null::uuid, bal; return; end if;
  if exists (select 1 from public.qiva_withdrawals w where w.player_id = p_player and w.status = 'pending' and w.created_at > now() - interval '2 minutes') then
    return query select false, 'in_progress'::text, null::uuid, bal; return;
  end if;
  select coalesce(sum(w.amount), 0) into spent from public.qiva_withdrawals w
   where w.player_id = p_player and w.status <> 'failed' and w.created_at >= (date_trunc('day', now() at time zone 'utc') at time zone 'utc');
  if spent + p_amount > p_daily_cap then return query select false, 'daily_cap'::text, null::uuid, bal; return; end if;
  if bal < p_amount then return query select false, 'insufficient'::text, null::uuid, bal; return; end if;
  insert into public.qiva_withdrawals (player_id, amount, address) values (p_player, p_amount, p_address) returning id into new_id;
  insert into public.qiva_ledger (player_id, delta, kind, ref) values (p_player, -p_amount, 'withdraw', 'w:' || new_id);
  return query select true, 'ok'::text, new_id, bal - p_amount;
end $$;

-- Fin de retrait : succès, ou échec avec remboursement du registre (une seule fois).
create or replace function public.qiva_withdraw_finish(p_wid uuid, p_ok boolean, p_tx text, p_error text)
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare pid uuid; amt bigint;
begin
  update public.qiva_withdrawals
     set status = case when p_ok then 'sent' else 'failed' end, tx_hash = p_tx, error = left(p_error, 300), finished_at = now()
   where id = p_wid and status = 'pending' returning player_id, amount into pid, amt;
  if not found then return false; end if;
  if not p_ok then
    insert into public.qiva_ledger (player_id, delta, kind, ref) values (pid, amt, 'refund', 'r:' || p_wid) on conflict do nothing;
  end if;
  return true;
end $$;

-- Fin de course du jour : enregistre la partie une seule fois et garde le meilleur temps du joueur.
create or replace function public.challenge_finish(p_run uuid, p_player uuid, p_ticks int, p_won boolean, p_lives smallint, p_hits smallint)
returns table (settled boolean, best int)
language plpgsql set search_path = public, pg_temp as $$
declare d date; b int;
begin
  update public.challenge_runs r
     set status = 'finished', finished_at = now(), ticks = p_ticks, won = p_won, lives = p_lives, hits = p_hits
   where r.id = p_run and r.player_id = p_player and r.status = 'active' returning r.day into d;
  if not found then return query select false, null::int; return; end if;
  if p_won then
    insert into public.challenge_results as cr (day, challenge_id, player_id, best_ticks)
    select d, c, p_player, p_ticks from unnest(array['moto-seuil', 'moto-classement']) as c
    on conflict (day, challenge_id, player_id) do update
      set completed_at = case when excluded.best_ticks < cr.best_ticks then now() else cr.completed_at end,
          best_ticks = least(cr.best_ticks, excluded.best_ticks);
  end if;
  select cr.best_ticks into b from public.challenge_results cr where cr.day = d and cr.challenge_id = 'moto-classement' and cr.player_id = p_player;
  return query select true, b;
end $$;

-- Règlement d'un jour : partage le lot entre les meilleurs (parts égales, ou pourcentages par rang), une seule fois par jour et par défi.
create or replace function public.qiva_settle_day(p_day date, p_challenge text, p_pool bigint, p_max int, p_per_cap bigint, p_weights int[])
returns int language plpgsql set search_path = public, pg_temp as $$
declare ins int; n int;
begin
  insert into public.qiva_settlements (day, challenge_id, pool) values (p_day, p_challenge, p_pool) on conflict do nothing;
  get diagnostics ins = row_count;
  if ins = 0 then return -1; end if;
  with ranked as (
    select cr.player_id, row_number() over (order by cr.best_ticks asc, cr.completed_at asc, cr.player_id) as rk
      from public.challenge_results cr where cr.day = p_day and cr.challenge_id = p_challenge
  ), top as (
    select * from ranked where rk <= least(p_max, coalesce(cardinality(p_weights), p_max))
  )
  insert into public.qiva_ledger (player_id, delta, kind, ref)
  select t.player_id,
         case when p_weights is null then least(p_per_cap, floor(p_pool::numeric / (select count(*) from top))::bigint)
              else least(p_per_cap, floor(p_pool::numeric * p_weights[t.rk::int] / 100)::bigint) end,
         'challenge', 'ch:' || p_day || ':' || p_challenge
    from top t
  on conflict do nothing;
  get diagnostics n = row_count;
  update public.qiva_settlements s set winners = n where s.day = p_day and s.challenge_id = p_challenge;
  return n;
end $$;

revoke execute on function public.qiva_withdraw_begin(uuid, bigint, text, bigint, bigint) from public, anon, authenticated;
revoke execute on function public.qiva_withdraw_finish(uuid, boolean, text, text) from public, anon, authenticated;
revoke execute on function public.challenge_finish(uuid, uuid, int, boolean, smallint, smallint) from public, anon, authenticated;
revoke execute on function public.qiva_settle_day(date, text, bigint, int, bigint, int[]) from public, anon, authenticated;
