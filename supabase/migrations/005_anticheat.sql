-- Signaux anti-triche : calculés par le serveur, jamais décidés par le client.
alter table public.game_answers
  add column if not exists away_ms integer,
  add column if not exists flag text check (flag in ('trop_rapide', 'onglet_quitte'));
