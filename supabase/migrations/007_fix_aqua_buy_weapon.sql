-- Correction : colonne "coins" ambiguë dans aqua_buy_weapon (trouvée en testant sur la vraie base)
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

