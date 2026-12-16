-- Chemin de recherche fixé pour les fonctions du jeu ; fonction d'aide RLS non appelable depuis l'extérieur.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('player_category_stats','award_xp','xp_leaderboard','aqua_spend','aqua_earn',
      'aqua_buy_weapon','pick_questions','category_counts','aqua_settle','aqua_wallet','aqua_refill')
  loop execute format('alter function %s set search_path = public, pg_temp', f.sig); end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  loop execute format('revoke execute on function %s from public, anon, authenticated', f.sig); end loop;
end $$;
