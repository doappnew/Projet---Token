create or replace function public.qiva_balance_of(p_player uuid) returns bigint
language sql stable set search_path = public, pg_temp as $$ select coalesce(sum(delta), 0)::bigint from public.qiva_ledger where player_id = p_player $$;
revoke execute on function public.qiva_balance_of(uuid) from public, anon, authenticated;
