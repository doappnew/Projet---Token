-- Une question déjà servie à un joueur ne lui est plus jamais reproposée (toutes parties confondues, défi du jour compris).
-- Tant qu'une catégorie compte moins de 60 questions, le catalogue est trop petit pour être strict : on sert d'abord les
-- questions jamais vues, puis les plus anciennement vues. Dès 60 questions, la règle devient stricte.
create or replace function public.pick_questions(p_category text, p_player uuid, p_count int)
returns uuid[]
language sql
stable
as $$
  with live as (
    select q.id from public.questions q
    where q.category = p_category and q.status = 'publiee' and (q.expires_at is null or q.expires_at >= current_date)
  ),
  seen as (
    select ga.question_id, max(ga.served_at) as last_at
    from public.game_answers ga join public.games g on g.id = ga.game_id
    where g.player_id = p_player
    group by ga.question_id
  )
  select coalesce(array_agg(id), '{}'::uuid[])
  from (
    select l.id
    from live l left join seen s on s.question_id = l.id
    where s.question_id is null or (select count(*) from live) < 60
    order by (s.question_id is not null), s.last_at nulls first, random()
    limit p_count
  ) t;
$$;

-- Questions encore jouables par ce joueur, par catégorie (affichage de l'accueil).
create or replace function public.unseen_counts(p_player uuid)
returns table (category text, total bigint)
language sql
stable
as $$
  with live as (
    select q.id, q.category from public.questions q
    where q.status = 'publiee' and (q.expires_at is null or q.expires_at >= current_date)
  ),
  tot as (select category, count(*) as n from live group by category),
  seen as (
    select distinct ga.question_id from public.game_answers ga join public.games g on g.id = ga.game_id
    where g.player_id = p_player
  )
  select t.category,
         case when t.n < 60 then t.n
              else (select count(*) from live l2 where l2.category = t.category and l2.id not in (select question_id from seen)) end
  from tot t;
$$;
revoke all on function public.pick_questions(text, uuid, int) from public, anon, authenticated;
revoke all on function public.unseen_counts(uuid) from public, anon, authenticated;
grant execute on function public.pick_questions(text, uuid, int) to service_role;
grant execute on function public.unseen_counts(uuid) to service_role;
