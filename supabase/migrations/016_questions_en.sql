-- Version anglaise des questions (facultative) : le site envoie la langue, le serveur sert l'anglais s'il existe, sinon le français.
alter table public.questions add column if not exists question_en text;
alter table public.questions add column if not exists options_en jsonb;
alter table public.questions add column if not exists explanation_en text;
alter table public.questions drop constraint if exists questions_options_en_check;
alter table public.questions add constraint questions_options_en_check
  check (options_en is null or (jsonb_typeof(options_en) = 'array' and jsonb_array_length(options_en) = 4));
