-- ORQIVANA Aqua Hunt : 1 pièce brûlée par tir + recharge temporaire gratuite avec attente.
alter table public.aqua_wallets add column if not exists last_refill timestamptz;

create or replace function public.aqua_refill(p_player uuid, p_amount int, p_below int, p_cooldown_minutes int)
returns table (result text, coins int, next_at timestamptz)
language plpgsql as $$
declare cur int; last_at timestamptz;
begin
  insert into public.aqua_wallets (player_id) values (p_player) on conflict do nothing;
  select w.coins, w.last_refill into cur, last_at from public.aqua_wallets w where w.player_id = p_player for update;
  if cur >= p_below then
    return query select 'not_needed'::text, cur, null::timestamptz; return;
  end if;
  if last_at is not null and last_at + make_interval(mins => p_cooldown_minutes) > now() then
    return query select 'wait'::text, cur, last_at + make_interval(mins => p_cooldown_minutes); return;
  end if;
  update public.aqua_wallets w set coins = w.coins + greatest(p_amount, 0), last_refill = now(), updated_at = now()
   where w.player_id = p_player;
  return query select 'ok'::text, w2.coins, null::timestamptz from public.aqua_wallets w2 where w2.player_id = p_player;
end $$;

revoke all on function public.aqua_refill(uuid, int, int, int) from public, anon, authenticated;
grant execute on function public.aqua_refill(uuid, int, int, int) to service_role;
