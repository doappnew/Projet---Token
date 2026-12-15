-- Comptes web : un joueur peut exister sans compte Pi, et lier son compte Pi plus tard.
alter table public.players alter column pi_uid drop not null;
alter table public.players add column email text;
alter table public.players add column password_hash text;
alter table public.players add column pi_username text;

create unique index players_email_key on public.players (lower(email)) where email is not null;
create unique index players_username_key on public.players (lower(username));

alter table public.players add constraint players_has_identity
  check (pi_uid is not null or (email is not null and password_hash is not null));
