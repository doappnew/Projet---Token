-- Boutique de QIVA (payée en Pi), garde « soldes <= réserve », achat de pièces avec du QIVA (interrupteur), rachats de réserve.
alter table public.qiva_ledger drop constraint if exists qiva_ledger_kind_check;
alter table public.qiva_ledger add constraint qiva_ledger_kind_check check (kind in ('challenge', 'withdraw', 'refund', 'adjust', 'purchase', 'spend'));

-- Total dû aux joueurs (somme des soldes internes).
create or replace function public.qiva_liabilities() returns bigint
language sql stable set search_path = public, pg_temp as $$ select coalesce(sum(delta), 0)::bigint from public.qiva_ledger $$;

-- Livraison d'une commande de QIVA payée : une seule fois (statut + clé unique du registre).
create or replace function public.qiva_credit_order(p_order uuid, p_payment text, p_txid text)
returns table (credited boolean, balance bigint, qiva bigint)
language plpgsql set search_path = public, pg_temp as $$
declare o public.pi_orders; bal bigint;
begin
  select * into o from public.pi_orders where id = p_order for update;
  if not found or o.pack_id not like 'qiva:%' then return query select false, 0::bigint, 0::bigint; return; end if;
  perform pg_advisory_xact_lock(hashtext('qiva:' || o.player_id::text));
  if o.status = 'completed' then
    select coalesce(sum(l.delta), 0) into bal from public.qiva_ledger l where l.player_id = o.player_id;
    return query select false, bal, o.coins::bigint; return;
  end if;
  update public.pi_orders set status = 'completed', payment_id = coalesce(payment_id, p_payment), txid = p_txid, completed_at = now() where id = p_order;
  insert into public.qiva_ledger (player_id, delta, kind, ref) values (o.player_id, o.coins, 'purchase', 'o:' || p_order) on conflict do nothing;
  select coalesce(sum(l.delta), 0) into bal from public.qiva_ledger l where l.player_id = o.player_id;
  return query select true, bal, o.coins::bigint;
end $$;

-- Achat de pièces de jeu avec du QIVA : débit du registre et crédit des pièces, atomique.
create or replace function public.qiva_buy_coins(p_player uuid, p_qiva bigint, p_coins int, p_ref text)
returns table (ok boolean, reason text, balance bigint, coins int)
language plpgsql set search_path = public, pg_temp as $$
declare bal bigint; cur int;
begin
  perform pg_advisory_xact_lock(hashtext('qiva:' || p_player::text));
  select coalesce(sum(l.delta), 0) into bal from public.qiva_ledger l where l.player_id = p_player;
  if p_qiva <= 0 or p_coins <= 0 then return query select false, 'bad_amount'::text, bal, 0; return; end if;
  if bal < p_qiva then return query select false, 'insufficient'::text, bal, 0; return; end if;
  insert into public.qiva_ledger (player_id, delta, kind, ref) values (p_player, -p_qiva, 'spend', p_ref);
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  update public.aqua_wallets w set coins = w.coins + p_coins, updated_at = now() where w.player_id = p_player returning w.coins into cur;
  return query select true, 'ok'::text, bal - p_qiva, cur;
end $$;

-- Rachats de QIVA dans le pool pour recharger la réserve (déclenchés par l'administrateur, plafonnés par jour).
create table if not exists public.qiva_refills (
  id bigserial primary key,
  day date not null default (now() at time zone 'utc')::date,
  qiva numeric(20,7) not null check (qiva > 0),
  spent numeric(20,7),
  tx_hash text,
  created_at timestamptz not null default now()
);
alter table public.qiva_refills enable row level security;

revoke execute on function public.qiva_liabilities() from public, anon, authenticated;
revoke execute on function public.qiva_credit_order(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.qiva_buy_coins(uuid, bigint, int, text) from public, anon, authenticated;
