-- ORQIVANA AQUA HUNT : pièces virtuelles, équipement, sessions de jeu.
-- Les pièces sont des points de jeu SANS valeur monétaire, séparés de l'XP, du score et de tout actif Pi.

create table public.aqua_wallets (
  player_id uuid primary key references public.players (id) on delete cascade,
  coins integer not null default 120 check (coins >= 0),
  weapon smallint not null default 0 check (weapon between 0 and 3),
  max_level smallint not null default 1 check (max_level between 1 and 5),
  updated_at timestamptz not null default now()
);

create table public.aqua_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  level smallint not null check (level between 1 and 5),
  weapon smallint not null check (weapon between 0 and 3),
  seed integer not null,
  ammo integer not null,
  packs smallint not null default 0,
  status text not null default 'active' check (status in ('active', 'finished', 'rejected')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  captures integer,
  score integer,
  boss_defeated boolean,
  won boolean,
  ticks integer,
  shots integer,
  coins_earned integer,
  xp_earned integer,
  reject_reason text
);
create index aqua_sessions_player_idx on public.aqua_sessions (player_id, started_at desc);
alter table public.aqua_wallets enable row level security;
alter table public.aqua_sessions enable row level security;

create or replace function public.aqua_wallet(p_player uuid)
returns table (coins int, weapon smallint, max_level smallint)
language plpgsql as $$
begin
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  return query select w.coins, w.weapon, w.max_level from public.aqua_wallets w where w.player_id = p_player;
end $$;

-- Dépense atomique : renvoie le nouveau solde, ou -1 si le solde est insuffisant
create or replace function public.aqua_spend(p_player uuid, p_amount int)
returns int language plpgsql as $$
declare v int;
begin
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  update public.aqua_wallets set coins = coins - p_amount, updated_at = now()
   where player_id = p_player and coins >= p_amount and p_amount >= 0
   returning coins into v;
  return coalesce(v, -1);
end $$;

create or replace function public.aqua_earn(p_player uuid, p_amount int)
returns int language plpgsql as $$
declare v int;
begin
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  update public.aqua_wallets set coins = coins + greatest(p_amount, 0), updated_at = now()
   where player_id = p_player returning coins into v;
  return v;
end $$;

create or replace function public.aqua_buy_weapon(p_player uuid, p_weapon int, p_price int)
returns table (result text, coins int, weapon smallint)
language plpgsql as $$
declare w public.aqua_wallets;
begin
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  select * into w from public.aqua_wallets where player_id = p_player for update;
  if w.weapon >= p_weapon then
    return query select 'already'::text, w.coins, w.weapon; return;
  end if;
  if w.coins < p_price then
    return query select 'poor'::text, w.coins, w.weapon; return;
  end if;
  update public.aqua_wallets t set coins = t.coins - p_price, weapon = p_weapon, updated_at = now()
   where t.player_id = p_player returning t.* into w;
  return query select 'ok'::text, w.coins, w.weapon;
end $$;

-- Clôture unique et atomique : verrouille la session, crédite les pièces, débloque le niveau suivant
create or replace function public.aqua_settle(
  p_session uuid, p_player uuid, p_captures int, p_score int, p_boss boolean, p_won boolean,
  p_ticks int, p_shots int, p_coins int, p_level int)
returns table (settled boolean, coins int, max_level smallint)
language plpgsql as $$
declare n int;
begin
  update public.aqua_sessions
     set status = 'finished', finished_at = now(), captures = p_captures, score = p_score,
         boss_defeated = p_boss, won = p_won, ticks = p_ticks, shots = p_shots, coins_earned = p_coins
   where id = p_session and player_id = p_player and status = 'active';
  get diagnostics n = row_count;
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  if n = 0 then
    return query select false, w.coins, w.max_level from public.aqua_wallets w where w.player_id = p_player;
    return;
  end if;
  update public.aqua_wallets w
     set coins = w.coins + greatest(p_coins, 0),
         max_level = greatest(w.max_level, case when p_won then least(p_level + 1, 5) else 1 end)::smallint,
         updated_at = now()
   where w.player_id = p_player;
  return query select true, w.coins, w.max_level from public.aqua_wallets w where w.player_id = p_player;
end $$;

revoke all on function public.aqua_wallet(uuid) from public, anon, authenticated;
revoke all on function public.aqua_spend(uuid, int) from public, anon, authenticated;
revoke all on function public.aqua_earn(uuid, int) from public, anon, authenticated;
revoke all on function public.aqua_buy_weapon(uuid, int, int) from public, anon, authenticated;
revoke all on function public.aqua_settle(uuid, uuid, int, int, boolean, boolean, int, int, int, int) from public, anon, authenticated;
grant execute on function public.aqua_wallet(uuid) to service_role;
grant execute on function public.aqua_spend(uuid, int) to service_role;
grant execute on function public.aqua_earn(uuid, int) to service_role;
grant execute on function public.aqua_buy_weapon(uuid, int, int) to service_role;
grant execute on function public.aqua_settle(uuid, uuid, int, int, boolean, boolean, int, int, int, int) to service_role;
