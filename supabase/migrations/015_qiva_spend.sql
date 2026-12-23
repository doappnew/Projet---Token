-- Dépense atomique de QIVA (l'essence du jeu) : débit du registre, idempotent par ref, jamais sous zéro.
create or replace function public.qiva_spend(p_player uuid, p_amount bigint, p_ref text)
returns table (ok boolean, balance bigint)
language plpgsql set search_path = public, pg_temp as $$
declare bal bigint;
begin
  perform pg_advisory_xact_lock(hashtext('qiva:' || p_player::text));
  select coalesce(sum(l.delta), 0) into bal from public.qiva_ledger l where l.player_id = p_player;
  if p_amount <= 0 then return query select false, bal; return; end if;
  if exists (select 1 from public.qiva_ledger l where l.player_id = p_player and l.ref = p_ref) then return query select true, bal; return; end if;
  if bal < p_amount then return query select false, bal; return; end if;
  insert into public.qiva_ledger (player_id, delta, kind, ref) values (p_player, -p_amount, 'spend', p_ref);
  return query select true, bal - p_amount;
end $$;
revoke execute on function public.qiva_spend(uuid, bigint, text) from public, anon, authenticated;
