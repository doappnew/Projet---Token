-- AQUA HUNT : la progression ne s'arrête plus au niveau 5 (le serveur plafonne à 99)
alter table public.aqua_sessions drop constraint if exists aqua_sessions_level_check;
alter table public.aqua_sessions add constraint aqua_sessions_level_check check (level between 1 and 99);
alter table public.aqua_wallets drop constraint if exists aqua_wallets_max_level_check;
alter table public.aqua_wallets add constraint aqua_wallets_max_level_check check (max_level between 1 and 99);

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
         max_level = greatest(w.max_level, case when p_won then least(p_level + 1, 99) else 1 end)::smallint,
         updated_at = now()
   where w.player_id = p_player;
  return query select true, w.coins, w.max_level from public.aqua_wallets w where w.player_id = p_player;
end $$;
