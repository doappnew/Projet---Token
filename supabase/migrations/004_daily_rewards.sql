-- Défi du jour (une tentative par joueur et par jour UTC), classement par période, stats par catégorie.

create unique index games_one_daily_per_day
  on public.games (player_id, ((started_at at time zone 'UTC')::date))
  where mode = 'defi_jour';

-- L'attribution d'XP reçoit maintenant la raison inscrite au journal
drop function if exists public.award_xp(uuid, int, int, uuid);
create or replace function public.award_xp(p_player uuid, p_amount int, p_cap int, p_game uuid, p_reason text default 'partie')
returns table (granted int, total_xp int)
language plpgsql
as $$
declare
  v_today int;
  v_date date;
  v_granted int;
begin
  select xp_today, xp_today_date into v_today, v_date
  from public.players where id = p_player for update;
  if not found then
    raise exception 'player not found';
  end if;
  if v_date <> current_date then
    v_today := 0;
  end if;

  v_granted := greatest(0, least(p_amount, p_cap - v_today));

  update public.players
  set xp = xp + v_granted, xp_today = v_today + v_granted, xp_today_date = current_date
  where id = p_player
  returning xp into total_xp;

  granted := v_granted;
  if v_granted > 0 then
    insert into public.points_ledger (player_id, delta, reason, game_id, kind)
    values (p_player, v_granted, p_reason, p_game, 'xp');
  end if;
  return next;
end;
$$;

-- Classement par XP gagnée sur une période (p_days = 0 : depuis le début)
create or replace function public.xp_leaderboard(p_days int, p_limit int)
returns table (player_id uuid, username text, xp bigint)
language sql
stable
as $$
  select p.id, p.username, sum(l.delta)::bigint as xp
  from public.points_ledger l
  join public.players p on p.id = l.player_id
  where l.kind = 'xp'
    and (p_days <= 0 or l.created_at >= now() - make_interval(days => p_days))
  group by p.id, p.username
  having sum(l.delta) > 0
  order by xp desc, p.username
  limit p_limit;
$$;

create or replace function public.player_category_stats(p_player uuid)
returns table (category text, answered bigint, correct bigint)
language sql
stable
as $$
  select q.category, count(*), count(*) filter (where ga.is_correct)
  from public.game_answers ga
  join public.games g on g.id = ga.game_id
  join public.questions q on q.id = ga.question_id
  where g.player_id = p_player and ga.answered_at is not null
  group by q.category;
$$;

revoke all on function public.award_xp(uuid, int, int, uuid, text) from public, anon, authenticated;
revoke all on function public.xp_leaderboard(int, int) from public, anon, authenticated;
revoke all on function public.player_category_stats(uuid) from public, anon, authenticated;
grant execute on function public.award_xp(uuid, int, int, uuid, text) to service_role;
grant execute on function public.xp_leaderboard(int, int) to service_role;
grant execute on function public.player_category_stats(uuid) to service_role;
