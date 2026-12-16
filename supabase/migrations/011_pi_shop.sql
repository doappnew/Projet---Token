-- Boutique de pièces payée en Pi : une commande par achat, créditée UNE seule fois, jamais côté navigateur.
create table if not exists public.pi_orders (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  pack_id text not null,
  coins int not null check (coins > 0),
  amount_pi numeric(12,4) not null check (amount_pi > 0),
  status text not null default 'created' check (status in ('created','approved','completed','cancelled')),
  payment_id text unique,
  txid text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists pi_orders_player_idx on public.pi_orders (player_id, created_at desc);
alter table public.pi_orders enable row level security;

create or replace function public.shop_credit_order(p_order uuid, p_payment text, p_txid text)
returns table (credited boolean, coins int)
language plpgsql set search_path = public, pg_temp as $$
declare o public.pi_orders; cur int;
begin
  select * into o from public.pi_orders where id = p_order for update;
  if not found then return query select false, 0; return; end if;
  insert into public.aqua_wallets (player_id) values (o.player_id) on conflict do nothing;
  if o.status = 'completed' then
    select w.coins into cur from public.aqua_wallets w where w.player_id = o.player_id;
    return query select false, cur; return;
  end if;
  update public.pi_orders set status = 'completed', payment_id = coalesce(payment_id, p_payment), txid = p_txid, completed_at = now() where id = p_order;
  update public.aqua_wallets w set coins = w.coins + o.coins, updated_at = now() where w.player_id = o.player_id returning w.coins into cur;
  return query select true, cur;
end $$;
revoke all on function public.shop_credit_order(uuid, text, text) from public, anon, authenticated;
grant execute on function public.shop_credit_order(uuid, text, text) to service_role;
