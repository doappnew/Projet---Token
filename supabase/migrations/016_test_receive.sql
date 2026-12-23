-- TEST DE RÉCEPTION (Pi Testnet uniquement) : l'application envoie quelques Test-Pi à 5 pionniers au maximum (paiement App → Utilisateur).
-- Fonction amovible : ne jamais appliquer cette migration sur la base Mainnet. RLS activée sans politique : accès par la clé service du serveur seulement.

create table public.test_receive_settings (
  id smallint primary key default 1 check (id = 1),
  open boolean not null default true,
  max_slots smallint not null default 5 check (max_slots between 1 and 50)
);
insert into public.test_receive_settings (id) values (1) on conflict do nothing;

create table public.test_receive_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.players(id) on delete cascade,
  pi_uid text not null,
  amount_pi numeric(12,7) not null check (amount_pi > 0 and amount_pi <= 1),
  payment_id text unique,
  txid text,
  status text not null default 'reserve' check (status in ('reserve','envoi','envoye','complete','echoue','a_verifier')),
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Un seul envoi par compte tant que le statut n'est pas « echoue ».
create unique index test_receive_one_per_user on public.test_receive_claims (user_id) where status <> 'echoue';
-- Un seul envoi en cours sur toute l'application.
create unique index test_receive_one_running on public.test_receive_claims ((1)) where status in ('reserve','envoi');

create table public.test_receive_events (
  id bigserial primary key,
  claim_id uuid references public.test_receive_claims(id) on delete cascade,
  step text not null,
  error_code text,
  created_at timestamptz not null default now()
);

alter table public.test_receive_settings enable row level security;
alter table public.test_receive_claims enable row level security;
alter table public.test_receive_events enable row level security;

-- Réservation atomique d'une place (verrou sur les réglages).
create or replace function public.reserve_test_receive(p_user uuid, p_pi_uid text, p_amount numeric)
returns table (ok boolean, reason text, claim_id uuid)
language plpgsql set search_path = public, pg_temp as $$
declare s public.test_receive_settings; taken int; new_id uuid;
begin
  select * into s from public.test_receive_settings where id = 1 for update;
  if not found or not s.open then return query select false, 'closed'::text, null::uuid; return; end if;
  if p_amount <= 0 or p_amount > 1 then return query select false, 'bad_amount'::text, null::uuid; return; end if;
  if exists (select 1 from public.test_receive_claims c where c.user_id = p_user and c.status <> 'echoue') then
    return query select false, 'already'::text, null::uuid; return;
  end if;
  select count(*) into taken from public.test_receive_claims c where c.status <> 'echoue';
  if taken >= s.max_slots then return query select false, 'full'::text, null::uuid; return; end if;
  if exists (select 1 from public.test_receive_claims c where c.status in ('reserve','envoi')) then
    return query select false, 'busy'::text, null::uuid; return;
  end if;
  begin
    insert into public.test_receive_claims (user_id, pi_uid, amount_pi) values (p_user, p_pi_uid, p_amount) returning id into new_id;
  exception when unique_violation then
    return query select false, 'busy'::text, null::uuid; return;
  end;
  return query select true, 'ok'::text, new_id;
end $$;
revoke all on function public.reserve_test_receive(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.reserve_test_receive(uuid, text, numeric) to service_role;
