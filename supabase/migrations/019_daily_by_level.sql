-- Défis du jour par niveau (Quiz) : un défi « mixte » (celui du classement) + un défi par niveau de difficulté, chacun jouable une fois par jour.
alter table public.daily_challenges add column if not exists level text not null default 'mixte';
alter table public.daily_challenges drop constraint if exists daily_challenges_pkey;
alter table public.daily_challenges add primary key (challenge_date, level);

drop index if exists public.games_one_daily_per_day;
create unique index games_one_daily_per_day
  on public.games (player_id, ((started_at at time zone 'UTC')::date), (coalesce(level, 'mixte')))
  where mode = 'defi_jour';

-- Le bonus du classement ne concerne que le défi mixte du jour.
create or replace function public.quiz_settle_day(p_day date, p_bonus int[] default array[30, 20, 10], p_min_correct int default 5)
returns int language plpgsql set search_path = public, pg_temp as $$
declare ins int; n int;
begin
  insert into public.qiva_settlements (day, challenge_id, pool) values (p_day, 'quiz-daily', coalesce((select sum(x) from unnest(p_bonus) x), 0)) on conflict do nothing;
  get diagnostics ins = row_count;
  if ins = 0 then return -1; end if;
  with best as (
    select distinct on (g.player_id) g.player_id, g.correct_count, g.finished_at - g.started_at as dur, g.finished_at
      from public.games g
     where g.mode = 'defi_jour' and coalesce(g.level, 'mixte') = 'mixte' and g.status = 'terminee' and g.finished_at >= p_day::timestamptz
       and g.finished_at < (p_day + 1)::timestamptz and g.correct_count >= p_min_correct
     order by g.player_id, g.correct_count desc, (g.finished_at - g.started_at) asc
  ), ranked as (
    select b.*, row_number() over (order by b.correct_count desc, b.dur asc, b.finished_at asc, b.player_id) as rk from best b
  )
  insert into public.qiva_ledger (player_id, delta, kind, ref)
  select r.player_id, p_bonus[r.rk::int], 'challenge', 'quiz:' || p_day
    from ranked r where r.rk <= cardinality(p_bonus)
  on conflict do nothing;
  get diagnostics n = row_count;
  update public.qiva_settlements s set winners = n where s.day = p_day and s.challenge_id = 'quiz-daily';
  return n;
end $$;
revoke execute on function public.quiz_settle_day(date, int[], int) from public, anon, authenticated;
grant execute on function public.quiz_settle_day(date, int[], int) to service_role;
