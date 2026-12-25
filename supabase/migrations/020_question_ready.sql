-- Le temps d'une question commence quand le joueur appuie sur « Question suivante » (une seule fois par question).
alter table public.game_answers add column if not exists ready_at timestamptz;
