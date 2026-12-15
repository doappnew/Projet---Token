-- Phase 1 : XP, niveaux et parties validées par le serveur.

-- Progression du joueur
alter table public.players add column xp integer not null default 0 check (xp >= 0);
alter table public.players add column xp_today integer not null default 0 check (xp_today >= 0);
alter table public.players add column xp_today_date date not null default current_date;

-- Parties
alter table public.games drop constraint games_mode_check;
alter table public.games alter column mode set default 'solo';
alter table public.games add constraint games_mode_check
  check (mode in ('solo', 'chrono', 'survie', 'defi_jour', 'duel', 'tournoi', 'challenge'));
alter table public.games add column status text not null default 'en_cours'
  check (status in ('en_cours', 'terminee', 'abandonnee'));
alter table public.games add column correct_count integer not null default 0;
alter table public.games add column xp_earned integer not null default 0;

-- Journal : on distingue l'XP des points de compétition
alter table public.points_ledger add column kind text not null default 'xp'
  check (kind in ('xp', 'competition'));

-- Réponses détaillées : une ligne par question servie, créée au moment où la question est envoyée
create table public.game_answers (
  id bigint generated always as identity primary key,
  game_id uuid not null references public.games (id) on delete cascade,
  position smallint not null check (position >= 1),
  question_id uuid not null references public.questions (id),
  option_order smallint[] not null,
  served_at timestamptz not null,
  chosen_index smallint check (chosen_index between 0 and 3),
  is_correct boolean,
  time_ms integer,
  answered_at timestamptz,
  unique (game_id, position)
);
create index game_answers_question_idx on public.game_answers (question_id);
alter table public.game_answers enable row level security;

-- Une même question ne peut pas exister deux fois dans une catégorie
create unique index questions_unique_text on public.questions (category, md5(question));

-- Tirage des questions : évite celles vues récemment par le joueur
create or replace function public.pick_questions(p_category text, p_player uuid, p_count int)
returns uuid[]
language sql
stable
as $$
  with seen as (
    select ga.question_id
    from public.game_answers ga
    join public.games g on g.id = ga.game_id
    where g.player_id = p_player
    order by ga.served_at desc
    limit 40
  ),
  eligible as (
    select q.id, (q.id in (select question_id from seen)) as was_seen
    from public.questions q
    where q.category = p_category
      and q.status = 'publiee'
      and (q.expires_at is null or q.expires_at >= current_date)
  )
  select coalesce(array_agg(id), '{}'::uuid[])
  from (select id from eligible order by was_seen, random() limit p_count) t;
$$;

-- Nombre de questions publiées par catégorie
create or replace function public.category_counts()
returns table (category text, total bigint)
language sql
stable
as $$
  select q.category, count(*)
  from public.questions q
  where q.status = 'publiee' and (q.expires_at is null or q.expires_at >= current_date)
  group by q.category;
$$;

-- Attribution d'XP : atomique, avec plafond quotidien (le jour change à minuit UTC)
create or replace function public.award_xp(p_player uuid, p_amount int, p_cap int, p_game uuid)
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
    values (p_player, v_granted, 'partie_solo', p_game, 'xp');
  end if;
  return next;
end;
$$;

-- Ces fonctions ne sont appelables que par le serveur (clé service), jamais depuis un navigateur
revoke all on function public.pick_questions(text, uuid, int) from public, anon, authenticated;
revoke all on function public.category_counts() from public, anon, authenticated;
revoke all on function public.award_xp(uuid, int, int, uuid) from public, anon, authenticated;
grant execute on function public.pick_questions(text, uuid, int) to service_role;
grant execute on function public.category_counts() to service_role;
grant execute on function public.award_xp(uuid, int, int, uuid) to service_role;
